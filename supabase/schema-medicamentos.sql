-- ============================================================
-- Medicamentos del paciente (expediente 360° → pestaña Medicamentos)
-- Ejecutar en Supabase → SQL Editor.
-- ============================================================

create table if not exists public.paciente_medicamentos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  nombre text not null,
  dosis text,
  frecuencia text,
  via text,
  horario text,
  indicaciones text,
  fecha_inicio date,
  fecha_fin date,
  activo boolean not null default true,
  registrado_por uuid references public.perfiles (id) on delete set null,
  registrado_por_nombre text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists paciente_medicamentos_pac_idx on public.paciente_medicamentos (paciente_id, activo);
alter table public.paciente_medicamentos enable row level security;
drop trigger if exists paciente_medicamentos_updated_at on public.paciente_medicamentos;
create trigger paciente_medicamentos_updated_at
  before update on public.paciente_medicamentos
  for each row execute function public.set_updated_at();
