-- ============================================================
-- AGI — Gestión institucional: departamentos, configuración,
-- asignación departamental y auditoría general de accesos.
-- Idempotente: seguro ejecutar más de una vez.
-- ============================================================

-- ---------- Departamentos ----------
create table if not exists public.departamentos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists departamentos_nombre_key on public.departamentos (lower(nombre));

-- ---------- Configuración institucional (una sola fila) ----------
create table if not exists public.config_institucion (
  id boolean primary key default true check (id),
  nombre_agencia text not null default 'Agencia Gerontológica Integral',
  razon_social text,
  rfc text,
  direccion text,
  telefono text,
  email text,
  sitio_web text,
  horario_atencion text,
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.config_institucion (id) values (true)
on conflict (id) do nothing;

-- ---------- Rol COORDINADOR ----------
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('admin', 'paciente', 'staff', 'familiar', 'cuidador', 'coordinador'));

-- ---------- Estado "baja" (archivado) en pacientes ----------
-- Finanzas ya excluía estado 'baja'; el check constraint no lo permitía.
alter table public.pacientes drop constraint if exists pacientes_estado_check;
alter table public.pacientes add constraint pacientes_estado_check
  check (estado in ('pendiente', 'en_proceso', 'completado', 'cancelado', 'baja'));

-- ---------- Departamento asignado al perfil ----------
alter table public.perfiles
  add column if not exists departamento_id uuid references public.departamentos(id) on delete set null;
create index if not exists perfiles_departamento_idx on public.perfiles (departamento_id);

-- ---------- Auditoría general de accesos (complementa ece_auditoria) ----------
create table if not exists public.acceso_auditoria (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid,
  email text,
  accion text not null,
  detalle jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists acceso_auditoria_usuario_idx on public.acceso_auditoria (usuario_id, created_at desc);
create index if not exists acceso_auditoria_accion_idx on public.acceso_auditoria (accion, created_at desc);
