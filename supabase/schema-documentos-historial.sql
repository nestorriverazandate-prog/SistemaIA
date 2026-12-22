-- ============================================================
-- Historial/trazabilidad de documentos institucionales.
-- Ejecutar en Supabase → SQL Editor.
-- ============================================================

create table if not exists public.documentos_historial (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos_institucionales (id) on delete cascade,
  accion text not null,               -- generado, editado, estado, renovado, eliminado, foto
  detalle text,
  usuario_id uuid references public.perfiles (id) on delete set null,
  usuario_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists doc_hist_doc_idx on public.documentos_historial (documento_id, created_at desc);
alter table public.documentos_historial enable row level security;
-- Sin políticas: acceso solo vía API (service role)
