-- ============================================================
-- CENTRO DE CONTROL DE CUIDADORES — ampliaciones v2
-- Ejecutar en Supabase → SQL Editor (después de schema-cuidadores.sql)
-- ============================================================

-- ---------- 1. Estados ampliados de jornada ----------
alter table public.jornadas_cuidado drop constraint if exists jornadas_cuidado_estado_check;
alter table public.jornadas_cuidado add constraint jornadas_cuidado_estado_check
  check (estado in ('programada','confirmada','en_atencion','retrasada','finalizada','cancelada','requiere_sustitucion'));

-- ---------- 2. Campos administrativos en jornadas ----------
alter table public.jornadas_cuidado add column if not exists observaciones text;
alter table public.jornadas_cuidado add column if not exists confirmada_at timestamptz;
alter table public.jornadas_cuidado add column if not exists confirmada_por text;
alter table public.jornadas_cuidado add column if not exists ingreso numeric;           -- monto facturado real a la familia
alter table public.jornadas_cuidado add column if not exists costo_cuidador numeric;   -- pago al cuidador por esa jornada
alter table public.jornadas_cuidado add column if not exists reporte_revisado boolean not null default false;
alter table public.jornadas_cuidado add column if not exists reporte_revisado_por text;
alter table public.jornadas_cuidado add column if not exists reporte_revisado_at timestamptz;

-- ---------- 3. Detalle de cotización (servicio + cuidador + cantidad) ----------
alter table public.solicitudes_cuidador add column if not exists cotizacion_servicio text;
alter table public.solicitudes_cuidador add column if not exists cotizacion_cuidador_id uuid references public.perfiles (id) on delete set null;
alter table public.solicitudes_cuidador add column if not exists cotizacion_cantidad numeric;
alter table public.solicitudes_cuidador add column if not exists cotizacion_detalle text;

-- ---------- 4. Costo estimado por tipo de servicio ----------
alter table public.tarifas_cuidador add column if not exists costo_estimado numeric not null default 0;

-- ---------- 5. Centro de alertas administrativas ----------
create table if not exists public.alertas_cuidado (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,
  tipo text not null,
  severidad text not null default 'media' check (severidad in ('baja','media','alta','critica')),
  mensaje text not null,
  jornada_id uuid references public.jornadas_cuidado (id) on delete cascade,
  solicitud_id uuid references public.solicitudes_cuidador (id) on delete cascade,
  paciente_id uuid references public.pacientes (id) on delete set null,
  estado text not null default 'abierta' check (estado in ('abierta','atendida','descartada')),
  atendida_por text,
  atendida_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists alerta_cui_estado_idx on public.alertas_cuidado (estado, created_at desc);
create index if not exists alerta_cui_jornada_idx on public.alertas_cuidado (jornada_id);
alter table public.alertas_cuidado enable row level security;
