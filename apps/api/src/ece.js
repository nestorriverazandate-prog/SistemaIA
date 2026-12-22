// =====================================================================
// MÓDULO ECE — EXPEDIENTE CLÍNICO ELECTRÓNICO (NOM-024-SSA3-2012 / NOM-004-SSA3-2012)
// Se registra desde index.js: registerEceRoutes(app, { supabase, supabaseAuth, requireUser, isAdmin })
// =====================================================================
import { createHash } from 'node:crypto';

const sha256 = (obj) =>
  createHash('sha256').update(JSON.stringify(obj)).digest('hex');

// ---------- Ámbitos disciplinarios (derivados de profesion/especialidad del perfil) ----------
const TODOS_CLINICOS = ['medico', 'enfermeria', 'psicologia', 'gerontologia', 'nutricion', 'trabajo_social', 'reha'];

function ambitosDe(perfil) {
  const t = `${perfil?.profesion || ''} ${perfil?.especialidad || ''}`.toLowerCase();
  const s = new Set();
  if (/m[eé]dic|doctor|\bdr\b|\bdra\b/.test(t)) s.add('medico');
  if (/enfer/.test(t)) s.add('enfermeria');
  if (/psicolog/.test(t)) s.add('psicologia');
  if (/gerontolog/.test(t)) s.add('gerontologia');
  if (/nutri/.test(t)) s.add('nutricion');
  if (/social|trabajo social/.test(t)) s.add('trabajo_social');
  if (/f[ií]sic|terapeuta|rehabilit/.test(t)) s.add('reha');
  if (/cuidador|asist/.test(t)) s.add('cuidador');
  return s;
}

// ---------- Catálogo de tipos de registro (secciones NOM-004) ----------
// campos: definición de la estructura JSON del contenido
const campo = (k, l, tipo = 'text', extra = {}) => ({ k, l, tipo, ...extra });

// Opciones de campo: 'select' | 'multiselect' | 'catalogo' (buscador sobre
// ece_catalogos por clave) | 'bool' | 'number' | 'date' | 'text' | 'textarea'.
// extra.otro=true agrega campo libre "Especifique"; extra.visibleSi={k,valor}
// muestra el campo solo cuando otro campo vale ese valor.
const cat = (k, l, clave, extra = {}) => campo(k, l, 'catalogo', { catalogo: clave, ...extra });
const sel = (k, l, opciones, extra = {}) => campo(k, l, 'select', { opciones, ...extra });
const ESTADOS_DX = ['medico', 'funcional', 'gerontologico', 'enfermeria'];
const REGIONES_EXPLORACION = [
  ['habitus', 'Habitus exterior'], ['cabeza', 'Cabeza'], ['cuello', 'Cuello'],
  ['torax', 'Tórax'], ['abdomen', 'Abdomen'], ['extremidades', 'Extremidades'],
  ['piel', 'Piel y tegumentos'], ['neurologica', 'Estado neurológico']
];
const SISTEMAS_APARATO = [
  'Sistema cardiovascular', 'Sistema respiratorio', 'Sistema digestivo',
  'Sistema genitourinario', 'Sistema musculoesquelético', 'Sistema nervioso',
  'Sistema endocrino', 'Sistema tegumentario', 'Órganos de los sentidos'
];
const CAMPOS_REGION = REGIONES_EXPLORACION.flatMap(([k, l]) => [
  sel(`region_${k}_estado`, `${l} — estado`, ['normal', 'alterado', 'no_explorado'], { opcionesLabels: { normal: 'Normal', alterado: 'Alterado', no_explorado: 'No explorado' } }),
  campo(`region_${k}_desc`, `${l} — descripción / hallazgos`)
]);

const TIPOS = {
  identificacion: {
    seccion: 'Ficha de identificación', ambitos: ['medico', 'enfermeria', 'gerontologia', 'trabajo_social', 'psicologia', 'nutricion'],
    label: 'Ficha de identificación y contexto social',
    campos: [
      cat('estado_civil', 'Estado civil', 'estado_civil', { otro: true }),
      cat('escolaridad', 'Escolaridad', 'escolaridad', { otro: true }),
      campo('ocupacion', 'Ocupación / actividad previa'),
      cat('religion', 'Religión (opcional)', 'religion', { otro: true }),
      cat('tipo_vivienda', 'Tipo de vivienda', 'tipo_vivienda', { otro: true }),
      cat('convivencia', 'Convivencia', 'convivencia'),
      campo('red_apoyo', 'Red de apoyo', 'textarea'),
      campo('responsable', 'Responsable del paciente'),
      cat('parentesco_responsable', 'Parentesco del responsable', 'parentesco', { otro: true }),
      cat('tipo_cuidador', 'Tipo de cuidador', 'tipo_cuidador', { otro: true })
    ]
  },
  antecedente_heredofamiliar: {
    seccion: 'Antecedentes heredofamiliares', ambitos: ['medico'],
    label: 'Antecedente heredofamiliar',
    campos: [
      cat('padecimiento', 'Padecimiento', 'padecimiento_familiar', { otro: true }),
      campo('familiar', 'Familiar que lo presenta'),
      cat('relacion', 'Parentesco', 'parentesco', { otro: true }),
      sel('presencia', 'Presencia del antecedente', ['presente', 'ausente', 'desconocido'], { opcionesLabels: { presente: 'Presente', ausente: 'Ausente', desconocido: 'Información desconocida' } }),
      campo('nota', 'Observaciones')
    ]
  },
  antecedente_patologico: {
    seccion: 'Antecedentes personales patológicos', ambitos: ['medico', 'enfermeria'],
    label: 'Antecedente patológico',
    campos: [
      cat('padecimiento', 'Padecimiento', 'padecimiento', { otro: true }),
      campo('fecha_diagnostico', 'Fecha de diagnóstico', 'date'),
      campo('tratamiento', 'Tratamiento actual'),
      sel('control', 'Control del padecimiento', ['controlado', 'parcialmente_controlado', 'sin_control', 'desconocido'], { opcionesLabels: { controlado: 'Controlado', parcialmente_controlado: 'Parcialmente controlado', sin_control: 'Sin control', desconocido: 'Desconocido' } }),
      campo('nota', 'Observaciones')
    ]
  },
  antecedente_alergias: {
    seccion: 'Antecedentes personales patológicos', ambitos: ['medico', 'enfermeria'],
    label: 'Alergias, cirugías y hospitalizaciones',
    campos: [
      campo('alergias', 'Alergias (medicamentos, alimentos, otros)', 'textarea'),
      campo('cirugias', 'Cirugías', 'textarea'),
      campo('hospitalizaciones', 'Hospitalizaciones', 'textarea')
    ]
  },
  antecedente_no_patologico: {
    seccion: 'Antecedentes personales no patológicos', ambitos: ['medico', 'enfermeria'],
    label: 'Antecedente no patológico',
    campos: [
      cat('habito', 'Hábito / área', 'habito_np'),
      campo('descripcion', 'Descripción / frecuencia'),
      campo('cantidad', 'Cantidad'),
      campo('tiempo', 'Tiempo de exposición / antigüedad'),
      campo('nota', 'Observaciones particulares')
    ]
  },
  interrogatorio: {
    seccion: 'Interrogatorio y padecimiento actual', ambitos: ['medico'],
    label: 'Interrogatorio / padecimiento actual',
    campos: [campo('motivo', 'Motivo de consulta'), campo('enfermedad_actual', 'Enfermedad actual'), campo('antecedentes_padecimiento', 'Antecedentes del padecimiento'), campo('signos_sintomas', 'Signos y síntomas'), campo('tratamientos_previos', 'Tratamientos previos'), campo('alergias', 'Alergias'), campo('medicamentos_actuales', 'Medicamentos actuales'), campo('nota', 'Nota')]
  },
  interrogatorio_aparato: {
    seccion: 'Interrogatorio por aparatos y sistemas', ambitos: ['medico'],
    label: 'Interrogatorio por aparato / sistema',
    campos: [
      sel('sistema', 'Sistema / aparato', SISTEMAS_APARATO),
      sel('estado', 'Estado referido', ['sin_alteraciones', 'presenta_sintomas', 'no_interrogado', 'no_disponible'], { opcionesLabels: { sin_alteraciones: 'Sin alteraciones referidas', presenta_sintomas: 'Presenta síntomas', no_interrogado: 'No interrogado', no_disponible: 'Información no disponible' } }),
      campo('sintomas', 'Síntomas referidos', 'textarea', { visibleSi: { k: 'estado', valor: 'presenta_sintomas' } }),
      campo('descripcion', 'Otros hallazgos / observaciones')
    ]
  },
  exploracion: {
    seccion: 'Exploración física', ambitos: ['medico'],
    label: 'Exploración física regional',
    campos: [...CAMPOS_REGION, campo('nota', 'Observaciones generales')]
  },
  signos_vitales: {
    seccion: 'Signos vitales y antropometría', ambitos: ['medico', 'enfermeria'],
    label: 'Signos vitales y antropometría',
    campos: [
      campo('presion_arterial', 'Presión arterial (mmHg)'),
      campo('frecuencia_cardiaca', 'Frec. cardíaca (lpm)', 'number'),
      campo('frecuencia_respiratoria', 'Frec. respiratoria (rpm)', 'number'),
      campo('temperatura', 'Temperatura (°C)', 'number'),
      campo('saturacion_o2', 'Saturación O2 (%)', 'number'),
      campo('glucosa', 'Glucosa capilar (mg/dL)', 'number'),
      campo('peso', 'Peso (kg)', 'number'),
      campo('talla', 'Talla (cm)', 'number'),
      campo('imc', 'IMC (calculado)', 'number'),
      campo('perimetro_abdominal', 'Perímetro abdominal (cm)', 'number'),
      campo('nota', 'Observaciones')
    ]
  },
  diagnostico: {
    seccion: 'Diagnósticos y problemas clínicos', ambitos: ['medico'],
    label: 'Diagnóstico / problema clínico',
    campos: [
      cat('diagnostico', 'Diagnóstico / problema', 'padecimiento', { otro: true }),
      cat('tipo_diagnostico', 'Tipo de problema', 'tipo_diagnostico', { otro: true }),
      campo('codigo_cie10', 'Código CIE-10'),
      sel('tipo', 'Certeza diagnóstica', ['definitivo', 'presuntivo', 'probable'], { opcionesLabels: { definitivo: 'Definitivo', presuntivo: 'Presuntivo', probable: 'Probable' } }),
      campo('fecha', 'Fecha de diagnóstico', 'date'),
      campo('profesional_responsable', 'Profesional responsable'),
      campo('nota', 'Observaciones')
    ]
  },
  tratamiento: {
    seccion: 'Tratamientos e indicaciones', ambitos: TODOS_CLINICOS,
    label: 'Tratamiento / indicación',
    campos: [campo('indicacion', 'Indicación / tratamiento'), campo('medicamento', 'Medicamento'), campo('dosis', 'Dosis'), campo('frecuencia', 'Frecuencia'), campo('duracion', 'Duración'), campo('via', 'Vía de administración'), campo('fecha_inicio', 'Fecha de inicio', 'date'), campo('fecha_fin', 'Fecha de término', 'date'), campo('nota', 'Observaciones')]
  },
  nota_evolucion: {
    seccion: 'Notas de evolución', ambitos: TODOS_CLINICOS,
    label: 'Nota de evolución',
    campos: [campo('subjetivo', 'Subjetivo'), campo('objetivo', 'Objetivo'), campo('analisis', 'Análisis'), campo('plan', 'Plan'), campo('evolucion', 'Evolución'), campo('observaciones', 'Observaciones'), campo('recomendaciones', 'Recomendaciones')]
  },
  interconsulta: {
    seccion: 'Interconsultas', ambitos: ['medico'],
    label: 'Interconsulta',
    campos: [campo('especialidad', 'Especialidad solicitada'), campo('motivo', 'Motivo'), campo('fecha_solicitud', 'Fecha de solicitud', 'date'), campo('respuesta', 'Respuesta del especialista'), campo('fecha_respuesta', 'Fecha de respuesta', 'date'), campo('nota', 'Observaciones')]
  },
  estudio: {
    seccion: 'Estudios de laboratorio y gabinete', ambitos: ['medico', 'enfermeria'],
    label: 'Estudio',
    campos: [campo('tipo', 'Tipo', 'select', { opciones: ['laboratorio', 'gabinete', 'imagen', 'otro'] }), campo('nombre', 'Nombre del estudio'), campo('fecha', 'Fecha', 'date'), campo('resultado', 'Resultado'), campo('archivo_ref', 'Referencia de archivo'), campo('nota', 'Observaciones')]
  },
  referencia: {
    seccion: 'Referencias y contrarreferencias', ambitos: ['medico'],
    label: 'Referencia / contrarreferencia',
    campos: [campo('tipo', 'Tipo', 'select', { opciones: ['referencia', 'contrarreferencia'] }), campo('destino', 'Unidad / profesional destino'), campo('motivo', 'Motivo'), campo('fecha', 'Fecha', 'date'), campo('respuesta', 'Respuesta / contrarreferencia'), campo('nota', 'Observaciones')]
  },
  consentimiento: {
    seccion: 'Consentimientos informados', ambitos: ['medico', 'enfermeria', 'psicologia'],
    label: 'Consentimiento informado',
    campos: [campo('tipo', 'Tipo de consentimiento'), campo('texto', 'Texto informado al paciente/tutor', 'textarea'), campo('otorgado_por', 'Otorgado por'), campo('testigo', 'Testigo'), campo('fecha', 'Fecha', 'date'), campo('nota', 'Observaciones')]
  },
  documento: {
    seccion: 'Documentos complementarios', ambitos: TODOS_CLINICOS,
    label: 'Documento complementario',
    campos: [campo('nombre', 'Nombre del documento'), campo('tipo_archivo', 'Tipo de archivo'), campo('descripcion', 'Descripción'), campo('archivo_ref', 'Referencia de archivo'), campo('nota', 'Observaciones')]
  },
  seguimiento: {
    seccion: 'Seguimiento clínico', ambitos: TODOS_CLINICOS,
    label: 'Seguimiento clínico',
    campos: [campo('objetivo', 'Objetivo de seguimiento'), campo('accion', 'Acción realizada'), campo('resultado', 'Resultado'), campo('proxima_fecha', 'Próxima fecha', 'date'), campo('nota', 'Observaciones')]
  },
  observacion: {
    seccion: 'Observaciones de cuidado (cuidador)', ambitos: ['cuidador'],
    label: 'Observación / incidencia de cuidado',
    campos: [campo('actividad', 'Actividad realizada'), campo('incidencia', 'Incidencia'), campo('observacion', 'Observación'), campo('recomendacion', 'Recomendación')]
  }
};

