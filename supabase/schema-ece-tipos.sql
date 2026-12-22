-- ============================================================
-- ECE: ampliar tipos de registro permitidos
-- (identificacion, interrogatorio_aparato, antecedente_alergias)
-- Ejecutar en Supabase → SQL Editor. Idempotente.
-- ============================================================

alter table public.ece_registros drop constraint if exists ece_registros_tipo_check;
alter table public.ece_registros
  add constraint ece_registros_tipo_check check (tipo in (
    'identificacion',
    'antecedente_heredofamiliar',
    'antecedente_patologico',
    'antecedente_alergias',
    'antecedente_no_patologico',
    'interrogatorio',
    'interrogatorio_aparato',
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
    'observacion'
  ));
