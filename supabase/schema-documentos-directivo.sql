-- ============================================================
-- Documentos institucionales: credencial de directivo + estados
-- extendidos (vencida / suspendida). Ejecutar en Supabase → SQL Editor.
-- ============================================================

-- Nuevos tipos de documento permitidos
alter table public.documentos_institucionales
  drop constraint if exists documentos_institucionales_tipo_check;
alter table public.documentos_institucionales
  add constraint documentos_institucionales_tipo_check
  check (tipo in ('constancia_capacitacion', 'credencial_paciente', 'credencial_trabajador', 'credencial_directivo'));

-- Estados operativos de la credencial/documento
alter table public.documentos_institucionales
  drop constraint if exists documentos_institucionales_estado_check;
alter table public.documentos_institucionales
  add constraint documentos_institucionales_estado_check
  check (estado in ('vigente', 'vencida', 'suspendida', 'cancelado'));