// ---------- Instrumentos de valoración gerontológica ----------
// Formas:
//  - reactivos: preguntas con opciones puntuadas; el puntaje se calcula en
//    servidor (suma de puntos de la opción elegida) y la interpretación sale
//    de `rangos`. respuestas = { <k>: <valor de opción> }.
//  - medida: una sola cifra numérica (p.ej. TUG en segundos).
//  - libre: ítems de texto con puntaje capturado manualmente (MMSE/MoCA).
const op = (v, texto, puntos) => ({ v, texto, puntos });
const SI_NO = (puntosSi = 1) => [op('si', 'Sí', puntosSi), op('no', 'No', 0)];
const PREG = (k, texto, opciones) => ({ k, texto, opciones });

const INSTRUMENTOS = {
  // Índice de Barthel — 10 actividades, 0-100 (versión estándar)
  barthel: {
    label: 'Índice de Barthel (ABVD)', ambitos: ['medico', 'enfermeria', 'gerontologia'],
    reactivos: true,
    preguntas: [
      PREG('alimentacion', 'Alimentación', [op('total', 'Totalmente dependiente', 0), op('ayuda', 'Necesita ayuda', 5), op('ind', 'Independiente', 10)]),
      PREG('bano', 'Baño', [op('dep', 'Dependiente', 0), op('ind', 'Independiente', 5)]),
      PREG('aseo', 'Aseo personal', [op('ayuda', 'Necesita ayuda', 0), op('ind', 'Independiente', 5)]),
      PREG('vestido', 'Vestido', [op('imposible', 'Imposible', 0), op('ayuda', 'Necesita ayuda', 5), op('ind', 'Independiente', 10)]),
      PREG('deposit', 'Deposiciones', [op('incont', 'Incontinente', 0), op('ocasional', 'Ocasionalmente incont.', 5), op('continente', 'Continente', 10)]),
      PREG('miccion', 'Micción', [op('incont', 'Incontinente', 0), op('ocasional', 'Ocasionalmente incont. o necesita ayuda', 5), op('continente', 'Continente', 10)]),
      PREG('retrete', 'Uso del retrete', [op('dep', 'Dependiente', 0), op('ayuda', 'Necesita algo de ayuda', 5), op('ind', 'Independiente', 10)]),
      PREG('transferencias', 'Transferencias (cama/silla)', [op('imposible', 'Imposible', 0), op('ayuda_mucha', 'Con ayuda importante', 5), op('ayuda_poca', 'Con ayuda leve', 10), op('ind', 'Independiente', 15)]),
      PREG('deambulacion', 'Deambulación', [op('inmovil', 'Inmóvil', 0), op('silla', 'En silla de ruedas', 5), op('ayuda', 'Con ayuda de otra persona o andador', 10), op('ind', 'Independiente', 15)]),
      PREG('escaleras', 'Subir escaleras', [op('imposible', 'Imposible', 0), op('ayuda', 'Necesita ayuda', 5), op('ind', 'Independiente', 10)])
    ],
    rangos: [
      { min: 0, max: 20, texto: 'Dependencia severa' },
      { min: 21, max: 60, texto: 'Dependencia moderada' },
      { min: 61, max: 90, texto: 'Dependencia leve' },
      { min: 91, max: 99, texto: 'Independencia muy leve' },
      { min: 100, max: 100, texto: 'Independiente' }
    ],
    nota: 'Índice de Barthel: 0-100 puntos. Puntaje automático según las opciones elegidas.'
  },
  // Índice de Katz — 6 ABVD básicas, 1 punto c/u (0-6)
  katz: {
    label: 'Índice de Katz (ABVD básicas)', ambitos: ['medico', 'enfermeria', 'gerontologia'],
    reactivos: true,
    preguntas: [
      PREG('bano', 'Baño', SI_NO()), PREG('vestido', 'Vestido', SI_NO()),
      PREG('aseo', 'Aseo personal', SI_NO()), PREG('traslado', 'Traslado (cama/silla)', SI_NO()),
      PREG('continencia', 'Continencia (micción y deposición)', SI_NO()), PREG('alimentacion', 'Alimentación', SI_NO())
    ],
    rangos: [
      { min: 6, max: 6, texto: 'Independiente en todas las funciones' },
      { min: 4, max: 5, texto: 'Dependencia moderada' },
      { min: 0, max: 3, texto: 'Dependencia severa' }
    ],
    nota: 'Índice de Katz: cada función se puntúa 1 (independiente) o 0 (dependiente). Total 0-6.'
  },
  // Lawton y Brody — 8 AIVD, 1 punto c/u (0-8)
  lawton: {
    label: 'Escala de Lawton y Brody (AIVD)', ambitos: ['medico', 'enfermeria', 'gerontologia', 'trabajo_social'],
    reactivos: true,
    preguntas: [
      PREG('telefono', 'Uso del teléfono', SI_NO()), PREG('compras', 'Compras', SI_NO()),
      PREG('cocina', 'Preparación de alimentos', SI_NO()), PREG('hogar', 'Mantenimiento del hogar', SI_NO()),
      PREG('lavanderia', 'Lavado de ropa', SI_NO()), PREG('transporte', 'Medios de transporte', SI_NO()),
      PREG('medicacion', 'Manejo de medicación', SI_NO()), PREG('finanzas', 'Manejo del dinero', SI_NO())
    ],
    rangos: [
      { min: 6, max: 8, texto: 'Independiente o dependencia leve' },
      { min: 3, max: 5, texto: 'Dependencia moderada' },
      { min: 0, max: 2, texto: 'Dependencia severa' }
    ],
    nota: 'Escala de Lawton y Brody: 8 actividades instrumentales, 1 punto c/u. Total 0-8.'
  },
  // GDS-15 — Escala geriátrica de depresión, 15 reactivos 0/1
  gds: {
    label: 'Escala geriátrica de depresión (GDS-15)', ambitos: ['psicologia', 'medico', 'gerontologia'],
    reactivos: true,
    preguntas: [
      PREG('p1', '¿Está usted satisfecho/a con su vida?', [op('si', 'Sí', 0), op('no', 'No', 1)]),
      PREG('p2', '¿Ha abandonado muchas actividades e intereses?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p3', '¿Siente que su vida está vacía?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p4', '¿Se aburre mucho?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p5', '¿Está usted de buen ánimo la mayor parte del tiempo?', [op('si', 'Sí', 0), op('no', 'No', 1)]),
      PREG('p6', '¿Tiene miedo de que algo malo le suceda?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p7', '¿Se siente feliz la mayor parte del tiempo?', [op('si', 'Sí', 0), op('no', 'No', 1)]),
      PREG('p8', '¿Se siente a menudo indefenso/a?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p9', '¿Prefiere quedarse en casa a salir y hacer cosas nuevas?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p10', '¿Cree que tiene más problemas con la memoria que la mayoría?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p11', '¿Cree que es una carga para sus familiares?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p12', '¿Siente que su vida ahora vale poco?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p13', '¿Se siente lleno/a de energía?', [op('si', 'Sí', 0), op('no', 'No', 1)]),
      PREG('p14', '¿Siente que su situación no tiene salida?', [op('si', 'Sí', 1), op('no', 'No', 0)]),
      PREG('p15', '¿Cree que la mayoría de la gente estaría mejor si usted estuviera muerto/a?', [op('si', 'Sí', 1), op('no', 'No', 0)])
    ],
    rangos: [
      { min: 0, max: 5, texto: 'Normal' },
      { min: 6, max: 10, texto: 'Depresión leve' },
      { min: 11, max: 15, texto: 'Depresión moderada a severa' }
    ],
    nota: 'GDS-15: 15 reactivos, cada respuesta de riesgo suma 1 punto. Total 0-15.'
  },
  // MNA-SF — cribado nutricional, 6 reactivos, 0-14
  mna: {
    label: 'Cribado nutricional (MNA-SF)', ambitos: ['medico', 'nutricion', 'gerontologia'],
    reactivos: true,
    preguntas: [
      PREG('ingesta', '¿Ha disminuido la ingesta alimentaria en los últimos 3 meses?', [op('grave', 'Disminución grave', 0), op('moderada', 'Disminución moderada', 1), op('no', 'No', 2)]),
      PREG('peso', '¿Pérdida de peso en los últimos 3 meses?', [op('mas3', 'Más de 3 kg', 0), op('no_sabe', 'No lo sabe', 1), op('1a3', 'Entre 1 y 3 kg', 2), op('no', 'No', 3)]),
      PREG('movilidad', 'Movilidad', [op('cama', 'Postrado en cama o silla', 0), op('sale', 'Puede levantarse pero no sale', 1), op('sale_pleno', 'Sale a la calle', 2)]),
      PREG('estres', '¿Enfermedad aguda o estrés psicológico en los últimos 3 meses?', [op('si', 'Sí', 0), op('no', 'No', 2)]),
      PREG('neuro', 'Problemas neuropsicológicos', [op('grave', 'Demencia o depresión grave', 0), op('leve', 'Demencia leve', 1), op('no', 'Ninguno', 2)]),
      PREG('imc', 'IMC o circunferencia de pantorrilla', [op('imc_bajo', 'IMC < 19', 0), op('imc_19_21', 'IMC 19 a <21', 1), op('imc_21_23', 'IMC 21 a <23', 2), op('imc_alto', 'IMC ≥ 23 (o pantorrilla ≥ 31 cm)', 3)])
    ],
    rangos: [
      { min: 12, max: 14, texto: 'Estado nutricional normal' },
      { min: 8, max: 11, texto: 'Riesgo de desnutrición' },
      { min: 0, max: 7, texto: 'Desnutrición' }
    ],
    nota: 'MNA-SF: 6 reactivos, total 0-14. 12-14 normal, 8-11 riesgo, 0-7 desnutrición. Si puntaje ≤ 11 se recomienda la evaluación completa MNA.'
  },
  // TUG — medida única en segundos
  tug: {
    label: 'Marcha y equilibrio (TUG)', ambitos: ['medico', 'enfermeria', 'gerontologia', 'reha'],
    medida: { k: 'segundos', label: 'Tiempo TUG (segundos)', unidad: 's' },
    rangos: [
      { min: 0, max: 10, texto: 'Normal' },
      { min: 10.1, max: 20, texto: 'Riesgo moderado de caídas' },
      { min: 20.1, max: 999, texto: 'Alto riesgo de caídas' }
    ],
    nota: 'Timed Up and Go: cronometrar el tiempo total. <10 s normal, 10-20 s riesgo moderado, >20 s alto riesgo.'
  },
  // Riesgo de caídas — cribado sí/no
  caidas: {
    label: 'Riesgo de caídas (cribado)', ambitos: ['medico', 'enfermeria', 'gerontologia', 'reha'],
    reactivos: true,
    preguntas: [
      PREG('caidas_ano', '¿Se ha caído en el último año?', SI_NO()),
      PREG('miedo', '¿Tiene miedo a caer?', SI_NO()),
      PREG('dispositivos', '¿Usa dispositivos de ayuda para caminar?', SI_NO()),
      PREG('vision', '¿Alteraciones de la visión?', SI_NO()),
      PREG('ortostatica', '¿Hipotensión ortostática?', SI_NO()),
      PREG('medicamentos', '¿Toma medicamentos que aumentan el riesgo de caídas?', SI_NO())
    ],
    nota: 'Cada "Sí" suma 1 punto. Puntaje más alto = mayor riesgo; ≥2 "Sí" justifica valoración de riesgo.'
  },
  // Red de apoyo social — cribado sí/no
  red_apoyo: {
    label: 'Red de apoyo social (cribado)', ambitos: ['medico', 'trabajo_social', 'gerontologia'],
    reactivos: true,
    preguntas: [
      PREG('convive', '¿Convive con familiares o acompañante?', SI_NO()),
      PREG('visitas', '¿Recibe visitas de familiares o amigos?', SI_NO()),
      PREG('apoyo_act', '¿Tiene apoyo para actividades de la vida diaria?', SI_NO()),
      PREG('servicios', '¿Acceso a servicios comunitarios o de salud?', SI_NO()),
      PREG('economico', '¿Situación económica suficiente?', SI_NO()),
      PREG('vivienda', '¿Vivienda adecuada y segura?', SI_NO())
    ],
    nota: 'Cada "Sí" suma 1 punto (0-6). Menor puntaje = menor red de apoyo.'
  },
  // Sobrecarga del cuidador — cribado
  zarit: {
    label: 'Sobrecarga del cuidador (cribado)', ambitos: ['gerontologia', 'trabajo_social', 'medico'],
    reactivos: true,
    preguntas: [
      PREG('salud', '¿El cuidado afecta su estado de salud?', SI_NO()),
      PREG('estres', '¿Percibe estrés por el cuidado?', SI_NO()),
      PREG('tiempo', '¿Dedica muchas horas al cuidado?', SI_NO()),
      PREG('vida_social', '¿El cuidado limita su vida social?', SI_NO()),
      PREG('economico', '¿El cuidado genera impacto económico?', SI_NO())
    ],
    nota: 'Cribado de sobrecarga: cada "Sí" suma 1 (0-5). Para evaluación completa usar Zarit-22/29.'
  },
  // Escalas largas: puntaje capturado manualmente (reactivos completos no incluidos)
  mmse: {
    label: 'Evaluación cognitiva (MMSE)', ambitos: ['medico', 'psicologia', 'gerontologia'],
    items: ['Orientación temporal', 'Orientación espacial', 'Memoria inmediata', 'Atención y cálculo', 'Memoria diferida', 'Lenguaje', 'Praxis constructiva'],
    nota: 'MMSE completo: 30 reactivos. Registre el puntaje total manualmente. 24-30 normal, 19-23 deterioro leve, 10-18 moderado, <10 severo.'
  },
  moaca: {
    label: 'Evaluación cognitiva (MoCA)', ambitos: ['medico', 'psicologia', 'gerontologia'],
    items: ['Visuoespacial/ejecutiva', 'Denominación', 'Atención', 'Lenguaje', 'Abstracción', 'Memoria diferida', 'Orientación'],
    nota: 'MoCA completo: 30 puntos (1 punto de bonificación si ≤12 años de escolaridad). Registre el puntaje total manualmente. <26 sugiere deterioro cognitivo.'
  },
  pfeiffer: {
    label: 'Cuestionario de Pfeiffer (SPMSQ)', ambitos: ['medico', 'psicologia', 'gerontologia'],
    items: ['Fecha actual', 'Día de la semana', 'Mes', 'Año', 'Nombre del lugar', 'Reconocimiento de 2 objetos', 'Recuerdo de 3 palabras', 'Restas seriadas', 'Inversión de dígitos', 'Lectura y orden'],
    nota: 'Pfeiffer: 10 reactivos, cuenta los errores (0-10). Ajustar por escolaridad: 0-1 errores normal (alta escolaridad), 0-2 (media), 0-3 (baja).'
  }
};

