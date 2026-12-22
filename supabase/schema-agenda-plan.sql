-- ============================================================
-- Integración Plan de Atención ↔ Agenda
-- Columnas de vinculación y modalidad en visitas + estados ampliados.
-- Ejecutar en Supabase → SQL Editor.
-- ============================================================

alter table public.visitas
  add column if not exists modalidad text not null default 'domicilio',
  add column if not exists actividad text,
  add column if not exists objetivo text,
  add column if not exists indicaciones text,
  add column if not exists plan_id uuid references public.ece_planes (id) on delete set null,
  add column if not exists intervencion_key text,
  add column if not exists serie_id uuid;

create index if not exists visitas_plan_idx on public.visitas (plan_id);
create index if not exists visitas_serie_idx on public.visitas (serie_id);

-- Ampliar estados operativos de la visita (conserva los existentes)
alter table public.visitas drop constraint if exists visitas_estado_check;
alter table public.visitas
  add constraint visitas_estado_check
  check (estado in (
    'pendiente', 'programada', 'confirmada', 'en_camino', 'en_atencion',
    'en_curso', 'finalizada', 'completada', 'reprogramada',
    'cancelada', 'no_show'
  ));
