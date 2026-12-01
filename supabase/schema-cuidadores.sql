-- ============================================================
-- MÓDULO DE CUIDADORES GERIÁTRICOS — AGI
-- Ejecutar en Supabase → SQL Editor
-- ============================================================

-- Solicitudes de servicio del familiar
create table if not exists public.solicitudes_cuidador (
  id uuid primary key default gen_random_uuid(),
  familiar_id uuid not null references public.perfiles (id) on delete cascade,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  jornada text not null check (jornada in ('diurna','nocturna')),
  fecha_inicio date not null,
  dias_semana text,
  frecuencia text not null default 'ocasional' check (frecuencia in ('ocasional','semanal','recurrente')),
  necesidades text,
  nivel_dependencia text,
  indicaciones text,
  contacto_emergencia text,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_revision','cotizacion','autorizada','rechazada','cancelada')),
  cotizacion numeric,
  motivo_rechazo text,
  revisado_por text,
  revisado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sol_cui_fam_idx on public.solicitudes_cuidador (familiar_id);
create index if not exists sol_cui_pac_idx on public.solicitudes_cuidador (paciente_id);
create index if not exists sol_cui_est_idx on public.solicitudes_cuidador (estado);
alter table public.solicitudes_cuidador enable row level security;

-- Jornadas de atención (servicios ya autorizados y programados)
create table if not exists public.jornadas_cuidado (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid references public.solicitudes_cuidador (id) on delete set null,
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  cuidador_id uuid references public.perfiles (id) on delete set null,
  jornada text not null check (jornada in ('diurna','nocturna')),
  fecha date not null,
  hora_inicio text,
  hora_fin text,
  estado text not null default 'programada' check (estado in ('programada','en_atencion','finalizada','cancelada')),
  direccion text,
  lat numeric,
  lng numeric,
  actividades text,
  indicaciones text,
  contacto_familiar text,
  llegada_at timestamptz,
  salida_at timestamptz,
  reporte jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jorn_cui_pac_idx on public.jornadas_cuidado (paciente_id);
create index if not exists jorn_cui_cui_idx on public.jornadas_cuidado (cuidador_id);
create index if not exists jorn_cui_fecha_idx on public.jornadas_cuidado (fecha);
create index if not exists jorn_cui_est_idx on public.jornadas_cuidado (estado);
alter table public.jornadas_cuidado enable row level security;

-- Tarifas administrables del servicio
create table if not exists public.tarifas_cuidador (
  clave text primary key,
  nombre text not null,
  precio numeric not null default 0,
  descripcion text,
  activo boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.tarifas_cuidador enable row level security;

insert into public.tarifas_cuidador (clave, nombre, precio, descripcion) values
  ('jornada_diurna', 'Jornada diurna (12h)', 0, '7:00 a 19:00 hrs'),
  ('jornada_nocturna', 'Jornada nocturna (12h)', 0, '19:00 a 7:00 hrs'),
  ('servicio_ocasional', 'Servicio ocasional', 0, 'Por jornada suelta'),
  ('contratacion_semanal', 'Contratación semanal', 0, 'Paquete semanal'),
  ('contratacion_mensual', 'Contratación mensual', 0, 'Paquete mensual'),
  ('servicio_extraordinario', 'Servicio extraordinario', 0, 'Fuera de jornada')
on conflict (clave) do nothing;