// Puntaje automático de instrumentos con reactivos
function puntajeDe(instrumento, respuestas) {
  const meta = INSTRUMENTOS[instrumento];
  if (!meta?.reactivos || !respuestas || typeof respuestas !== 'object') return null;
  let total = 0, contestadas = 0;
  for (const p of meta.preguntas) {
    const v = respuestas[p.k];
    if (v == null || v === '') continue;
    contestadas++;
    const o = p.opciones.find((x) => String(x.v) === String(v));
    if (o) total += Number(o.puntos) || 0;
  }
  return contestadas ? total : null;
}
function interpretacionDe(instrumento, puntaje) {
  const meta = INSTRUMENTOS[instrumento];
  if (puntaje == null || !meta?.rangos) return null;
  const r = meta.rangos.find((x) => puntaje >= x.min && puntaje <= x.max);
  return r ? r.texto : null;
}
function medidaDe(instrumento, respuestas) {
  const meta = INSTRUMENTOS[instrumento];
  if (!meta?.medida || !respuestas) return null;
  const n = Number(respuestas[meta.medida.k]);
  return isNaN(n) ? null : n;
}

const TIPOS_DOCUMENTO = ['historia_clinica', 'expediente_completo', 'nota_evolucion', 'valoracion_gero', 'plan_atencion', 'resumen_clinico', 'reporte_seguimiento'];

