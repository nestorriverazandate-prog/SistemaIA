-- =====================================================================
-- EXPEDIENTE CLÍNICO ELECTRÓNICO (ECE) — NOM-024-SSA3-2012 / NOM-004-SSA3-2012
-- Ejecutar en Supabase → SQL Editor después de TODO-EN-UNO.sql
-- Todo el acceso es vía API con service role (RLS activado, sin políticas anon).
-- =====================================================================

-- ---------- Identificación del paciente (NOM-024: identificación unívoca) ----------
alter table public.pacientes
  add column if not exists fecha_nacimiento date,
  add column if not exists sexo text,
  add column if not exists curp text,
  add column if not exists grupo_sanguineo text,
  add column if not exists alergias text;

-- ---------- Expediente único y permanente por paciente ----------
create table if not exists public.ece_expedientes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null unique references public.pacientes (id) on delete cascade,
  folio text not null unique,               -- identificador único del expediente (NOM-024 5.4)
  estado text not null default 'abierto'
    check (estado in ('abierto', 'en_conservacion', 'cerrado')),
  apertura_at timestamptz not null default now(),
  cierre_at timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ece_exp_pac_idx on public.ece_expedientes (paciente_id);
alter table public.ece_expedientes enable row level security;
drop trigger if exists ece_expedientes_updated_at on public.ece_expedientes;
create trigger ece_expedientes_updated_at
  before update on public.ece_expedientes
  for each row execute function public.set_updated_at();

