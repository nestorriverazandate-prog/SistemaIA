-- ============================================================
-- Documentos institucionales: constancias y credenciales
-- con folio único, QR de verificación e historial.
-- Ejecutar en Supabase → SQL Editor.
-- ============================================================

create table if not exists public.documentos_institucionales (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  tipo text not null check (tipo in ('constancia_capacitacion', 'credencial_paciente', 'credencial_trabajador')),
  datos jsonb not null default '{}'::jsonb,   -- contenido del documento (curso, participante, fotos, etc.)
  titular text,                              -- nombre del titular para búsqueda
  referencia_tipo text,                      -- p.ej. 'academia_constancia', 'paciente', 'perfil'
  referencia_id uuid,
  estado text not null default 'vigente' check (estado in ('vigente', 'cancelado')),
  motivo_cancelacion text,
  renovado_de uuid references public.documentos_institucionales (id) on delete set null,
  generado_por uuid references public.perfiles (id) on delete set null,
  generado_por_nombre text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists doc_inst_tipo_idx on public.documentos_institucionales (tipo, estado);
create index if not exists doc_inst_titular_idx on public.documentos_institucionales (titular);
alter table public.documentos_institucionales enable row level security;
drop trigger if exists doc_inst_updated_at on public.documentos_institucionales;
create trigger doc_inst_updated_at
  before update on public.documentos_institucionales
  for each row execute function public.set_updated_at();