export function registerEceRoutes(app, { supabase, supabaseAuth, requireUser, isAdmin }) {
  const esAdmin = isAdmin;

  const ipDe = (req) =>
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip || null;

  // Datos institucionales (config_institucion) con caché de 5 min;
  // si la tabla aún no existe, usa el nombre por defecto
  let cfgCache = { ts: 0, data: null };
  async function configInstitucion() {
    if (Date.now() - cfgCache.ts < 5 * 60 * 1000 && cfgCache.data !== undefined) return cfgCache.data;
    try {
      const { data } = await supabase.from('config_institucion').select('*').eq('id', true).maybeSingle();
      cfgCache = { ts: Date.now(), data: data || {} };
    } catch { cfgCache = { ts: Date.now(), data: {} }; }
    return cfgCache.data;
  }
  const nombreAgencia = (cfg) => cfg?.nombre_agencia || 'Agencia Gerontológica Integral';
  const datosInstitucionPdf = (cfg) =>
    [cfg?.razon_social, cfg?.direccion, [cfg?.telefono, cfg?.email].filter(Boolean).join(' · ')]
      .filter(Boolean).join('  |  ');

  async function auditar(req, accion, datos = {}) {
    try {
      await supabase.from('ece_auditoria').insert({
        usuario_id: req.user?.id || null,
        usuario_email: req.user?.email || null,
        accion,
        expediente_id: datos.expediente_id || null,
        paciente_id: datos.paciente_id || null,
        registro_id: datos.registro_id || null,
        documento_id: datos.documento_id || null,
        detalle: datos.detalle || {},
        ip: ipDe(req),
        resultado: datos.resultado || 'exito'
      });
    } catch (e) { console.error('ece_auditoria:', e.message); }
  }

  const denegar = async (req, res, accion, datos, mensaje = 'Sin permiso para esta operación') => {
    await auditar(req, 'acceso_denegado', { ...datos, detalle: { motivo: mensaje }, resultado: 'denegado' });
    return res.status(403).json({ error: mensaje });
  };

  // Expediente único por paciente; se crea perezosamente con folio consecutivo
  async function asegurarExpediente(pacienteId, req) {
    const { data: existente } = await supabase
      .from('ece_expedientes').select('*').eq('paciente_id', pacienteId).maybeSingle();
    if (existente) return existente;
    const anio = new Date().getFullYear();
    const { count } = await supabase
      .from('ece_expedientes').select('id', { count: 'exact', head: true }).gte('apertura_at', `${anio}-01-01`);
    for (let i = 0; i < 5; i++) {
      const folio = `ECE-${anio}-${String((count || 0) + 1 + i).padStart(4, '0')}`;
      const { data, error } = await supabase.from('ece_expedientes').insert({
        paciente_id: pacienteId, folio, creado_por: req.user?.id || null
      }).select().single();
      if (!error) return data;
      if (!/duplicate|unique/i.test(error.message || '')) throw error;
    }
    throw new Error('No se pudo generar el folio del expediente');
  }

  async function pacienteDe(id) {
    const { data } = await supabase.from('pacientes').select('*').eq('id', id).maybeSingle();
    return data;
  }

  // Acceso de lectura: admin siempre; staff/cuidador solo si está asignado
  // (visita vigente) o ya tiene registros propios en el expediente.
  async function puedeLeerEce(req, pacienteId) {
    if (esAdmin(req)) return true;
    const rol = req.user?.perfil?.rol;
    // Familiar con vínculo activo: solo lectura (portal familiar)
    if (rol === 'familiar') {
      const { data: v } = await supabase.from('vinculos_familiar').select('id').eq('paciente_id', pacienteId).eq('familiar_id', req.user.id).eq('activo', true).limit(1);
      return !!v?.length;
    }
    if (!['staff', 'cuidador'].includes(rol)) return false;
    const [{ data: visitas }, { data: regs }] = await Promise.all([
      supabase.from('visitas').select('id, estado').eq('paciente_id', pacienteId).eq('trabajador_id', req.user.id).limit(10),
      supabase.from('ece_registros').select('id').eq('paciente_id', pacienteId).eq('autor_id', req.user.id).limit(1)
    ]);
    return (visitas || []).some((v) => !['cancelada', 'no_show'].includes(v.estado)) || (regs || []).length > 0;
  }

  const esCuidadorVista = (req) => req.user?.perfil?.rol === 'cuidador' && !esAdmin(req);

  function ambitosEfectivos(req) {
    if (esAdmin(req)) return new Set([...TODOS_CLINICOS, 'cuidador', 'admin']);
    const s = ambitosDe(req.user?.perfil);
    if (req.user?.perfil?.rol === 'cuidador') s.add('cuidador');
    if (req.user?.perfil?.rol === 'staff' && s.size === 0) s.add('medico'); // staff sin disciplina capturada
    return s;
  }

  const permiteTipo = (req, tipo) => {
    if (!TIPOS[tipo]) return false;
    const amb = ambitosEfectivos(req);
    return TIPOS[tipo].ambitos.some((a) => amb.has(a));
  };

  async function verificarPassword(req, password) {
    if (!password) return false;
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email: req.user.email, password: String(password)
    });
    return !error && !!data?.user;
  }

  const limpiarContenido = (tipo, body) => {
    const def = TIPOS[tipo];
    const out = {};
    for (const c of def.campos) {
      // Campos condicionales: si no se cumplen, no se guardan
      if (c.visibleSi && String(body?.[c.visibleSi.k] ?? '') !== String(c.visibleSi.valor)) continue;
      const v = body?.[c.k];
      if (v == null || v === '') continue;
      if (c.tipo === 'number') { const n = Number(v); if (!isNaN(n)) out[c.k] = n; continue; }
      if (c.tipo === 'bool') { out[c.k] = v === true || v === 'true' || v === 'si' || v === 'sí' || v === 1 || v === '1'; continue; }
      if (c.tipo === 'multiselect') {
        const arr = (Array.isArray(v) ? v : [v]).map((x) => String(x).slice(0, 300)).filter(Boolean).slice(0, 50);
        if (arr.length) out[c.k] = arr;
        continue;
      }
      out[c.k] = String(v).slice(0, c.tipo === 'textarea' ? 8000 : 2000);
      // Campos con opción "Otro": guardar la especificación en <k>_otro
      if (c.otro) {
        const o = body?.[`${c.k}_otro`];
        if (o != null && String(o).trim()) out[`${c.k}_otro`] = String(o).slice(0, 500);
      }
    }
    return out;
  };

  // =====================================================================
  // CATÁLOGOS (metadatos para el frontend)
  // =====================================================================
  app.get('/api/ece/catalogos', requireUser, async (req, res) => {
    if (!['admin', 'staff', 'cuidador'].includes(req.user?.perfil?.rol)) {
      return res.status(403).json({ error: 'Sin permiso' });
    }
    const { data: catalogos } = await supabase.from('ece_catalogos').select('*').eq('activo', true).order('clave').order('codigo');
    res.json({ tipos: TIPOS, instrumentos: INSTRUMENTOS, documentos: TIPOS_DOCUMENTO, catalogos: catalogos || [] });
  });

  // =====================================================================
  // PANEL DE CONTROL Y SEGUIMIENTO
  // =====================================================================
  app.get('/api/ece/panel', requireUser, async (req, res) => {
    try {
      const rol = req.user?.perfil?.rol;
      if (!['admin', 'staff', 'cuidador'].includes(rol)) return res.status(403).json({ error: 'Sin permiso' });
      const admin = esAdmin(req);
      const hoy = new Date().toISOString().slice(0, 10);
      const en7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);

      let qExp = supabase.from('ece_expedientes').select('id, paciente_id, estado, apertura_at', { count: 'exact' });
      let qReg = supabase.from('ece_registros').select('id, estado, created_at', { count: 'exact' });
      let qVal = supabase.from('ece_valoraciones').select('id, estado', { count: 'exact' });
      if (!admin) {
        const { data: mias } = await supabase.from('visitas').select('paciente_id').eq('trabajador_id', req.user.id).not('estado', 'in', '("cancelada","no_show")');
        const ids = [...new Set((mias || []).map((v) => v.paciente_id))];
        if (!ids.length) return res.json({ total_expedientes: 0, expedientes_activos: 0, registros_borrador: 0, valoraciones_borrador: 0, proximas_consultas: [], alertas: [] });
        qExp = qExp.in('paciente_id', ids); qReg = qReg.in('paciente_id', ids); qVal = qVal.in('paciente_id', ids);
      }
      const [exp, regBorr, valBorr, prox, { count: totalExp }] = await Promise.all([
        qExp,
        qReg.eq('estado', 'borrador'),
        qVal.eq('estado', 'borrador'),
        supabase.from('visitas').select('id, paciente_id, fecha, hora_programada, estado, perfiles(nombre)').gte('fecha', hoy).lte('fecha', en7).eq('estado', 'programada').order('fecha').limit(50),
        supabase.from('ece_expedientes').select('id', { count: 'exact', head: true })
      ]);
      // Alertas: valoraciones con más de 90 días sin aplicar (última finalizada por paciente)
      const hace90 = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
      let qUlt = supabase.from('ece_valoraciones').select('paciente_id, fecha').eq('estado', 'finalizado').order('fecha', { ascending: false });
      if (!admin) {
        const ids = (exp.data || []).map((e) => e.paciente_id);
        if (!ids.length) qUlt = qUlt.in('paciente_id', ['00000000-0000-0000-0000-000000000000']);
        else qUlt = qUlt.in('paciente_id', ids);
      }
      const { data: vals } = await qUlt.limit(2000);
      const ultimaPorPac = {};
      for (const v of vals || []) if (!ultimaPorPac[v.paciente_id]) ultimaPorPac[v.paciente_id] = v.fecha;
      const pacientesSinValoracion = (exp.data || [])
        .filter((e) => !ultimaPorPac[e.paciente_id] || ultimaPorPac[e.paciente_id] < hace90)
        .map((e) => e.paciente_id);
      const alertas = [];
      if (pacientesSinValoracion.length) alertas.push({ tipo: 'valoracion_vencida', mensaje: `${pacientesSinValoracion.length} paciente(s) sin valoración en los últimos 90 días`, paciente_ids: pacientesSinValoracion.slice(0, 20) });
      if ((regBorr.count || 0) > 0) alertas.push({ tipo: 'borradores', mensaje: `${regBorr.count} registro(s) en borrador pendientes de firma`, paciente_ids: [] });
      res.json({
        total_expedientes: totalExp?.count ?? exp.data?.length ?? 0,
        expedientes_activos: (exp.data || []).filter((e) => e.estado === 'abierto').length,
        registros_borrador: regBorr.count || 0,
        valoraciones_borrador: valBorr.count || 0,
        proximas_consultas: prox.data || [],
        alertas
      });
    } catch (e) {
      console.error('ECE panel:', e);
      res.status(500).json({ error: 'Error al obtener panel ECE' });
    }
  });

  // =====================================================================
  // EXPEDIENTE DEL PACIENTE (lectura integral)
  // =====================================================================
  app.get('/api/ece/pacientes/:id/resumen', requireUser, async (req, res) => {
    try {
      const paciente = await pacienteDe(req.params.id);
      if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
      if (!(await puedeLeerEce(req, req.params.id))) return denegar(req, res, 'consulta', { paciente_id: req.params.id });
      const expediente = await asegurarExpediente(req.params.id, req);
      await auditar(req, 'consulta', { expediente_id: expediente.id, paciente_id: req.params.id, detalle: { vista: 'resumen' } });
      const [{ count: regs }, { count: vals }, { count: planes }, { count: docs }] = await Promise.all([
        supabase.from('ece_registros').select('id', { count: 'exact', head: true }).eq('paciente_id', req.params.id).neq('estado', 'anulado'),
        supabase.from('ece_valoraciones').select('id', { count: 'exact', head: true }).eq('paciente_id', req.params.id),
        supabase.from('ece_planes').select('id', { count: 'exact', head: true }).eq('paciente_id', req.params.id).eq('estado', 'vigente'),
        supabase.from('ece_documentos').select('id', { count: 'exact', head: true }).eq('paciente_id', req.params.id)
      ]);
      res.json({ paciente, expediente, conteos: { registros: regs || 0, valoraciones: vals || 0, planes_vigentes: planes || 0, documentos: docs || 0 } });
    } catch (e) {
      console.error('ECE resumen:', e);
      res.status(500).json({ error: 'Error al obtener resumen' });
    }
  });

  app.get('/api/ece/pacientes/:id/expediente', requireUser, async (req, res) => {
    try {
      const paciente = await pacienteDe(req.params.id);
      if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
      if (!(await puedeLeerEce(req, req.params.id))) return denegar(req, res, 'consulta', { paciente_id: req.params.id });
      const expediente = await asegurarExpediente(req.params.id, req);
      await auditar(req, 'consulta', { expediente_id: expediente.id, paciente_id: req.params.id, detalle: { vista: esCuidadorVista(req) ? 'limitada' : 'completa' } });

      const cuidador = esCuidadorVista(req);
      const [regs, vals, planes, docs] = await Promise.all([
        supabase.from('ece_registros').select('*').eq('paciente_id', req.params.id).order('created_at', { ascending: false }).limit(2000),
        supabase.from('ece_valoraciones').select('*').eq('paciente_id', req.params.id).order('fecha', { ascending: false }).limit(500),
        supabase.from('ece_planes').select('*').eq('paciente_id', req.params.id).order('created_at', { ascending: false }).limit(50),
        supabase.from('ece_documentos').select('id, tipo, titulo, hash_sha256, generado_por_nombre, generado_at, created_at').eq('paciente_id', req.params.id).order('created_at', { ascending: false }).limit(200)
      ]);
      // Adendas de todos los registros
      const idsReg = (regs.data || []).map((r) => r.id);
      const { data: adendas } = idsReg.length
        ? await supabase.from('ece_adendas').select('*').in('registro_id', idsReg).order('created_at', { ascending: true }).limit(2000)
        : { data: [] };
      const { data: auditoria } = esAdmin(req)
        ? await supabase.from('ece_auditoria').select('*').eq('paciente_id', req.params.id).order('created_at', { ascending: false }).limit(300)
        : { data: [] };

      if (cuidador) {
        return res.json({
          paciente, expediente,
          registros: (regs.data || []).filter((r) => r.tipo === 'observacion'),
          adendas: [], valoraciones: [], planes: [], documentos: [], auditoria: [],
          vista_limitada: true
        });
      }
      res.json({
        paciente, expediente,
        registros: regs.data || [], adendas: adendas || [],
        valoraciones: vals.data || [], planes: planes.data || [],
        documentos: docs.data || [], auditoria: auditoria || [],
        vista_familiar: req.user?.perfil?.rol === 'familiar' && !esAdmin(req)
      });
    } catch (e) {
      console.error('ECE expediente:', e);
      res.status(500).json({ error: 'Error al obtener expediente' });
    }
  });

  // =====================================================================
  // REGISTROS CLÍNICOS (crear / editar borrador / finalizar / adenda / versión)
  // =====================================================================
  app.post('/api/ece/registros', requireUser, async (req, res) => {
    try {
      const { paciente_id, tipo, contenido, resumen, visita_id } = req.body || {};
      if (!paciente_id || !TIPOS[tipo]) return res.status(400).json({ error: 'paciente_id y tipo válido son requeridos' });
      if (!(await pacienteDe(paciente_id))) return res.status(404).json({ error: 'Paciente no encontrado' });
      if (!(await puedeLeerEce(req, paciente_id))) return denegar(req, res, 'creacion', { paciente_id }, 'Sin acceso al expediente de este paciente');
      if (!permiteTipo(req, tipo)) return denegar(req, res, 'creacion', { paciente_id }, `Su disciplina no puede registrar "${TIPOS[tipo].label}"`);
      const expediente = await asegurarExpediente(paciente_id, req);
      const { data, error } = await supabase.from('ece_registros').insert({
        expediente_id: expediente.id, paciente_id, tipo,
        seccion: TIPOS[tipo].seccion,
        contenido: limpiarContenido(tipo, contenido),
        resumen: resumen ? String(resumen).slice(0, 500) : null,
        visita_id: visita_id || null,
        disciplina: req.user?.perfil?.especialidad || req.user?.perfil?.profesion || null,
        autor_id: req.user.id, autor_nombre: req.user?.perfil?.nombre || req.user.email, autor_email: req.user.email,
        estado: 'borrador'
      }).select().single();
      if (error) throw error;
      await auditar(req, 'creacion', { expediente_id: expediente.id, paciente_id, registro_id: data.id, detalle: { tipo } });
      res.status(201).json({ registro: data });
    } catch (e) {
      console.error('ECE crear registro:', e);
      res.status(500).json({ error: 'Error al crear registro' });
    }
  });

  async function obtenerRegistro(id) {
    const { data } = await supabase.from('ece_registros').select('*').eq('id', id).maybeSingle();
    return data;
  }

  app.patch('/api/ece/registros/:id', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (reg.estado !== 'borrador') return res.status(403).json({ error: 'Registro finalizado: use una adenda o cree una nueva versión' });
      if (!esAdmin(req) && reg.autor_id !== req.user.id) return denegar(req, res, 'modificacion', { registro_id: reg.id, paciente_id: reg.paciente_id });
      const update = {};
      if (req.body.contenido != null) update.contenido = limpiarContenido(reg.tipo, req.body.contenido);
      if (req.body.resumen != null) update.resumen = String(req.body.resumen).slice(0, 500);
      if (req.body.visita_id !== undefined) update.visita_id = req.body.visita_id || null;
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nada que actualizar' });
      const { data, error } = await supabase.from('ece_registros').update(update).eq('id', reg.id).select().single();
      if (error) throw error;
      await auditar(req, 'modificacion', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: reg.id, detalle: { campos: Object.keys(update) } });
      res.json({ registro: data });
    } catch (e) {
      console.error('ECE editar registro:', e);
      res.status(500).json({ error: 'Error al actualizar registro' });
    }
  });

  app.delete('/api/ece/registros/:id', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (reg.estado === 'finalizado') return res.status(403).json({ error: 'Un registro finalizado no se puede eliminar (NOM-024)' });
      if (!esAdmin(req) && reg.autor_id !== req.user.id) return denegar(req, res, 'eliminacion', { registro_id: reg.id, paciente_id: reg.paciente_id });
      const { error } = await supabase.from('ece_registros').delete().eq('id', reg.id);
      if (error) throw error;
      await auditar(req, 'eliminacion', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: reg.id, detalle: { tipo: reg.tipo } });
      res.json({ ok: true });
    } catch (e) {
      console.error('ECE eliminar registro:', e);
      res.status(500).json({ error: 'Error al eliminar registro' });
    }
  });

  // Firma electrónica: verifica identidad (contraseña) + huella SHA-256 + fecha/hora + IP
  app.post('/api/ece/registros/:id/finalizar', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (reg.estado === 'finalizado') return res.status(400).json({ error: 'El registro ya está finalizado' });
      if (reg.estado === 'anulado') return res.status(400).json({ error: 'El registro está anulado' });
      if (!esAdmin(req) && reg.autor_id !== req.user.id) return denegar(req, res, 'finalizacion', { registro_id: reg.id, paciente_id: reg.paciente_id });
      if (!(await puedeLeerEce(req, reg.paciente_id))) return denegar(req, res, 'finalizacion', { registro_id: reg.id, paciente_id: reg.paciente_id });
      const okPassword = await verificarPassword(req, req.body?.password);
      if (!okPassword) return res.status(403).json({ error: 'Firma rechazada: verifica tu contraseña para firmar el registro' });
      const hash = sha256({ tipo: reg.tipo, contenido: reg.contenido, paciente_id: reg.paciente_id, version: reg.version });
      const { data, error } = await supabase.from('ece_registros').update({
        estado: 'finalizado', hash_sha256: hash,
        finalizado_at: new Date().toISOString(),
        firmado_por: req.user.email,
        firma_tipo: 'electronica_verificada'
      }).eq('id', reg.id).select().single();
      if (error) throw error;
      await auditar(req, 'finalizacion', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: reg.id, detalle: { hash, firma_tipo: 'electronica_verificada' } });
      res.json({ registro: data });
    } catch (e) {
      console.error('ECE finalizar:', e);
      res.status(500).json({ error: 'Error al finalizar registro' });
    }
  });

  app.post('/api/ece/registros/:id/anular', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (!esAdmin(req)) return denegar(req, res, 'anulacion', { registro_id: reg.id, paciente_id: reg.paciente_id }, 'Solo el directivo puede anular registros');
      const motivo = String(req.body?.motivo || '').slice(0, 1000);
      if (!motivo) return res.status(400).json({ error: 'Se requiere el motivo de la anulación' });
      const { data, error } = await supabase.from('ece_registros').update({
        estado: 'anulado', motivo_anulacion: motivo
      }).eq('id', reg.id).select().single();
      if (error) throw error;
      await auditar(req, 'anulacion', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: reg.id, detalle: { motivo } });
      res.json({ registro: data });
    } catch (e) {
      console.error('ECE anular:', e);
      res.status(500).json({ error: 'Error al anular registro' });
    }
  });

  app.post('/api/ece/registros/:id/adenda', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (!(await puedeLeerEce(req, reg.paciente_id))) return denegar(req, res, 'adenda', { registro_id: reg.id, paciente_id: reg.paciente_id });
      const texto = String(req.body?.texto || '').trim().slice(0, 4000);
      if (!texto) return res.status(400).json({ error: 'El texto de la adenda es requerido' });
      const { data, error } = await supabase.from('ece_adendas').insert({
        registro_id: reg.id, expediente_id: reg.expediente_id, paciente_id: reg.paciente_id,
        tipo: req.body?.tipo === 'correccion' ? 'correccion' : 'aclaracion',
        texto, motivo: req.body?.motivo ? String(req.body.motivo).slice(0, 1000) : null,
        autor_id: req.user.id, autor_nombre: req.user?.perfil?.nombre || req.user.email, autor_email: req.user.email
      }).select().single();
      if (error) throw error;
      await auditar(req, 'adenda', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: reg.id, detalle: { adenda_id: data.id, tipo: data.tipo } });
      res.status(201).json({ adenda: data });
    } catch (e) {
      console.error('ECE adenda:', e);
      res.status(500).json({ error: 'Error al registrar adenda' });
    }
  });

  // Nueva versión de un registro finalizado/anulado (borrador editable)
  app.post('/api/ece/registros/:id/version', requireUser, async (req, res) => {
    try {
      const reg = await obtenerRegistro(req.params.id);
      if (!reg) return res.status(404).json({ error: 'Registro no encontrado' });
      if (reg.estado === 'borrador') return res.status(400).json({ error: 'El registro ya es un borrador editable' });
      if (!esAdmin(req) && reg.autor_id !== req.user.id) return denegar(req, res, 'nueva_version', { registro_id: reg.id, paciente_id: reg.paciente_id });
      const { data, error } = await supabase.from('ece_registros').insert({
        expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, tipo: reg.tipo,
        seccion: reg.seccion, contenido: reg.contenido, resumen: reg.resumen,
        visita_id: reg.visita_id, disciplina: reg.disciplina,
        autor_id: req.user.id, autor_nombre: req.user?.perfil?.nombre || req.user.email, autor_email: req.user.email,
        estado: 'borrador', version: (reg.version || 1) + 1, supersedes_id: reg.id
      }).select().single();
      if (error) throw error;
      await auditar(req, 'nueva_version', { expediente_id: reg.expediente_id, paciente_id: reg.paciente_id, registro_id: data.id, detalle: { version: data.version, supersedes: reg.id } });
      res.status(201).json({ registro: data });
    } catch (e) {
      console.error('ECE versión:', e);
      res.status(500).json({ error: 'Error al crear nueva versión' });
    }
  });

  // =====================================================================
  // VALORACIONES GERONTOLÓGICAS
  // =====================================================================
  const instrumentosPermitidos = (req, instrumento) => {
    const meta = INSTRUMENTOS[instrumento];
    if (!meta) return false;
    if (esAdmin(req)) return true;
    const amb = ambitosEfectivos(req);
    return meta.ambitos.some((a) => amb.has(a));
  };

  app.get('/api/ece/valoraciones', requireUser, async (req, res) => {
    try {
      const pacienteId = req.query.paciente_id;
      if (!pacienteId) return res.status(400).json({ error: 'paciente_id requerido' });
      if (!(await puedeLeerEce(req, pacienteId))) return denegar(req, res, 'consulta', { paciente_id: pacienteId });
      const { data, error } = await supabase.from('ece_valoraciones').select('*').eq('paciente_id', pacienteId).order('fecha', { ascending: false }).limit(500);
      if (error) throw error;
      res.json({ valoraciones: esCuidadorVista(req) ? [] : (data || []) });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.post('/api/ece/valoraciones', requireUser, async (req, res) => {
    try {
      const { paciente_id, instrumento, respuestas, puntaje, interpretacion, notas, fecha, nombre } = req.body || {};
      if (!paciente_id || !INSTRUMENTOS[instrumento]) return res.status(400).json({ error: 'paciente_id e instrumento válido requeridos' });
      if (!(await pacienteDe(paciente_id))) return res.status(404).json({ error: 'Paciente no encontrado' });
      if (!(await puedeLeerEce(req, paciente_id))) return denegar(req, res, 'valoracion', { paciente_id });
      if (!instrumentosPermitidos(req, instrumento)) return denegar(req, res, 'valoracion', { paciente_id }, `Su disciplina no puede aplicar "${INSTRUMENTOS[instrumento].label}"`);
      const expediente = await asegurarExpediente(paciente_id, req);
      const respLimpias = respuestas && typeof respuestas === 'object' ? respuestas : {};
      // Puntaje e interpretación automáticos para instrumentos con reactivos/medida
      const autoPuntaje = puntajeDe(instrumento, respLimpias) ?? medidaDe(instrumento, respLimpias);
      const puntajeFinal = autoPuntaje != null ? autoPuntaje : (puntaje != null ? Number(puntaje) : null);
      const interpAuto = interpretacionDe(instrumento, puntajeFinal);
      const interpFinal = interpretacion ? String(interpretacion).slice(0, 2000) : interpAuto;
      const { data, error } = await supabase.from('ece_valoraciones').insert({
        expediente_id: expediente.id, paciente_id, instrumento,
        nombre: nombre ? String(nombre).slice(0, 200) : INSTRUMENTOS[instrumento].label,
        fecha: fecha || new Date().toISOString().slice(0, 10),
        respuestas: respLimpias,
        puntaje: puntajeFinal,
        interpretacion: interpFinal,
        notas: notas ? String(notas).slice(0, 2000) : null,
        evaluador_id: req.user.id, evaluador_nombre: req.user?.perfil?.nombre || req.user.email,
        disciplina: req.user?.perfil?.especialidad || req.user?.perfil?.profesion || null,
        estado: 'borrador'
      }).select().single();
      if (error) throw error;
      await auditar(req, 'valoracion', { expediente_id: expediente.id, paciente_id, detalle: { instrumento, valoracion_id: data.id } });
      res.status(201).json({ valoracion: data });
    } catch (e) { console.error('ECE valoración crear:', e); res.status(500).json({ error: 'Error al crear valoración' }); }
  });

  app.patch('/api/ece/valoraciones/:id', requireUser, async (req, res) => {
    try {
      const { data: val } = await supabase.from('ece_valoraciones').select('*').eq('id', req.params.id).maybeSingle();
      if (!val) return res.status(404).json({ error: 'Valoración no encontrada' });
      if (val.estado !== 'borrador') return res.status(403).json({ error: 'Valoración finalizada: cree una nueva versión' });
      if (!esAdmin(req) && val.evaluador_id !== req.user.id) return denegar(req, res, 'modificacion', { paciente_id: val.paciente_id });
      const update = {};
      for (const f of ['nombre', 'fecha', 'puntaje', 'interpretacion', 'notas']) if (req.body[f] != null) update[f] = req.body[f];
      if (req.body.respuestas != null && typeof req.body.respuestas === 'object') {
        update.respuestas = req.body.respuestas;
        // Recalcular puntaje/interpretación automáticos si el instrumento lo permite
        const autoPuntaje = puntajeDe(val.instrumento, req.body.respuestas) ?? medidaDe(val.instrumento, req.body.respuestas);
        if (autoPuntaje != null) {
          update.puntaje = autoPuntaje;
          const interp = interpretacionDe(val.instrumento, autoPuntaje);
          if (interp && update.interpretacion == null) update.interpretacion = interp;
        }
      }
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nada que actualizar' });
      const { data, error } = await supabase.from('ece_valoraciones').update(update).eq('id', val.id).select().single();
      if (error) throw error;
      res.json({ valoracion: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.post('/api/ece/valoraciones/:id/finalizar', requireUser, async (req, res) => {
    try {
      const { data: val } = await supabase.from('ece_valoraciones').select('*').eq('id', req.params.id).maybeSingle();
      if (!val) return res.status(404).json({ error: 'Valoración no encontrada' });
      if (val.estado === 'finalizado') return res.status(400).json({ error: 'Ya está finalizada' });
      if (!esAdmin(req) && val.evaluador_id !== req.user.id) return denegar(req, res, 'finalizacion', { paciente_id: val.paciente_id });
      if (!(await verificarPassword(req, req.body?.password))) return res.status(403).json({ error: 'Firma rechazada: verifica tu contraseña' });
      const hash = sha256({ instrumento: val.instrumento, respuestas: val.respuestas, puntaje: val.puntaje, paciente_id: val.paciente_id });
      const { data, error } = await supabase.from('ece_valoraciones').update({
        estado: 'finalizado', hash_sha256: hash, finalizado_at: new Date().toISOString(),
        firma_tipo: 'electronica_verificada'
      }).eq('id', val.id).select().single();
      if (error) throw error;
      await auditar(req, 'finalizacion', { expediente_id: val.expediente_id, paciente_id: val.paciente_id, detalle: { instrumento: val.instrumento, hash } });
      res.json({ valoracion: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.post('/api/ece/valoraciones/:id/version', requireUser, async (req, res) => {
    try {
      const { data: val } = await supabase.from('ece_valoraciones').select('*').eq('id', req.params.id).maybeSingle();
      if (!val) return res.status(404).json({ error: 'No encontrada' });
      if (val.estado === 'borrador') return res.status(400).json({ error: 'Ya es borrador' });
      if (!esAdmin(req) && val.evaluador_id !== req.user.id) return denegar(req, res, 'nueva_version', { paciente_id: val.paciente_id });
      const { data, error } = await supabase.from('ece_valoraciones').insert({
        expediente_id: val.expediente_id, paciente_id: val.paciente_id, instrumento: val.instrumento,
        nombre: val.nombre, fecha: new Date().toISOString().slice(0, 10),
        respuestas: val.respuestas, puntaje: val.puntaje, interpretacion: val.interpretacion, notas: val.notas,
        evaluador_id: req.user.id, evaluador_nombre: req.user?.perfil?.nombre || req.user.email,
        disciplina: req.user?.perfil?.especialidad || req.user?.perfil?.profesion || null,
        estado: 'borrador', version: (val.version || 1) + 1
      }).select().single();
      if (error) throw error;
      await auditar(req, 'nueva_version', { expediente_id: val.expediente_id, paciente_id: val.paciente_id, detalle: { instrumento: val.instrumento } });
      res.status(201).json({ valoracion: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  // =====================================================================
  // PLAN INDIVIDUALIZADO DE ATENCIÓN
  // =====================================================================
  const permitePlan = (req) => esAdmin(req) || [...ambitosEfectivos(req)].some((a) => ['gerontologia', 'medico'].includes(a));

  // =====================================================================
  // Catálogo de intervenciones del plan de atención (editable por admin)
  // =====================================================================
  app.get('/api/plan-catalogo', requireUser, async (req, res) => {
    try {
      const { data, error } = await supabase.from('plan_catalogo').select('*').eq('activo', true).order('area').order('orden');
      if (error) throw error;
      res.json({ catalogo: data || [] });
    } catch { res.json({ catalogo: [] }); }
  });

  app.get('/api/plan-catalogo/admin', requireUser, async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Solo el directivo puede administrar el catálogo' });
    try {
      const { data, error } = await supabase.from('plan_catalogo').select('*').order('area').order('orden');
      if (error) throw error;
      res.json({ catalogo: data || [] });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.post('/api/plan-catalogo', requireUser, async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Solo el directivo puede administrar el catálogo' });
    try {
      const { area, nombre, orden } = req.body || {};
      if (!area || !nombre) return res.status(400).json({ error: 'area y nombre requeridos' });
      const { data, error } = await supabase.from('plan_catalogo').insert({
        area: String(area).slice(0, 120), nombre: String(nombre).slice(0, 200),
        orden: Number(orden) || 0
      }).select().single();
      if (error) throw error;
      res.status(201).json({ item: data });
    } catch (e) { res.status(500).json({ error: e.code === '23505' ? 'Ya existe esa intervención en el área' : 'Error' }); }
  });

  app.patch('/api/plan-catalogo/:id', requireUser, async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Solo el directivo puede administrar el catálogo' });
    try {
      const update = {};
      if (req.body.area != null) update.area = String(req.body.area).slice(0, 120);
      if (req.body.nombre != null) update.nombre = String(req.body.nombre).slice(0, 200);
      if (req.body.orden != null) update.orden = Number(req.body.orden) || 0;
      if (req.body.activo != null) update.activo = !!req.body.activo;
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nada que actualizar' });
      const { data, error } = await supabase.from('plan_catalogo').update(update).eq('id', req.params.id).select().single();
      if (error) throw error;
      res.json({ item: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.get('/api/ece/planes', requireUser, async (req, res) => {
    try {
      const pacienteId = req.query.paciente_id;
      if (!pacienteId) return res.status(400).json({ error: 'paciente_id requerido' });
      if (!(await puedeLeerEce(req, pacienteId))) return denegar(req, res, 'consulta', { paciente_id: pacienteId });
      const { data, error } = await supabase.from('ece_planes').select('*').eq('paciente_id', pacienteId).order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      res.json({ planes: esCuidadorVista(req) ? [] : (data || []) });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.post('/api/ece/planes', requireUser, async (req, res) => {
    try {
      const { paciente_id, titulo, objetivos, intervenciones, valoracion, evaluacion } = req.body || {};
      if (!paciente_id) return res.status(400).json({ error: 'paciente_id requerido' });
      if (!(await puedeLeerEce(req, paciente_id))) return denegar(req, res, 'plan', { paciente_id });
      if (!permitePlan(req)) return denegar(req, res, 'plan', { paciente_id }, 'Solo gerontología o medicina puede elaborar el plan de atención');
      const expediente = await asegurarExpediente(paciente_id, req);
      const { data, error } = await supabase.from('ece_planes').insert({
        expediente_id: expediente.id, paciente_id,
        titulo: titulo ? String(titulo).slice(0, 200) : 'Plan individualizado de atención',
        objetivos: Array.isArray(objetivos) ? objetivos.slice(0, 50) : [],
        intervenciones: Array.isArray(intervenciones) ? intervenciones.slice(0, 100) : [],
        valoracion: valoracion && typeof valoracion === 'object' ? valoracion : {},
        evaluacion: evaluacion && typeof evaluacion === 'object' ? evaluacion : {},
        autor_id: req.user.id, autor_nombre: req.user?.perfil?.nombre || req.user.email
      }).select().single();
      if (error) throw error;
      await auditar(req, 'plan', { expediente_id: expediente.id, paciente_id, detalle: { plan_id: data.id } });
      res.status(201).json({ plan: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  app.patch('/api/ece/planes/:id', requireUser, async (req, res) => {
    try {
      const { data: plan } = await supabase.from('ece_planes').select('*').eq('id', req.params.id).maybeSingle();
      if (!plan) return res.status(404).json({ error: 'Plan no encontrado' });
      if (!permitePlan(req)) return denegar(req, res, 'plan', { paciente_id: plan.paciente_id });
      const update = {};
      if (req.body.titulo != null) update.titulo = String(req.body.titulo).slice(0, 200);
      if (req.body.estado != null && ['vigente', 'suspendido', 'cerrado'].includes(req.body.estado)) update.estado = req.body.estado;
      if (req.body.objetivos != null) update.objetivos = Array.isArray(req.body.objetivos) ? req.body.objetivos.slice(0, 50) : [];
      if (req.body.intervenciones != null) update.intervenciones = Array.isArray(req.body.intervenciones) ? req.body.intervenciones.slice(0, 100) : [];
      if (req.body.valoracion != null && typeof req.body.valoracion === 'object') update.valoracion = req.body.valoracion;
      if (req.body.evaluacion != null && typeof req.body.evaluacion === 'object') update.evaluacion = req.body.evaluacion;
      if (!Object.keys(update).length) return res.status(400).json({ error: 'Nada que actualizar' });
      // Trazabilidad: la versión anterior queda en historial
      const historial = [...(plan.historial || []), { version: plan.version, objetivos: plan.objetivos, intervenciones: plan.intervenciones, valoracion: plan.valoracion, evaluacion: plan.evaluacion, estado: plan.estado, updated_at: plan.updated_at }].slice(-20);
      update.historial = historial;
      update.version = (plan.version || 1) + 1;
      const { data, error } = await supabase.from('ece_planes').update(update).eq('id', plan.id).select().single();
      if (error) throw error;

      // Sincronización Plan → Agenda: intervenciones suspendidas o eliminadas
      // cancelan sus visitas futuras (el historial de las realizadas se conserva)
      if (Array.isArray(update.intervenciones)) {
        const candidatos = new Set();
        const nuevas = new Map();
        for (const inv of update.intervenciones) {
          const ks = [inv?.key, inv?.catalogo_id].filter(Boolean).map(String);
          for (const k of ks) nuevas.set(k, inv);
          if (['suspendida', 'finalizada'].includes(inv?.estado)) for (const k of ks) candidatos.add(k);
        }
        for (const inv of plan.intervenciones || []) {
          const ks = [inv?.key, inv?.catalogo_id].filter(Boolean).map(String);
          if (ks.some((k) => nuevas.has(k))) continue; // sigue en el plan
          if (!inv?.programacion && inv?.estado !== 'programada') continue;
          for (const k of ks) candidatos.add(k); // fue retirada del plan
        }
        if (candidatos.size) {
          const hoy = new Date().toISOString().slice(0, 10);
          const { data: futuras } = await supabase.from('visitas')
            .select('id')
            .eq('plan_id', plan.id)
            .in('intervencion_key', [...candidatos])
            .in('estado', ['pendiente', 'programada', 'confirmada', 'reprogramada', 'en_camino', 'en_atencion'])
            .gte('fecha', hoy);
          const ids = (futuras || []).map((v) => v.id);
          if (ids.length) {
            await supabase.from('visitas').update({ estado: 'cancelada', updated_at: new Date().toISOString() }).in('id', ids);
            await supabase.from('visita_eventos').insert(ids.map((id) => ({
              visita_id: id, evento: 'cancelada',
              detalle: { por: req.user.email, motivo: 'intervención suspendida o retirada del plan de atención' }
            })));
          }
        }
      }

      await auditar(req, 'plan', { expediente_id: plan.expediente_id, paciente_id: plan.paciente_id, detalle: { plan_id: plan.id, version: data.version } });
      res.json({ plan: data });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  // =====================================================================
  // DOCUMENTOS GENERADOS (PDF / exportaciones)
  // =====================================================================
  app.get('/api/ece/documentos', requireUser, async (req, res) => {
    try {
      const pacienteId = req.query.paciente_id;
      if (!pacienteId) return res.status(400).json({ error: 'paciente_id requerido' });
      if (!(await puedeLeerEce(req, pacienteId))) return denegar(req, res, 'consulta', { paciente_id: pacienteId });
      const { data, error } = await supabase.from('ece_documentos').select('*').eq('paciente_id', pacienteId).order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      res.json({ documentos: data || [] });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  async function construirContenidoDocumento(pacienteId, tipo, opciones = {}) {
    const paciente = await pacienteDe(pacienteId);
    const expediente = await asegurarExpediente(pacienteId, { user: { id: opciones.generadoPor } });
    const base = { paciente, expediente };
    switch (tipo) {
      case 'historia_clinica': {
        const tiposHistoria = ['antecedente_heredofamiliar', 'antecedente_patologico', 'antecedente_no_patologico', 'interrogatorio', 'exploracion', 'signos_vitales', 'diagnostico', 'tratamiento'];
        const { data } = await supabase.from('ece_registros').select('*').eq('paciente_id', pacienteId).in('tipo', tiposHistoria).neq('estado', 'anulado').order('created_at');
        return { ...base, registros: data || [], tipo: 'historia_clinica' };
      }
      case 'expediente_completo': {
        const [regs, vals, planes, docs] = await Promise.all([
          supabase.from('ece_registros').select('*').eq('paciente_id', pacienteId).neq('estado', 'anulado').order('created_at'),
          supabase.from('ece_valoraciones').select('*').eq('paciente_id', pacienteId).order('fecha'),
          supabase.from('ece_planes').select('*').eq('paciente_id', pacienteId),
          supabase.from('ece_documentos').select('tipo, titulo, hash_sha256, generado_at').eq('paciente_id', pacienteId)
        ]);
        const idsReg = (regs.data || []).map((r) => r.id);
        const { data: adendas } = idsReg.length ? await supabase.from('ece_adendas').select('*').in('registro_id', idsReg) : { data: [] };
        return { ...base, registros: regs.data || [], valoraciones: vals.data || [], planes: planes.data || [], documentos_previos: docs.data || [], adendas: adendas || [], tipo };
      }
      case 'nota_evolucion': {
        if (!opciones.registro_id) throw new Error('registro_id requerido');
        const reg = await obtenerRegistro(opciones.registro_id);
        if (!reg || reg.paciente_id !== pacienteId) throw new Error('Registro no encontrado');
        return { ...base, registro: reg, tipo };
      }
      case 'valoracion_gero': {
        if (!opciones.valoracion_id) throw new Error('valoracion_id requerido');
        const { data: val } = await supabase.from('ece_valoraciones').select('*').eq('id', opciones.valoracion_id).maybeSingle();
        if (!val || val.paciente_id !== pacienteId) throw new Error('Valoración no encontrada');
        return { ...base, valoracion: val, tipo };
      }
      case 'plan_atencion': {
        if (!opciones.plan_id) throw new Error('plan_id requerido');
        const { data: plan } = await supabase.from('ece_planes').select('*').eq('id', opciones.plan_id).maybeSingle();
        if (!plan || plan.paciente_id !== pacienteId) throw new Error('Plan no encontrado');
        return { ...base, plan, tipo };
      }
      case 'resumen_clinico': {
        const [regs, vals] = await Promise.all([
          supabase.from('ece_registros').select('tipo, contenido, resumen, autor_nombre, created_at').eq('paciente_id', pacienteId).in('tipo', ['diagnostico', 'signos_vitales', 'tratamiento', 'seguimiento']).neq('estado', 'anulado').order('created_at', { ascending: false }).limit(50),
          supabase.from('ece_valoraciones').select('instrumento, puntaje, interpretacion, fecha').eq('paciente_id', pacienteId).eq('estado', 'finalizado').order('fecha', { ascending: false }).limit(20)
        ]);
        return { ...base, ultimos: regs.data || [], valoraciones: vals.data || [], tipo };
      }
      case 'reporte_seguimiento': {
        const { data: regs } = await supabase.from('ece_registros').select('*').eq('paciente_id', pacienteId).in('tipo', ['seguimiento', 'nota_evolucion', 'tratamiento']).neq('estado', 'anulado').order('created_at', { ascending: false }).limit(100);
        return { ...base, registros: regs.data || [], tipo };
      }
      default:
        throw new Error('Tipo de documento no válido');
    }
  }

  app.post('/api/ece/documentos', requireUser, async (req, res) => {
    try {
      const { paciente_id, tipo, registro_id, valoracion_id, plan_id } = req.body || {};
      if (!paciente_id || !TIPOS_DOCUMENTO.includes(tipo)) return res.status(400).json({ error: 'paciente_id y tipo válido requeridos' });
      if (!(await puedeLeerEce(req, paciente_id))) return denegar(req, res, 'documento', { paciente_id });
      const contenido = await construirContenidoDocumento(paciente_id, tipo, { registro_id, valoracion_id, plan_id, generadoPor: req.user.id });
      const hash = sha256(contenido);
      const titulo = `${tipo.replace(/_/g, ' ')} — ${contenido.paciente?.nombre || ''} ${contenido.paciente?.apellido || ''}`.trim();
      const { data, error } = await supabase.from('ece_documentos').insert({
        expediente_id: contenido.expediente.id, paciente_id, tipo, titulo,
        contenido, hash_sha256: hash,
        generado_por: req.user.id, generado_por_nombre: req.user?.perfil?.nombre || req.user.email
      }).select().single();
      if (error) throw error;
      await auditar(req, 'documento', { expediente_id: contenido.expediente.id, paciente_id, documento_id: data.id, detalle: { tipo, hash } });
      res.status(201).json({ documento: data });
    } catch (e) {
      console.error('ECE documento:', e);
      res.status(e.message?.includes('requerido') || e.message?.includes('válido') || e.message?.includes('no encontrado') ? 400 : 500).json({ error: e.message || 'Error al generar documento' });
    }
  });

  // PDF del documento (pdfkit; requiere `npm i pdfkit -w apps/api`)
  app.get('/api/ece/documentos/:id/pdf', requireUser, async (req, res) => {
    try {
      const { data: doc } = await supabase.from('ece_documentos').select('*').eq('id', req.params.id).maybeSingle();
      if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });
      if (!(await puedeLeerEce(req, doc.paciente_id))) return denegar(req, res, 'exportacion', { paciente_id: doc.paciente_id, documento_id: doc.id });
      await auditar(req, 'exportacion', { expediente_id: doc.expediente_id, paciente_id: doc.paciente_id, documento_id: doc.id, detalle: { formato: 'pdf' } });
      const { default: PDFDocument } = await import('pdfkit');
      const pac = doc.contenido?.paciente || {};
      const exp = doc.contenido?.expediente || {};
      const pdf = new PDFDocument({ margin: 50, size: 'LETTER' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${doc.tipo}-${(pac.nombre || 'paciente').toString().replace(/\s+/g, '_')}.pdf"`);
      pdf.pipe(res);
      const cfg = await configInstitucion();
      pdf.fontSize(14).font('Helvetica-Bold').text(nombreAgencia(cfg), { align: 'center' });
      const inst = datosInstitucionPdf(cfg);
      if (inst) pdf.fontSize(8).font('Helvetica').text(inst, { align: 'center' });
      pdf.fontSize(10).font('Helvetica').text('Expediente Clínico Electrónico — NOM-024-SSA3-2012', { align: 'center' });
      pdf.moveDown();
      pdf.fontSize(12).font('Helvetica-Bold').text(doc.titulo, { align: 'center' });
      pdf.moveDown();
      pdf.fontSize(9).font('Helvetica');
      pdf.text(`Folio expediente: ${exp.folio || '—'}`);
      pdf.text(`Paciente: ${pac.nombre || ''} ${pac.apellido || ''}    CURP: ${pac.curp || '—'}`);
      pdf.text(`Fecha de nacimiento: ${pac.fecha_nacimiento || '—'}    Sexo: ${pac.sexo || '—'}`);
      pdf.text(`Generado: ${new Date(doc.generado_at).toLocaleString('es-MX')} por ${doc.generado_por_nombre || '—'}`);
      pdf.text(`Hash de integridad SHA-256: ${doc.hash_sha256}`);
      pdf.moveDown();
      pdf.fontSize(10).font('Helvetica-Bold').text('Contenido clínico', { underline: true });
      pdf.font('Helvetica').fontSize(9);
      const render = (obj, indent = '') => {
        if (obj == null) return;
        if (typeof obj === 'object' && !Array.isArray(obj)) {
          for (const [k, v] of Object.entries(obj)) {
            if (k === 'paciente' || k === 'expediente' || k === 'hash_sha256') continue;
            if (v && typeof v === 'object') { pdf.text(`${indent}${k}:`); render(v, indent + '  '); }
            else if (v !== '' && v != null) pdf.text(`${indent}${k}: ${v}`);
          }
        } else if (Array.isArray(obj)) {
          obj.forEach((item, i) => { pdf.text(`${indent}[${i + 1}]`); render(item, indent + '  '); });
        }
      };
      render(doc.contenido);
      pdf.moveDown();
      pdf.fontSize(8).text('Documento generado electrónicamente por el sistema ECE. La validez del contenido puede verificarse con el hash SHA-256. Este documento no constituye por sí mismo una firma electrónica avanzada certificada.', { align: 'justify' });
      pdf.end();
    } catch (e) {
      console.error('ECE pdf:', e);
      if (!res.headersSent) res.status(500).json({ error: 'Error al generar PDF (¿falta pdfkit?)' });
    }
  });

  // =====================================================================
  // EXPORTACIÓN ESTRUCTURADA (interoperabilidad) + FHIR R4 (básico)
  // =====================================================================
  app.get('/api/ece/pacientes/:id/exportar', requireUser, async (req, res) => {
    try {
      if (!(await puedeLeerEce(req, req.params.id))) return denegar(req, res, 'exportacion', { paciente_id: req.params.id });
      const paciente = await pacienteDe(req.params.id);
      if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
      const expediente = await asegurarExpediente(req.params.id, req);
      const [regs, vals, planes, docs] = await Promise.all([
        supabase.from('ece_registros').select('*').eq('paciente_id', req.params.id).order('created_at'),
        supabase.from('ece_valoraciones').select('*').eq('paciente_id', req.params.id).order('created_at'),
        supabase.from('ece_planes').select('*').eq('paciente_id', req.params.id).order('created_at'),
        supabase.from('ece_documentos').select('*').eq('paciente_id', req.params.id).order('created_at')
      ]);
      const idsReg = (regs.data || []).map((r) => r.id);
      const { data: adendas } = idsReg.length ? await supabase.from('ece_adendas').select('*').in('registro_id', idsReg) : { data: [] };
      const exportacion = {
        formato: 'ece-json-v1', norma: 'NOM-024-SSA3-2012', generado_at: new Date().toISOString(),
        expediente, paciente,
        registros: regs.data || [], adendas: adendas || [],
        valoraciones: vals.data || [], planes: planes.data || [], documentos: docs.data || []
      };
      exportacion.hash_integridad = sha256(exportacion);
      await auditar(req, 'exportacion', { expediente_id: expediente.id, paciente_id: req.params.id, detalle: { formato: 'json' } });
      res.setHeader('Content-Disposition', `attachment; filename="ece-${expediente.folio}.json"`);
      res.json(exportacion);
    } catch (e) { console.error('ECE exportar:', e); res.status(500).json({ error: 'Error al exportar' }); }
  });

  // FHIR R4 Collection Bundle (estructura preparada para intercambio; no certificado)
  app.get('/api/ece/pacientes/:id/fhir', requireUser, async (req, res) => {
    try {
      if (!(await puedeLeerEce(req, req.params.id))) return denegar(req, res, 'exportacion', { paciente_id: req.params.id });
      const paciente = await pacienteDe(req.params.id);
      if (!paciente) return res.status(404).json({ error: 'Paciente no encontrado' });
      const expediente = await asegurarExpediente(req.params.id, req);
      const [regs, vals, docs] = await Promise.all([
        supabase.from('ece_registros').select('*').eq('paciente_id', req.params.id).neq('estado', 'anulado'),
        supabase.from('ece_valoraciones').select('*').eq('paciente_id', req.params.id).eq('estado', 'finalizado'),
        supabase.from('ece_documentos').select('*').eq('paciente_id', req.params.id)
      ]);
      const entry = (resource) => ({ resource });
      const bundle = {
        resourceType: 'Bundle', type: 'collection',
        meta: { lastUpdated: new Date().toISOString(), source: `${nombreAgencia(await configInstitucion())} — ECE NOM-024` },
        entry: [entry({
          resourceType: 'Patient',
          identifier: [{ system: 'urn:agi:expediente', value: expediente.folio }],
          name: [{ text: `${paciente.nombre || ''} ${paciente.apellido || ''}`.trim() }],
          gender: paciente.sexo === 'M' ? 'male' : paciente.sexo === 'F' ? 'female' : 'unknown',
          birthDate: paciente.fecha_nacimiento || undefined,
          telecom: paciente.telefono ? [{ system: 'phone', value: paciente.telefono }] : undefined,
          address: paciente.direccion ? [{ text: paciente.direccion }] : undefined
        })]
      };
      for (const r of regs.data || []) {
        if (r.tipo === 'diagnostico' && r.contenido?.diagnostico) {
          bundle.entry.push(entry({
            resourceType: 'Condition',
            subject: { reference: `Patient/${paciente.id}` },
            code: { text: r.contenido.diagnostico, coding: r.contenido.codigo_cie10 ? [{ system: 'http://hl7.org/fhir/sid/icd-10', code: r.contenido.codigo_cie10 }] : undefined },
            recordedDate: r.created_at
          }));
        } else if (r.tipo === 'signos_vitales' || r.tipo === 'nota_evolucion') {
          const obs = { resourceType: 'Observation', status: r.estado === 'finalizado' ? 'final' : 'preliminary', subject: { reference: `Patient/${paciente.id}` }, effectiveDateTime: r.created_at, component: [] };
          if (r.tipo === 'signos_vitales') {
            obs.code = { text: 'Signos vitales' };
            for (const [k, v] of Object.entries(r.contenido || {})) {
              if (k === 'nota' || v == null) continue;
              obs.component.push({ code: { text: k }, valueString: String(v) });
            }
          } else {
            obs.code = { text: r.seccion || 'Nota de evolución' };
            obs.valueString = r.resumen || JSON.stringify(r.contenido).slice(0, 2000);
          }
          bundle.entry.push(entry(obs));
        }
      }
      for (const v of vals.data || []) {
        bundle.entry.push(entry({
          resourceType: 'Observation', status: 'final',
          code: { text: v.nombre || v.instrumento },
          subject: { reference: `Patient/${paciente.id}` },
          effectiveDateTime: v.fecha,
          valueQuantity: v.puntaje != null ? { value: Number(v.puntaje) } : undefined,
          note: v.interpretacion ? [{ text: v.interpretacion }] : undefined
        }));
      }
      for (const d of docs.data || []) {
        bundle.entry.push(entry({
          resourceType: 'DocumentReference', status: 'current',
          subject: { reference: `Patient/${paciente.id}` },
          description: d.titulo, date: d.generado_at,
          content: [{ attachment: { contentType: 'application/pdf', url: `/api/ece/documentos/${d.id}/pdf`, hash: d.hash_sha256 } }]
        }));
      }
      await auditar(req, 'exportacion', { expediente_id: expediente.id, paciente_id: req.params.id, detalle: { formato: 'fhir' } });
      res.json(bundle);
    } catch (e) { console.error('ECE fhir:', e); res.status(500).json({ error: 'Error al exportar FHIR' }); }
  });

  // =====================================================================
  // ARCHIVOS ADJUNTOS (documentos complementarios) — Supabase Storage 'pacientes'
  // =====================================================================
  let bucketEceOk = null;
  async function asegurarBucketEce() {
    if (bucketEceOk !== null) return bucketEceOk;
    const { error } = await supabase.storage.createBucket('pacientes', { public: false });
    bucketEceOk = !error || /already exists|duplicate/i.test(error.message || '');
    return bucketEceOk;
  }
  function dataUrlABuffer(dataUrl) {
    const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/s);
    if (!m) return null;
    const buffer = Buffer.from(m[2], 'base64');
    return buffer.length ? { mime: m[1], buffer } : null;
  }

  app.post('/api/ece/archivos', requireUser, async (req, res) => {
    try {
      const { paciente_id, data, nombre_archivo } = req.body || {};
      if (!paciente_id || !data) return res.status(400).json({ error: 'paciente_id y data (dataURL) requeridos' });
      if (!(await puedeLeerEce(req, paciente_id))) return denegar(req, res, 'documento', { paciente_id });
      const parsed = dataUrlABuffer(data);
      if (!parsed || parsed.buffer.length > 10 * 1024 * 1024) return res.status(400).json({ error: 'Archivo inválido o mayor a 10 MB' });
      if (!(await asegurarBucketEce())) return res.status(500).json({ error: 'No se pudo acceder al almacenamiento' });
      const ext = parsed.mime.includes('pdf') ? 'pdf' : parsed.mime.includes('png') ? 'png'
        : parsed.mime.includes('word') || parsed.mime.includes('document') ? 'doc'
        : parsed.mime.includes('sheet') || parsed.mime.includes('excel') ? 'xls'
        : parsed.mime.includes('text') ? 'txt' : 'jpg';
      const path = `ece/${paciente_id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from('pacientes').upload(path, parsed.buffer, { contentType: parsed.mime });
      if (up.error) throw up.error;
      const nombre = String(nombre_archivo || `archivo.${ext}`).slice(0, 200);
      await auditar(req, 'documento', { paciente_id, detalle: { archivo: path, nombre } });
      res.status(201).json({ path, nombre_archivo: nombre });
    } catch (e) {
      console.error('ECE upload:', e);
      res.status(500).json({ error: 'Error al subir archivo' });
    }
  });

  app.get('/api/ece/archivos/url', requireUser, async (req, res) => {
    try {
      const path = String(req.query.path || '');
      if (!path.startsWith('ece/')) return res.status(400).json({ error: 'Ruta no válida' });
      const pacienteId = path.split('/')[1];
      if (!(await puedeLeerEce(req, pacienteId))) return denegar(req, res, 'consulta', { paciente_id: pacienteId });
      const { data, error } = await supabase.storage.from('pacientes').createSignedUrl(path, 3600);
      if (error) throw error;
      res.json({ url: data.signedUrl });
    } catch (e) {
      console.error('ECE archivo url:', e);
      res.status(500).json({ error: 'No se pudo generar el enlace' });
    }
  });

  // =====================================================================
  // AUDITORÍA (bitácora) — solo directivo
  // =====================================================================
  app.get('/api/ece/auditoria', requireUser, async (req, res) => {
    if (!esAdmin(req)) return res.status(403).json({ error: 'Solo el directivo puede consultar la bitácora' });
    try {
      let q = supabase.from('ece_auditoria').select('*').order('created_at', { ascending: false }).limit(500);
      if (req.query.paciente_id) q = q.eq('paciente_id', req.query.paciente_id);
      if (req.query.usuario_id) q = q.eq('usuario_id', req.query.usuario_id);
      const { data, error } = await q;
      if (error) throw error;
      res.json({ auditoria: data || [] });
    } catch (e) { res.status(500).json({ error: 'Error' }); }
  });

  // =====================================================================
  // MATRIZ DE CUMPLIMIENTO NOM-024 — solo directivo
  // =====================================================================
  app.get('/api/ece/matriz', requireUser, async (req, res) => {
    if (!esAdmin(req)) return res.status(403).json({ error: 'Solo el directivo' });
    const { data, error } = await supabase.from('ece_matriz_cumplimiento').select('*').order('created_at');
    if (error) return res.status(500).json({ error: 'La tabla de matriz no existe: ejecuta supabase/schema-ece.sql' });
    res.json({ matriz: data || [] });
  });

  app.post('/api/ece/matriz', requireUser, async (req, res) => {
    if (!esAdmin(req)) return res.status(403).json({ error: 'Solo el directivo' });
    const { requisito, numeral, funcionalidad, evidencia_tecnica, estado, observaciones, responsable, fecha_revision } = req.body || {};
    if (!requisito) return res.status(400).json({ error: 'requisito requerido' });
    const { data, error } = await supabase.from('ece_matriz_cumplimiento').insert({
      requisito: String(requisito).slice(0, 500), numeral, funcionalidad, evidencia_tecnica,
      estado: ['cumple', 'cumple_parcial', 'no_cumple', 'pendiente', 'no_aplica'].includes(estado) ? estado : 'pendiente',
      observaciones, responsable, fecha_revision: fecha_revision || null
    }).select().single();
    if (error) return res.status(500).json({ error: 'Error al guardar' });
    res.status(201).json({ item: data });
  });

  app.patch('/api/ece/matriz/:id', requireUser, async (req, res) => {
    if (!esAdmin(req)) return res.status(403).json({ error: 'Solo el directivo' });
    const update = {};
    for (const f of ['requisito', 'numeral', 'funcionalidad', 'evidencia_tecnica', 'observaciones', 'responsable', 'fecha_revision'])
      if (req.body[f] !== undefined) update[f] = req.body[f];
    if (req.body.estado !== undefined && ['cumple', 'cumple_parcial', 'no_cumple', 'pendiente', 'no_aplica'].includes(req.body.estado)) update.estado = req.body.estado;
    const { data, error } = await supabase.from('ece_matriz_cumplimiento').update(update).eq('id', req.params.id).select().single();
    if (error) return res.status(500).json({ error: 'Error' });
    res.json({ item: data });
  });
}