-- ---------- Registros clínicos estructurados ----------
-- Cada registro pertenece a una sección del expediente (las 17 secciones NOM-004)
-- y tiene ciclo de vida: borrador -> finalizado (inmutable) -> adendas/versiones.
create table if not exists public.ece_registros (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.ece_expedientes (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  tipo text not null check (tipo in (
    'antecedente_heredofamiliar',
    'antecedente_patologico',
    'antecedente_no_patologico',
    'interrogatorio',
    'exploracion',
    'signos_vitales',
    'diagnostico',
    'tratamiento',
    'nota_evolucion',
    'interconsulta',
    'estudio',
    'referencia',
    'consentimiento',
    'documento',
    'seguimiento',
    'observacion'               -- observaciones/incidencias de cuidadores
  )),
  seccion text not null,
  contenido jsonb not null default '{}'::jsonb,  -- campos estructurados por tipo
  resumen text,
  visita_id uuid references public.visitas (id) on delete set null,
  disciplina text,
  autor_id uuid references public.perfiles (id) on delete set null,
  autor_nombre text,
  autor_email text,
  estado text not null default 'borrador'
    check (estado in ('borrador', 'finalizado', 'anulado')),
  version integer not null default 1,
  supersedes_id uuid references public.ece_registros (id) on delete set null,
  hash_sha256 text,                          -- huella de integridad del contenido finalizado
  motivo_anulacion text,
  finalizado_at timestamptz,
  firmado_por text,                          -- identidad que firma (email del autor)
  firma_tipo text,                           -- electronica_verificada | electronica_simple
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ece_reg_exp_idx on public.ece_registros (expediente_id, tipo, created_at desc);
create index if not exists ece_reg_pac_idx on public.ece_registros (paciente_id);
create index if not exists ece_reg_autor_idx on public.ece_registros (autor_id);
alter table public.ece_registros enable row level security;
drop trigger if exists ece_registros_updated_at on public.ece_registros;
create trigger ece_registros_updated_at
  before update on public.ece_registros
  for each row execute function public.set_updated_at();

-- Integridad documental (NOM-024 5.5/5.6): un registro FINALIZADO no puede
-- modificarse ni eliminarse; las correcciones se hacen por adenda o nueva versión.
create or replace function public.ece_bloquear_registro()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'DELETE' then
    if OLD.estado = 'finalizado' then
      raise exception 'Registro clínico finalizado: no se puede eliminar (NOM-024-SSA3-2012)';
    end if;
    return OLD;
  end if;
  if OLD.estado = 'finalizado' then
    if NEW.contenido is distinct from OLD.contenido
       or NEW.tipo is distinct from OLD.tipo
       or NEW.seccion is distinct from OLD.seccion
       or NEW.resumen is distinct from OLD.resumen then
      raise exception 'Registro clínico finalizado: use una adenda o una nueva versión (NOM-024-SSA3-2012)';
    end if;
    -- Solo se permite transición a 'anulado' con motivo (queda trazado en bitácora)
    if NEW.estado not in ('finalizado', 'anulado') then
      raise exception 'Transición de estado no permitida en registro finalizado';
    end if;
  end if;
  return NEW;
end $$;

drop trigger if exists ece_reg_inmutable on public.ece_registros;
create trigger ece_reg_inmutable
  before update or delete on public.ece_registros
  for each row execute function public.ece_bloquear_registro();

-- ---------- Adendas / aclaraciones y correcciones ----------
create table if not exists public.ece_adendas (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references public.ece_registros (id) on delete cascade,
  expediente_id uuid not null references public.ece_expedientes (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  tipo text not null default 'aclaracion' check (tipo in ('aclaracion', 'correccion')),
  texto text not null,
  motivo text,
  autor_id uuid references public.perfiles (id) on delete set null,
  autor_nombre text,
  autor_email text,
  created_at timestamptz not null default now()
);
create index if not exists ece_ade_reg_idx on public.ece_adendas (registro_id);
alter table public.ece_adendas enable row level security;

-- ---------- Bitácora de auditoría NOM-024 (trazabilidad de accesos) ----------
create table if not exists public.ece_auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid,
  usuario_email text,
  accion text not null,             -- acceso, consulta, creacion, modificacion, eliminacion,
                                    -- finalizacion, anulacion, adenda, nueva_version,
                                    -- exportacion, acceso_denegado, valoracion, plan, documento
  expediente_id uuid,
  paciente_id uuid,
  registro_id uuid,
  documento_id uuid,
  detalle jsonb,
  ip text,
  resultado text not null default 'exito' check (resultado in ('exito', 'denegado', 'error')),
  created_at timestamptz not null default now()
);
create index if not exists ece_aud_exp_idx on public.ece_auditoria (expediente_id, created_at desc);
create index if not exists ece_aud_pac_idx on public.ece_auditoria (paciente_id);
create index if not exists ece_aud_usuario_idx on public.ece_auditoria (usuario_id, created_at desc);
alter table public.ece_auditoria enable row level security;

-- ---------- Valoraciones gerontológicas (instrumentos validados) ----------
create table if not exists public.ece_valoraciones (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.ece_expedientes (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  instrumento text not null,        -- barthel, lawton, mmse, mna, gds, tug, caidas, red_apoyo, zarit
  nombre text,
  fecha date not null default current_date,
  respuestas jsonb not null default '{}'::jsonb,
  puntaje numeric,
  interpretacion text,
  notas text,
  evaluador_id uuid references public.perfiles (id) on delete set null,
  evaluador_nombre text,
  disciplina text,
  estado text not null default 'borrador' check (estado in ('borrador', 'finalizado')),
  hash_sha256 text,
  finalizado_at timestamptz,
  firma_tipo text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ece_val_pac_idx on public.ece_valoraciones (paciente_id, instrumento);
alter table public.ece_valoraciones enable row level security;
drop trigger if exists ece_valoraciones_updated_at on public.ece_valoraciones;
create trigger ece_valoraciones_updated_at
  before update on public.ece_valoraciones
  for each row execute function public.set_updated_at();

-- Valoración finalizada también es inmutable en su contenido
create or replace function public.ece_bloquear_valoracion()
returns trigger language plpgsql as $$
begin
  if TG_OP = 'DELETE' then
    if OLD.estado = 'finalizado' then
      raise exception 'Valoración finalizada: no se puede eliminar (NOM-024-SSA3-2012)';
    end if;
    return OLD;
  end if;
  if OLD.estado = 'finalizado'
     and (NEW.respuestas is distinct from OLD.respuestas
          or NEW.puntaje is distinct from OLD.puntaje
          or NEW.interpretacion is distinct from OLD.interpretacion
          or NEW.instrumento is distinct from OLD.instrumento) then
    raise exception 'Valoración finalizada: cree una nueva versión (NOM-024-SSA3-2012)';
  end if;
  return NEW;
end $$;

drop trigger if exists ece_val_inmutable on public.ece_valoraciones;
create trigger ece_val_inmutable
  before update or delete on public.ece_valoraciones
  for each row execute function public.ece_bloquear_valoracion();

-- ---------- Plan individualizado de atención (PIPA) ----------
create table if not exists public.ece_planes (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.ece_expedientes (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  titulo text not null default 'Plan individualizado de atención',
  objetivos jsonb not null default '[]'::jsonb,       -- [{descripcion, indicador, fecha_objetivo}]
  intervenciones jsonb not null default '[]'::jsonb,  -- [{disciplina, accion, responsable, frecuencia, estado}]
  estado text not null default 'vigente' check (estado in ('vigente', 'suspendido', 'cerrado')),
  version integer not null default 1,
  historial jsonb not null default '[]'::jsonb,       -- versiones anteriores (trazabilidad)
  autor_id uuid references public.perfiles (id) on delete set null,
  autor_nombre text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ece_planes_pac_idx on public.ece_planes (paciente_id);
alter table public.ece_planes enable row level security;
drop trigger if exists ece_planes_updated_at on public.ece_planes;
create trigger ece_planes_updated_at
  before update on public.ece_planes
  for each row execute function public.set_updated_at();

-- ---------- Documentos generados (PDF / exportaciones) con huella de integridad ----------
create table if not exists public.ece_documentos (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.ece_expedientes (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  tipo text not null,             -- historia_clinica | expediente_completo | nota_evolucion |
                                  -- valoracion_gero | plan_atencion | resumen_clinico | reporte_seguimiento
  titulo text not null,
  contenido jsonb not null,       -- snapshot estructurado usado para generar el documento
  hash_sha256 text not null,
  generado_por uuid references public.perfiles (id) on delete set null,
  generado_por_nombre text,
  generado_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists ece_doc_pac_idx on public.ece_documentos (paciente_id);
alter table public.ece_documentos enable row level security;

-- ---------- Catálogos de interoperabilidad (NOM-024 5.7) ----------
create table if not exists public.ece_catalogos (
  id uuid primary key default gen_random_uuid(),
  clave text not null,            -- p.ej. sexo, grupo_sanguineo, unidad_medida
  codigo text not null,
  descripcion text not null,
  datos jsonb,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clave, codigo)
);
alter table public.ece_catalogos enable row level security;

insert into public.ece_catalogos (clave, codigo, descripcion)
select * from (values
  ('sexo', 'M', 'Masculino'),
  ('sexo', 'F', 'Femenino'),
  ('sexo', 'X', 'No binario / no especificado'),
  ('grupo_sanguineo', 'O+', 'O positivo'), ('grupo_sanguineo', 'O-', 'O negativo'),
  ('grupo_sanguineo', 'A+', 'A positivo'), ('grupo_sanguineo', 'A-', 'A negativo'),
  ('grupo_sanguineo', 'B+', 'B positivo'), ('grupo_sanguineo', 'B-', 'B negativo'),
  ('grupo_sanguineo', 'AB+', 'AB positivo'), ('grupo_sanguineo', 'AB-', 'AB negativo'),
  ('tipo_identificacion', 'CURP', 'Clave Única de Registro de Población'),
  ('tipo_identificacion', 'INE', 'Credencial para votar'),
  ('tipo_identificacion', 'pasaporte', 'Pasaporte'),
  ('unidad_medida', 'mmHg', 'Milímetros de mercurio (presión arterial)'),
  ('unidad_medida', 'lpm', 'Latidos por minuto'),
  ('unidad_medida', 'rpm', 'Respiraciones por minuto'),
  ('unidad_medida', 'C', 'Grados Celsius'),
  ('unidad_medida', 'kg', 'Kilogramos'),
  ('unidad_medida', 'cm', 'Centímetros')
) as seed(clave, codigo, descripcion)
where not exists (
  select 1 from public.ece_catalogos c
  where c.clave = seed.clave and c.codigo = seed.codigo
);

-- ---------- Matriz de verificación de cumplimiento NOM-024 ----------
create table if not exists public.ece_matriz_cumplimiento (
  id uuid primary key default gen_random_uuid(),
  requisito text not null,
  numeral text,                   -- cláusula normativa de referencia
  funcionalidad text,             -- implementación técnica en el sistema
  evidencia_tecnica text,         -- rutas/tablas/pruebas que la evidencian
  estado text not null default 'pendiente'
    check (estado in ('cumple', 'cumple_parcial', 'no_cumple', 'pendiente', 'no_aplica')),
  observaciones text,
  responsable text,
  fecha_revision date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ece_matriz_cumplimiento enable row level security;
drop trigger if exists ece_matriz_updated_at on public.ece_matriz_cumplimiento;
create trigger ece_matriz_updated_at
  before update on public.ece_matriz_cumplimiento
  for each row execute function public.set_updated_at();

insert into public.ece_matriz_cumplimiento (requisito, numeral, funcionalidad, evidencia_tecnica, estado, observaciones)
select * from (values
  ('Registro electrónico de información clínica en formato estructurado', '5.1', 'Campos JSON estructurados por tipo de registro (17 secciones)', 'Tabla ece_registros.contenido', 'cumple', NULL),
  ('Identificación unívoca del paciente', '5.4', 'Expediente único por paciente con folio ECE-AAAA-####', 'ece_expedientes.folio', 'cumple', NULL),
  ('Conservación de la información clínica', '5.5', 'Registros finalizados inmutables por trigger de base de datos', 'Trigger ece_reg_inmutable', 'cumple', NULL),
  ('Integridad documental: correcciones mediante adenda o nueva versión', '5.6', 'Tabla ece_adendas + versionado de registros', 'ece_adendas, ece_registros.version', 'cumple', NULL),
  ('Registro de fecha y hora de cada operación', '5.7', 'created_at/updated_at en todas las tablas + finalizado_at', 'Columnas de tiempo', 'cumple', NULL),
  ('Identificación del profesional responsable', '5.8', 'autor_id/autor_nombre/autor_email en cada registro y firma', 'Columnas de autoría', 'cumple', NULL),
  ('Bitácora de auditoría de accesos y operaciones', '5.9', 'ece_auditoria registra usuario, fecha, expediente, acción, IP y resultado', 'Tabla ece_auditoria', 'cumple', NULL),
  ('Autenticación y control de sesiones', '5.10', 'JWT + cierre por inactividad (1 h) + bloqueo de intentos de login', 'apps/api requireUser, apps/web api.js', 'cumple', NULL),
  ('Permisos por roles y mínimo privilegio', '5.11', 'Roles admin/staff/cuidador + disciplina profesional; cuidadores con vista limitada', 'Módulo ece.js ambitosDe()', 'cumple', NULL),
  ('Confidencialidad de la información clínica', '5.12', 'RLS sin políticas públicas; acceso solo vía API autorizada', 'RLS en tablas ece_*', 'cumple', NULL),
  ('Disponibilidad y respaldo de expedientes', '5.13', 'Respaldos gestionados por Supabase; exportación JSON/FHIR/PDF', 'Exportadores ece', 'cumple_parcial', 'Definir política formal de respaldos y recuperación con el área de sistemas'),
  ('Firma electrónica de registros', '5.14', 'Finalización con verificación de contraseña + hash SHA-256 del contenido', 'POST /api/ece/registros/:id/finalizar', 'cumple_parcial', 'Evaluar firma electrónica avanzada certificada si la autoridad lo requiere'),
  ('Interoperabilidad: catálogos y estructuras', '5.15', 'Catálogos ece_catalogos + exportación JSON/FHIR R4 (Patient, Condition, Observation, DocumentReference)', 'GET /api/ece/pacientes/:id/exportar y /fhir', 'cumple_parcial', 'Pruebas de intercambio con contrapartes sanitarias pendientes'),
  ('Uso de catálogos de la autoridad sanitaria', '5.16', 'Catálogos internos de sexo, grupo sanguíneo, unidades; pendientes CIE-10/CIE-11 y catálogos oficiales', 'ece_catalogos', 'cumple_parcial', 'Importar catálogos oficiales cuando se definan con la institución'),
  ('Evaluación de conformidad', '6', 'Matriz de verificación con evidencia técnica y estados', 'ece_matriz_cumplimiento', 'pendiente', 'Requiere evaluación por tercero acreditado/COFEPRIS')
) as seed(requisito, numeral, funcionalidad, evidencia_tecnica, estado, observaciones)
where not exists (select 1 from public.ece_matriz_cumplimiento);
