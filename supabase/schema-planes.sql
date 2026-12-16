-- ============================================================
-- Plan de Atención Gerontológica — catálogo de intervenciones
-- y campos estructurados en ece_planes.
-- Ejecutar en Supabase → SQL Editor (después de schema-ece.sql).
-- ============================================================

-- Columnas estructuradas del plan (JSONB, compatibles con versiones existentes)
alter table public.ece_planes
  add column if not exists valoracion jsonb not null default '{}'::jsonb,
  add column if not exists evaluacion jsonb not null default '{}'::jsonb;

-- Catálogo editable de intervenciones por área de atención
create table if not exists public.plan_catalogo (
  id uuid primary key default gen_random_uuid(),
  area text not null,
  nombre text not null,
  orden integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (area, nombre)
);
create index if not exists plan_catalogo_area_idx on public.plan_catalogo (area, orden);
alter table public.plan_catalogo enable row level security;
drop trigger if exists plan_catalogo_updated_at on public.plan_catalogo;
create trigger plan_catalogo_updated_at
  before update on public.plan_catalogo
  for each row execute function public.set_updated_at();

-- Seed del catálogo (idempotente: solo inserta lo que no exista)
insert into public.plan_catalogo (area, nombre, orden) values
-- 1. Área física y funcional
('Área física y funcional','Ejercicios de movilidad articular',1),
('Área física y funcional','Ejercicios de fortalecimiento muscular',2),
('Área física y funcional','Entrenamiento de equilibrio',3),
('Área física y funcional','Entrenamiento de marcha',4),
('Área física y funcional','Ejercicios de coordinación',5),
('Área física y funcional','Ejercicios de flexibilidad',6),
('Área física y funcional','Entrenamiento de resistencia física',7),
('Área física y funcional','Prevención del desacondicionamiento físico',8),
-- 2. Área cognitiva
('Área cognitiva','Estimulación de memoria',1),
('Área cognitiva','Atención y concentración',2),
('Área cognitiva','Orientación temporal y espacial',3),
('Área cognitiva','Lenguaje y comunicación',4),
('Área cognitiva','Resolución de problemas',5),
('Área cognitiva','Ejercicios de funciones ejecutivas',6),
('Área cognitiva','Actividades de reminiscencia',7),
('Área cognitiva','Juegos de estimulación cognitiva',8),
-- 3. Área psicológica y emocional
('Área psicológica y emocional','Acompañamiento emocional',1),
('Área psicológica y emocional','Actividades de autoestima',2),
('Área psicológica y emocional','Identificación de necesidades emocionales',3),
('Área psicológica y emocional','Actividades de relajación',4),
('Área psicológica y emocional','Promoción de autonomía',5),
('Área psicológica y emocional','Actividades de expresión emocional',6),
('Área psicológica y emocional','Detección de señales de aislamiento o malestar',7),
-- 4. Área social y familiar
('Área social y familiar','Fortalecimiento de redes de apoyo',1),
('Área social y familiar','Integración familiar',2),
('Área social y familiar','Actividades de convivencia',3),
('Área social y familiar','Participación comunitaria',4),
('Área social y familiar','Prevención del aislamiento social',5),
('Área social y familiar','Orientación a familiares',6),
('Área social y familiar','Actividades intergeneracionales',7),
-- 5. Área nutricional
('Área nutricional','Supervisión de hábitos alimentarios',1),
('Área nutricional','Seguimiento de hidratación',2),
('Área nutricional','Educación alimentaria',3),
('Área nutricional','Registro de consumo de alimentos',4),
('Área nutricional','Identificación de dificultades durante la alimentación',5),
('Área nutricional','Seguimiento de recomendaciones nutricionales',6),
-- 6. Área de autocuidado y AVD
('Área de autocuidado y AVD','Entrenamiento en vestido',1),
('Área de autocuidado y AVD','Entrenamiento en higiene personal',2),
('Área de autocuidado y AVD','Entrenamiento en alimentación',3),
('Área de autocuidado y AVD','Entrenamiento en transferencias',4),
('Área de autocuidado y AVD','Entrenamiento en uso del sanitario',5),
('Área de autocuidado y AVD','Fomento de independencia',6),
('Área de autocuidado y AVD','Adaptación de actividades cotidianas',7),
-- 7. Área preventiva y seguridad
('Área preventiva y seguridad','Prevención de caídas',1),
('Área preventiva y seguridad','Identificación de riesgos en el domicilio',2),
('Área preventiva y seguridad','Educación sobre seguridad',3),
('Área preventiva y seguridad','Supervisión de actividades cotidianas',4),
('Área preventiva y seguridad','Prevención de lesiones por presión',5),
('Área preventiva y seguridad','Educación sobre hidratación',6),
('Área preventiva y seguridad','Identificación de señales de alarma',7),
('Área preventiva y seguridad','Orientación sobre uso seguro de ayudas técnicas',8),
-- 8. Área de rehabilitación y movilidad
('Área de rehabilitación y movilidad','Reeducación de la marcha',1),
('Área de rehabilitación y movilidad','Entrenamiento de transferencias',2),
('Área de rehabilitación y movilidad','Ejercicios terapéuticos',3),
('Área de rehabilitación y movilidad','Entrenamiento con ayudas técnicas',4),
('Área de rehabilitación y movilidad','Reeducación postural',5),
('Área de rehabilitación y movilidad','Entrenamiento funcional',6),
('Área de rehabilitación y movilidad','Recuperación de movilidad según valoración profesional',7),
-- 9. Área de participación y recreación
('Área de participación y recreación','Manualidades',1),
('Área de participación y recreación','Música y actividades culturales',2),
('Área de participación y recreación','Juegos grupales',3),
('Área de participación y recreación','Lectura',4),
('Área de participación y recreación','Actividades ocupacionales',5),
('Área de participación y recreación','Jardinería',6),
('Área de participación y recreación','Actividades recreativas adaptadas',7),
-- 10. Área de acompañamiento gerontológico
('Área de acompañamiento gerontológico','Supervisión general',1),
('Área de acompañamiento gerontológico','Acompañamiento domiciliario',2),
('Área de acompañamiento gerontológico','Seguimiento de necesidades',3),
('Área de acompañamiento gerontológico','Orientación a cuidadores',4),
('Área de acompañamiento gerontológico','Seguimiento de actividades',5),
('Área de acompañamiento gerontológico','Comunicación con familiares',6),
('Área de acompañamiento gerontológico','Monitoreo de cambios funcionales',7)
on conflict (area, nombre) do nothing;
