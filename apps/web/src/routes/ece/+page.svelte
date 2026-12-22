<script>
 import { onMount } from 'svelte';
 import { api, getToken, setToken } from '$lib/api';

 // ===== Estado =====
 let perfil = $state(null);
 let loading = $state(true);
 let pacientes = $state([]);
 let catalogos = $state(null);
 let cfgInstitucion = $state(null);
 let exp = $state(null);
 let error = $state('');
 let msg = $state('');
 let vista = $state('panel');           // panel | expediente | auditoria | matriz
 let seccion = $state('identificacion');
 let pacienteSel = $state('');
 let panel = $state(null);
 let auditoriaGlobal = $state([]);
 let matriz = $state([]);
 let matForm = $state({ requisito: '', numeral: '', funcionalidad: '', evidencia_tecnica: '', estado: 'pendiente', observaciones: '', responsable: '' });

 // Formularios
 let formTipo = $state('');             // tipo de registro en edición/creación
 let formRegistro = $state(null);       // registro que se edita (null = nuevo)
 let formData = $state({});
 let formResumen = $state('');
 let formSaving = $state(false);
 let valForm = $state(null);            // { instrumento, respuestas:{}, puntaje, interpretacion, notas, fecha, nombre, editId }
 let planForm = $state(null);           // { editId, titulo, objetivosTxt, intervTxt, estado }
 let docMsg = $state('');
 let adendaDe = $state('');             // registro_id con formulario de adenda abierto
 let adendaData = $state({ tipo: 'aclaracion', texto: '', motivo: '' });
 let idenForm = $state(null);           // edición de identificación (admin)
 let subiendoArchivo = $state(false);
 let passPrompt = $state(null);         // { tipo:'registro'|'valoracion', id }
 let passValor = $state('');

 // ===== Constantes =====
 const SECCIONES = [
  { id: 'identificacion', n: 1, label: 'Identificación del paciente', tipos: ['identificacion'] },
  { id: 'historia', n: 2, label: 'Historia clínica' },
  { id: 'ant_heredofamiliar', n: 3, label: 'Antecedentes heredofamiliares', tipos: ['antecedente_heredofamiliar'] },
  { id: 'ant_patologico', n: 4, label: 'Antecedentes patológicos', tipos: ['antecedente_patologico', 'antecedente_alergias'] },
  { id: 'ant_no_patologico', n: 5, label: 'Antecedentes no patológicos', tipos: ['antecedente_no_patologico'] },
  { id: 'interrogatorio', n: 6, label: 'Interrogatorio y padecimiento actual', tipos: ['interrogatorio', 'interrogatorio_aparato'] },
  { id: 'exploracion', n: 7, label: 'Exploración física', tipos: ['exploracion'] },
  { id: 'signos', n: 8, label: 'Signos vitales', tipos: ['signos_vitales'] },
  { id: 'diagnosticos', n: 9, label: 'Diagnósticos y problemas', tipos: ['diagnostico'] },
  { id: 'tratamientos', n: 10, label: 'Tratamientos e indicaciones', tipos: ['tratamiento'] },
  { id: 'notas', n: 11, label: 'Notas de evolución', tipos: ['nota_evolucion'] },
  { id: 'interconsultas', n: 12, label: 'Interconsultas', tipos: ['interconsulta'] },
  { id: 'estudios', n: 13, label: 'Estudios lab. y gabinete', tipos: ['estudio'] },
  { id: 'referencias', n: 14, label: 'Referencias y contrarreferencias', tipos: ['referencia'] },
  { id: 'consentimientos', n: 15, label: 'Consentimientos informados', tipos: ['consentimiento'] },
  { id: 'documentos_comp', n: 16, label: 'Documentos complementarios', tipos: ['documento'] },
  { id: 'seguimiento', n: 17, label: 'Seguimiento clínico', tipos: ['seguimiento', 'observacion'] },
  { id: 'gerontologia', n: 'G', label: 'Valoración gerontológica' },
  { id: 'documentos', n: 'D', label: 'Documentos y exportación' },
  { id: 'auditoria', n: 'A', label: 'Auditoría del expediente', admin: true },
  { id: 'cumplimiento', n: 'N', label: 'Cumplimiento NOM-024', admin: true }
 ];
 const DOC_TIPOS = [
  ['historia_clinica', 'Historia clínica'], ['expediente_completo', 'Expediente completo'],
  ['resumen_clinico', 'Resumen clínico'], ['reporte_seguimiento', 'Reporte de seguimiento']
 ];

 const esAdmin = $derived(perfil?.rol === 'admin');
 const esCuidador = $derived(perfil?.rol === 'cuidador' && !esAdmin);

 // Ámbitos disciplinarios del usuario (réplica de la lógica del API para mostrar/ocultar acciones)
 function ambitosDe(p) {
  const t = `${p?.profesion || ''} ${p?.especialidad || ''}`.toLowerCase();
  const s = new Set();
  if (/m[eé]dic|doctor|\bdr\b|\bdra\b/.test(t)) s.add('medico');
  if (/enfer/.test(t)) s.add('enfermeria');
  if (/psicolog/.test(t)) s.add('psicologia');
  if (/gerontolog/.test(t)) s.add('gerontologia');
  if (/nutri/.test(t)) s.add('nutricion');
  if (/social/.test(t)) s.add('trabajo_social');
  if (/f[ií]sic|terapeuta|rehabilit/.test(t)) s.add('reha');
  if (/cuidador|asist/.test(t)) s.add('cuidador');
  if (p?.rol === 'cuidador') s.add('cuidador');
  if (p?.rol === 'staff' && s.size === 0) s.add('medico');
  return s;
 }
 const misAmbitos = $derived(esAdmin ? new Set(['medico','enfermeria','psicologia','gerontologia','nutricion','trabajo_social','reha','cuidador']) : ambitosDe(perfil));
 const permiteTipo = (tipo) => catalogos?.tipos?.[tipo]?.ambitos?.some((a) => misAmbitos.has(a));
 const permiteInstrumento = (inst) => catalogos?.instrumentos?.[inst]?.ambitos?.some((a) => misAmbitos.has(a));
 const permitePlan = $derived(esAdmin || [...misAmbitos].some((a) => ['gerontologia', 'medico'].includes(a)));

 // ===== Derivados =====
 const regsDeSeccion = $derived.by(() => {
  const m = {};
  for (const s of SECCIONES) m[s.id] = (exp?.registros || []).filter((r) => (s.tipos || []).includes(r.tipo) && r.estado !== 'anulado');
  return m;
 });
 const adendasPorReg = $derived.by(() => {
  const m = {};
  for (const a of exp?.adendas || []) m[a.registro_id] = [...(m[a.registro_id] || []), a];
  return m;
 });
 const seccionesVisibles = $derived(SECCIONES.filter((s) => !s.admin || esAdmin));
 const secActual = $derived(seccionesVisibles.find((s) => s.id === seccion) || seccionesVisibles[0]);
 const regsSec = $derived(regsDeSeccion[secActual?.id] || []);

 function fmtFecha(f) { return f ? new Date(String(f).length === 10 ? f + 'T12:00:00' : f).toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—'; }
 function fmtFechaHora(f) { return f ? new Date(f).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
 function resumenReg(r) {
  const c = r.contenido || {};
  const partes = [];
  for (const [k, v] of Object.entries(c)) {
   if (v == null || v === '') continue;
   const etiqueta = catalogos?.tipos?.[r.tipo]?.campos?.find((x) => x.k === k)?.l || k;
   partes.push(`${etiqueta}: ${textoValor(r.tipo, k, v)}`);
   if (partes.length >= 4) break;
  }
  return partes.join(' · ') || r.resumen || '';
 }

 function toggleMulti(k, v) {
  const a = new Set(formData[k] || []);
  a.has(v) ? a.delete(v) : a.add(v);
  formData[k] = [...a];
 }
 // IMC automático en signos vitales
 $effect(() => {
  if (formTipo !== 'signos_vitales') return;
  const p = Number(formData.peso), t = Number(formData.talla);
  formData.imc = p > 0 && t > 0 ? (p / ((t / 100) ** 2)).toFixed(1) : '';
 });
 // Puntaje e interpretación en vivo para instrumentos con reactivos/medida
 function puntajeActual() {
  const meta = catalogos?.instrumentos?.[valForm?.instrumento];
  if (!meta || !valForm) return null;
  if (meta.reactivos) {
   let t = 0, n = 0;
   for (const p of meta.preguntas) {
    const v = valForm.respuestas[p.k];
    if (v == null || v === '') continue;
    const o = p.opciones.find((x) => String(x.v) === String(v));
    if (o) { t += Number(o.puntos) || 0; n++; }
   }
   return n ? t : null;
  }
  if (meta.medida) { const x = Number(valForm.respuestas[meta.medida.k]); return isNaN(x) ? null : x; }
  return valForm.puntaje === '' || valForm.puntaje == null ? null : Number(valForm.puntaje);
 }
 function interpActual() {
  const meta = catalogos?.instrumentos?.[valForm?.instrumento];
  const p = puntajeActual();
  if (!meta?.rangos || p == null) return '';
  return meta.rangos.find((x) => p >= x.min && p <= x.max)?.texto || '';
 }
 const puntajeVal = $derived(puntajeActual());
 const interpVal = $derived(interpActual());

 // Opciones de un campo: catálogo de ece_catalogos o lista fija
 function opcionesDe(c) {
  if (c.catalogo) return (catalogos?.catalogos || []).filter((x) => x.clave === c.catalogo).map((x) => ({ v: x.descripcion, l: x.descripcion }));
  return (c.opciones || []).map((o) => ({ v: o, l: c.opcionesLabels?.[o] || o }));
 }
 function visibleCampo(c) {
  return !c.visibleSi || String(formData[c.visibleSi.k] ?? '') === String(c.visibleSi.valor);
 }
 // Texto legible de un valor guardado (etiquetas, "Otro", multiselección)
 function textoValor(tipo, k, v) {
  if (Array.isArray(v)) return v.join(', ');
  if (k.endsWith('_otro')) return `Especificación: ${v}`;
  if (v === '__otro') return 'Otro (ver especificación)';
  const c = catalogos?.tipos?.[tipo]?.campos?.find((x) => x.k === k);
  if (c?.opcionesLabels?.[v]) return c.opcionesLabels[v];
  return String(v);
 }
 const tiposDeSeccion = $derived((secActual?.tipos || []).filter((t) => permiteTipo(t)));

 // ===== Carga =====
 async function cargarPacientes() {
  try {
   if (esAdmin) { const r = await api.pacientes(); pacientes = r.pacientes || []; }
   else { const r = await api.misPacientes(); pacientes = r.pacientes || []; }
  } catch { pacientes = []; }
 }
 async function cargarCatalogos() {
  try { catalogos = await api.eceCatalogos(); } catch { catalogos = null; }
 }
 async function cargarPanel() {
  try { panel = await api.ecePanel(); } catch { panel = null; }
 }
 async function cargarExpediente(id) {
  exp = null; error = '';
  try { exp = await api.eceExpediente(id); } catch (e) { error = e.message; }
 }
 async function cargarAuditoriaGlobal() {
  try { const r = await api.eceAuditoria('?limit=300'); auditoriaGlobal = r.auditoria || []; } catch { auditoriaGlobal = []; }
 }
 async function cargarMatriz() {
  try { const r = await api.eceMatriz(); matriz = r.matriz || []; } catch { matriz = []; }
 }

 function seleccionarPaciente(id) {
  pacienteSel = id;
  const url = new URL(window.location.href);
  url.searchParams.set('id', id);
  history.replaceState(null, '', url);
  if (id) { vista = 'expediente'; cargarExpediente(id); }
  else { vista = 'panel'; exp = null; }
 }
 function irVista(v) {
  vista = v;
  const url = new URL(window.location.href);
  url.searchParams.set('vista', v);
  history.replaceState(null, '', url);
  if (v === 'auditoria') cargarAuditoriaGlobal();
  if (v === 'matriz') cargarMatriz();
  if (v === 'panel') cargarPanel();
 }

 // ===== Registros =====
 function abrirForm(tipo, reg = null) {
  formTipo = tipo; formRegistro = reg; formData = {}; formResumen = reg?.resumen || '';
  if (reg) for (const [k, v] of Object.entries(reg.contenido || {})) formData[k] = v;
  msg = ''; error = '';
 }
 async function guardarRegistro() {
  formSaving = true; error = ''; msg = '';
  try {
   const body = { paciente_id: exp.paciente.id, tipo: formTipo, contenido: formData, resumen: formResumen || null };
   if (formRegistro) await api.eceEditarRegistro(formRegistro.id, body);
   else await api.eceCrearRegistro(body);
   msg = formRegistro ? 'Registro actualizado' : 'Registro guardado en borrador';
   formTipo = ''; formRegistro = null;
   await cargarExpediente(exp.paciente.id);
  } catch (e) { error = e.message; }
  finally { formSaving = false; }
 }
 async function eliminarRegistro(reg) {
  if (!confirm('¿Eliminar este borrador?')) return;
  try { await api.eceEliminarRegistro(reg.id); await cargarExpediente(exp.paciente.id); }
  catch (e) { error = e.message; }
 }
 function pedirFirma(tipo, id) { passPrompt = { tipo, id }; passValor = ''; }
 async function confirmarFirma() {
  if (!passPrompt) return;
  try {
   if (passPrompt.tipo === 'registro') await api.eceFinalizarRegistro(passPrompt.id, passValor);
   else await api.eceFinalizarValoracion(passPrompt.id, passValor);
   msg = 'Registro firmado y bloqueado';
   passPrompt = null; passValor = '';
   await recargar();
  } catch (e) { error = e.message; }
 }
 async function nuevaVersionRegistro(reg) {
  try { await api.eceVersionRegistro(reg.id); msg = 'Nueva versión creada en borrador'; await cargarExpediente(exp.paciente.id); }
  catch (e) { error = e.message; }
 }
 async function anularRegistro(reg) {
  const motivo = prompt('Motivo de la anulación (obligatorio):');
  if (!motivo) return;
  try { await api.eceAnularRegistro(reg.id, motivo); await cargarExpediente(exp.paciente.id); }
  catch (e) { error = e.message; }
 }
 async function guardarAdenda(reg) {
  try {
   await api.eceAdenda(reg.id, adendaData);
   adendaDe = ''; adendaData = { tipo: 'aclaracion', texto: '', motivo: '' };
   await cargarExpediente(exp.paciente.id);
  } catch (e) { error = e.message; }
 }
 async function generarDoc(tipo, extra = {}) {
  docMsg = '';
  try {
   const r = await api.eceCrearDocumento({ paciente_id: exp.paciente.id, tipo, ...extra });
   docMsg = 'Documento generado';
   await api.ecePdf(r.documento.id);
   await cargarExpediente(exp.paciente.id);
  } catch (e) { docMsg = e.message; }
 }
 async function pdfDocumento(id) {
  try { await api.ecePdf(id); } catch (e) { error = e.message; }
 }
 async function exportar(tipo) {
  try {
   if (tipo === 'json') await api.eceExportar(exp.paciente.id, exp.expediente?.folio);
   else await api.eceFhir(exp.paciente.id, exp.expediente?.folio);
  } catch (e) { error = e.message; }
 }

 // ===== Valoraciones gerontológicas =====
 function abrirValForm(inst, val = null) {
  const meta = catalogos?.instrumentos?.[inst];
  const respuestas = {};
  if (val) Object.assign(respuestas, val.respuestas || {});
  else if (meta?.reactivos) for (const p of meta.preguntas) respuestas[p.k] = '';
  else if (meta?.medida) respuestas[meta.medida.k] = '';
  else for (const it of meta?.items || []) respuestas[it] = '';
  valForm = { instrumento: inst, respuestas, puntaje: val?.puntaje ?? '', interpretacion: val?.interpretacion || '', notas: val?.notas || '', fecha: val?.fecha || new Date().toISOString().slice(0, 10), nombre: val?.nombre || meta?.label || inst, editId: val?.id || null, estado: val?.estado };
 }
 async function guardarValoracion() {
  formSaving = true; error = '';
  try {
   const autoP = puntajeVal;
   const body = { paciente_id: exp.paciente.id, instrumento: valForm.instrumento, respuestas: valForm.respuestas, puntaje: autoP ?? (valForm.puntaje === '' ? null : Number(valForm.puntaje)), interpretacion: valForm.interpretacion || interpVal || null, notas: valForm.notas, fecha: valForm.fecha, nombre: valForm.nombre };
   if (valForm.editId) await api.eceEditarValoracion(valForm.editId, body);
   else await api.eceCrearValoracion(body);
   valForm = null; msg = 'Valoración guardada en borrador';
   await cargarExpediente(exp.paciente.id);
  } catch (e) { error = e.message; }
  finally { formSaving = false; }
 }
 async function nuevaVersionValoracion(val) {
  try { await api.eceVersionValoracion(val.id); await cargarExpediente(exp.paciente.id); }
  catch (e) { error = e.message; }
 }

 // ===== Plan de atención =====
 function abrirPlanForm(plan = null) {
  planForm = plan
   ? { editId: plan.id, titulo: plan.titulo, estado: plan.estado,
       objetivosTxt: (plan.objetivos || []).map((o) => [o.descripcion, o.indicador, o.fecha_objetivo].filter(Boolean).join(' | ')).join('\n'),
       intervTxt: (plan.intervenciones || []).map((i) => [i.disciplina, i.accion, i.responsable, i.frecuencia].filter(Boolean).join(' | ')).join('\n') }
   : { editId: null, titulo: 'Plan individualizado de atención', estado: 'vigente', objetivosTxt: '', intervTxt: '' };
 }
 function parseLineas(txt, campos) {
  return String(txt || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
   const partes = l.split('|').map((x) => x.trim());
   const o = {}; campos.forEach((c, i) => { if (partes[i]) o[c] = partes[i]; });
   return o;
  });
 }
 async function guardarPlan() {
  formSaving = true; error = '';
  try {
   const objetivos = parseLineas(planForm.objetivosTxt, ['descripcion', 'indicador', 'fecha_objetivo']);
   const intervenciones = parseLineas(planForm.intervTxt, ['disciplina', 'accion', 'responsable', 'frecuencia']);
   if (planForm.editId) await api.eceEditarPlan(planForm.editId, { titulo: planForm.titulo, estado: planForm.estado, objetivos, intervenciones });
   else await api.eceCrearPlan({ paciente_id: exp.paciente.id, titulo: planForm.titulo, objetivos, intervenciones });
   planForm = null; msg = 'Plan guardado';
   await cargarExpediente(exp.paciente.id);
  } catch (e) { error = e.message; }
  finally { formSaving = false; }
 }

 // ===== Identificación =====
 function abrirIden() {
  const p = exp.paciente;
  idenForm = { fecha_nacimiento: p.fecha_nacimiento || '', sexo: p.sexo || '', curp: p.curp || '', grupo_sanguineo: p.grupo_sanguineo || '', alergias: p.alergias || '' };
 }
 async function guardarIden() {
  try { await api.actualizarPaciente(exp.paciente.id, idenForm); msg = 'Identificación actualizada'; idenForm = null; await cargarExpediente(exp.paciente.id); }
  catch (e) { error = e.message; }
 }

 // ===== Matriz =====
 async function guardarMatrizItem(item) {
  try { await api.eceEditarMatriz(item.id, item); await cargarMatriz(); msg = 'Matriz actualizada'; }
  catch (e) { error = e.message; }
 }
 async function agregarMatriz() {
  try { await api.eceCrearMatriz(matForm); matForm = { requisito: '', numeral: '', funcionalidad: '', evidencia_tecnica: '', estado: 'pendiente', observaciones: '', responsable: '' }; await cargarMatriz(); }
  catch (e) { error = e.message; }
 }

 async function subirAdjunto(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !exp) return;
  subiendoArchivo = true; error = '';
  try {
   const dataUrl = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
   });
   const r = await api.eceSubirArchivo(exp.paciente.id, dataUrl, file.name);
   formData = { ...formData, archivo_ref: r.path };
   msg = `Archivo "${file.name}" adjuntado`;
  } catch (err) { error = err.message; }
  finally { subiendoArchivo = false; }
 }
 async function adjuntarDirecto(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !exp) return;
  error = ''; msg = '';
  try {
   const dataUrl = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
   });
   const up = await api.eceSubirArchivo(exp.paciente.id, dataUrl, file.name);
   const tipoDoc = (catalogos?.tipos?.documento?.campos || []).map((c) => c.k);
   const contenido = {};
   for (const k of tipoDoc) contenido[k] = '';
   contenido.nombre = file.name;
   contenido.tipo_archivo = file.type || 'application/octet-stream';
   contenido.archivo_ref = up.path;
   await api.eceCrearRegistro(exp.id, {
    tipo: 'documento', resumen: `Documento adjunto: ${file.name}`,
    contenido, visita_id: panel?.proxima_visita?.id || null
   });
   msg = `"${file.name}" adjuntado al expediente`;
   await recargar();
  } catch (err) { error = err.message; }
 }

 async function verArchivo(path) {
  try { const r = await api.eceArchivoUrl(path); window.open(r.url, '_blank'); }
  catch (e) { error = e.message; }
 }

 // Vista de impresión de la historia clínica (apertura en ventana nueva)
 function imprimirHistoria() {
  if (!exp) return;
  const p = exp.paciente;
  const regs = (exp.registros || []).filter((r) => r.estado !== 'anulado');
  const filas = regs.map((r) => `
   <tr><td>${r.seccion}</td><td>${catalogos?.tipos?.[r.tipo]?.label || r.tipo}</td>
   <td>${fmtFechaHora(r.created_at)}</td><td>${r.autor_nombre || r.autor_email || '—'}</td>
   <td>${r.estado === 'finalizado' ? 'Firmado' : r.estado}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Historia clínica — ${p.nombre} ${p.apellido}</title>
  <style>body{font-family:system-ui,sans-serif;margin:2rem;color:#222}h1{font-size:1.2rem}h2{font-size:1rem;margin-top:1.4rem}
  table{border-collapse:collapse;width:100%;font-size:.8rem}td,th{border:1px solid #ccc;padding:.35rem;text-align:left}
  .meta{font-size:.85rem;color:#444}.pie{margin-top:2rem;font-size:.7rem;color:#666;border-top:1px solid #ccc;padding-top:.5rem}</style></head><body>
  <h1>${cfgInstitucion?.nombre_agencia || 'Agencia Gerontológica Integral'} — Historia clínica</h1>
  <p class="meta">Folio: <strong>${exp.expediente?.folio || '—'}</strong> · Generado: ${new Date().toLocaleString('es-MX')}</p>
  <h2>Paciente</h2><p class="meta">${p.nombre} ${p.apellido} · Nacimiento: ${fmtFecha(p.fecha_nacimiento)} · Sexo: ${p.sexo || '—'} · CURP: ${p.curp || '—'}<br/>
  Tel: ${p.telefono || '—'} · ${p.direccion || ''}</p>
  <h2>Registros clínicos (${regs.length})</h2>
  <table><thead><tr><th>Sección</th><th>Tipo</th><th>Fecha</th><th>Autor</th><th>Estado</th></tr></thead><tbody>${filas}</tbody></table>
  <p class="pie">Documento generado desde el Expediente Clínico Electrónico (NOM-024-SSA3-2012). Verifique la integridad de los registros firmados mediante su hash SHA-256.</p>
  <script>window.onload=()=>window.print()<\/script></body></html>`;
  const w = window.open('', '_blank');
  w.document.write(html);
  w.document.close();
 }

 async function recargar() {
  if (vista === 'expediente' && pacienteSel) await cargarExpediente(pacienteSel);
  else if (vista === 'panel') await cargarPanel();
  else if (vista === 'auditoria') await cargarAuditoriaGlobal();
  else if (vista === 'matriz') await cargarMatriz();
 }

 function logout() { setToken(null); window.location.href = '/'; }

 onMount(async () => {
  if (!getToken()) { loading = false; return; }
  try {
   const { user: me } = await api.me();
   perfil = me.perfil;
   if (!['admin', 'staff', 'cuidador'].includes(perfil?.rol)) { loading = false; return; }
   const q = new URLSearchParams(window.location.search);
   vista = q.get('vista') || 'panel';
   api.configuracion().then((r) => { cfgInstitucion = r.configuracion; }).catch(() => {});
   await Promise.all([cargarPacientes(), cargarCatalogos()]);
   if (vista === 'panel') await cargarPanel();
   if (vista === 'auditoria') await cargarAuditoriaGlobal();
   if (vista === 'matriz') await cargarMatriz();
   const id = q.get('id');
   if (id) { pacienteSel = id; vista = 'expediente'; await cargarExpediente(id); }
  } catch { setToken(null); }
  finally { loading = false; }
 });
</script>

<svelte:head><title>Expediente Clínico Electrónico — Agencia Gerontológica</title></svelte:head>

{#if loading}
 <main class="card center"><p>Cargando…</p></main>
{:else if !perfil}
 <main class="card center"><p class="error">Sin acceso al módulo ECE.</p><a class="ghost link" href="/">Volver</a></main>
{:else}
<header>
 <a class="brand" href="/">
  <img src="/logo.png" alt="Agencia Gerontológica Integral" />
  <div class="brand-text">
   <span class="agency">Agencia Gerontológica Integral</span>
   <h1>Expediente Clínico Electrónico <span class="norm">NOM-024-SSA3-2012</span></h1>
  </div>
 </a>
 <div>
  <span class="badge">{perfil.email} · {esAdmin ? 'Directivo' : esCuidador ? 'Cuidador' : 'Profesional'}</span>
  <a class="ghost link" href={esAdmin ? '/pacientes' : '/mis-pacientes'}>Volver</a>
  <button class="ghost" onclick={logout}>Salir</button>
 </div>
</header>

<nav class="vtabs">
 <button class:active={vista === 'panel'} onclick={() => irVista('panel')}>Panel de control</button>
 {#if pacienteSel && exp}<button class:active={vista === 'expediente'} onclick={() => { vista = 'expediente'; pacienteSel = pacienteSel; }}>Expediente</button>{/if}
 {#if esAdmin}<button class:active={vista === 'auditoria'} onclick={() => irVista('auditoria')}>Bitácora global</button>
 <button class:active={vista === 'matriz'} onclick={() => irVista('matriz')}>Cumplimiento NOM-024</button>{/if}
</nav>

{#if error}<p class="error banner">{error}</p>{/if}
{#if msg}<p class="ok banner">{msg}</p>{/if}

<!-- ============ PANEL DE CONTROL ============ -->
{#if vista === 'panel'}
<main class="layout">
 <section class="card">
  <h2>Panel de control ECE</h2>
  {#if panel}
   <div class="stats">
    <div class="stat"><strong>{panel.total_expedientes ?? '—'}</strong><span>Total de expedientes</span></div>
    <div class="stat"><strong>{panel.expedientes_activos ?? '—'}</strong><span>Expedientes activos</span></div>
    <div class="stat"><strong>{panel.registros_borrador ?? '—'}</strong><span>Registros pendientes de firma</span></div>
    <div class="stat"><strong>{panel.valoraciones_borrador ?? '—'}</strong><span>Valoraciones pendientes</span></div>
   </div>
   {#if (panel.alertas || []).length}
    <h3>Alertas de seguimiento</h3>
    {#each panel.alertas as a}<p class="alerta">⚠ {a.mensaje}</p>{/each}
   {/if}
   {#if (panel.proximas_consultas || []).length}
    <h3>Próximas consultas (7 días)</h3>
    <table><thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Profesional</th></tr></thead><tbody>
    {#each panel.proximas_consultas as v (v.id)}
     <tr><td>{fmtFecha(v.fecha)}</td><td>{v.hora_programada || '—'}</td><td>{v.pacientes?.nombre || v.paciente_id?.slice(0, 8)}</td><td>{v.perfiles?.nombre || '—'}</td></tr>
    {/each}</tbody></table>
   {/if}
  {:else}<p class="muted">Sin datos del panel.</p>{/if}
 </section>
 <section class="card">
  <h3>Abrir expediente clínico</h3>
  <div class="selpac">
   <select bind:value={pacienteSel} onchange={(e) => seleccionarPaciente(e.target.value)}>
    <option value="">— Selecciona un paciente —</option>
    {#each pacientes as p (p.id)}<option value={p.id}>{p.nombre} {p.apellido}{p.cedula ? ' · ' + p.cedula + ' años' : ''}</option>{/each}
   </select>
   {#if pacientes.length === 0}<p class="muted">No tienes pacientes asignados. El directivo asigna visitas desde Agenda.</p>{/if}
  </div>
 </section>
</main>
{/if}

<!-- ============ EXPEDIENTE ============ -->
{#if vista === 'expediente' && exp}
<main class="layout ece-layout">
 <aside class="card side">
  <div class="pac-head">
   <h2>{exp.paciente.nombre} {exp.paciente.apellido}</h2>
   <p class="muted">Folio: <strong>{exp.expediente?.folio || '—'}</strong> · {exp.expediente?.estado || ''}</p>
   <p class="muted small">{exp.paciente.cedula ? exp.paciente.cedula + ' años · ' : ''}{exp.paciente.telefono || '—'}</p>
   <button class="mini ghost" onclick={() => { vista = 'panel'; pacienteSel = ''; const u = new URL(window.location.href); u.searchParams.delete('id'); history.replaceState(null, '', u); }}>← Panel</button>
  </div>
  <div class="seclist">
   {#each seccionesVisibles as s (s.id)}
    <button class="secbtn" class:active={seccion === s.id} onclick={() => { seccion = s.id; if (s.id === 'cumplimiento' && !matriz.length) cargarMatriz(); }}>
     <span>{s.n}. {s.label}</span>
     {#if s.tipos}<span class="cnt">{regsDeSeccion[s.id]?.length || 0}</span>{/if}
    </button>
   {/each}
  </div>
 </aside>

 <section class="card main">
  <div class="sechead">
   <h3>{secActual?.n}. {secActual?.label}</h3>
   {#if tiposDeSeccion.length}
    <div class="acciones">
     {#each tiposDeSeccion as t (t)}
      <button class="mini" onclick={() => abrirForm(t)}>+ {catalogos?.tipos?.[t]?.label || t}</button>
     {/each}
    </div>
   {/if}
  </div>

  <!-- Identificación -->
  {#if secActual?.id === 'identificacion'}
   <div class="grid2">
    <p><strong>Nombre:</strong> {exp.paciente.nombre} {exp.paciente.apellido}</p>
    <p><strong>Fecha de nacimiento:</strong> {fmtFecha(exp.paciente.fecha_nacimiento)}</p>
    <p><strong>Edad (registro):</strong> {exp.paciente.cedula || '—'}</p>
    <p><strong>Sexo:</strong> {exp.paciente.sexo || '—'}</p>
    <p><strong>CURP:</strong> {exp.paciente.curp || '—'}</p>
    <p><strong>Grupo sanguíneo:</strong> {exp.paciente.grupo_sanguineo || '—'}</p>
    <p><strong>Teléfono:</strong> {exp.paciente.telefono || '—'}</p>
    <p><strong>Correo:</strong> {exp.paciente.email || '—'}</p>
    <p><strong>Dirección:</strong> {exp.paciente.direccion || '—'}</p>
    <p><strong>Contacto de emergencia:</strong> {exp.paciente.contacto_emergencia || '—'} {exp.paciente.telefono_emergencia ? '· ' + exp.paciente.telefono_emergencia : ''}</p>
    <p><strong>Alergias:</strong> {exp.paciente.alergias || '—'}</p>
    <p><strong>Diagnóstico registrado:</strong> {exp.paciente.diagnostico || '—'}</p>
   </div>
   {#if esAdmin}
    {#if idenForm}
     <div class="formcard">
      <h4>Editar identificación</h4>
      <div class="frow"><label>Fecha de nacimiento</label><input type="date" bind:value={idenForm.fecha_nacimiento} /></div>
      <div class="frow"><label>Sexo</label><select bind:value={idenForm.sexo}><option value="">—</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="X">No especificado</option></select></div>
      <div class="frow"><label>CURP</label><input bind:value={idenForm.curp} maxlength="18" /></div>
      <div class="frow"><label>Grupo sanguíneo</label><select bind:value={idenForm.grupo_sanguineo}><option value="">—</option>{#each (catalogos?.catalogos || []).filter((c) => c.clave === 'grupo_sanguineo') as g}<option value={g.codigo}>{g.descripcion}</option>{/each}</select></div>
      <div class="frow"><label>Alergias</label><input bind:value={idenForm.alergias} /></div>
      <div class="acciones"><button class="mini" onclick={guardarIden}>Guardar</button><button class="mini ghost" onclick={() => idenForm = null}>Cancelar</button></div>
     </div>
    {:else}<button class="mini" onclick={abrirIden}>Editar identificación</button>{/if}
   {:else}<p class="muted small">La identificación la administra el directivo.</p>{/if}
  {/if}

  <!-- Historia clínica (resumen) -->
  {#if secActual?.id === 'historia'}
   <p class="muted">Resumen de la historia clínica: antecedentes, valoración inicial, diagnósticos y tratamientos vigentes.</p>
   <div class="histres">
    {#each [['ant_heredofamiliar','Antecedentes heredofamiliares'],['ant_patologico','Antecedentes patológicos'],['ant_no_patologico','Antecedentes no patológicos'],['interrogatorio','Interrogatorio'],['exploracion','Exploración física'],['signos','Signos vitales'],['diagnosticos','Diagnósticos'],['tratamientos','Tratamientos']] as [sid, lbl]}
     <button class="histcard" onclick={() => seccion = sid}><strong>{regsDeSeccion[sid]?.length || 0}</strong><span>{lbl}</span></button>
    {/each}
   </div>
   {#each (regsDeSeccion.diagnosticos || []).slice(0, 5) as r (r.id)}
    <p class="muted small">Diagnóstico: <strong>{r.contenido?.diagnostico || '—'}</strong> {r.contenido?.codigo_cie10 ? '(' + r.contenido.codigo_cie10 + ')' : ''}</p>
   {/each}
  {/if}

  <!-- Secciones de registros -->
  {#if secActual?.tipos}
   {#each regsSec as reg (reg.id)}
    {@render registroCard(reg)}
   {:else}
    <p class="muted">Sin registros en esta sección.</p>
   {/each}
  {/if}

  <!-- Gerontología -->
  {#if secActual?.id === 'gerontologia'}
   <h4>Valoraciones e instrumentos</h4>
   {#if catalogos}
    <div class="acciones wrap">
     {#each Object.entries(catalogos.instrumentos || {}) as [key, inst]}
      {#if permiteInstrumento(key)}<button class="mini" onclick={() => abrirValForm(key)}>+ {inst.label}</button>{/if}
     {/each}
    </div>
   {/if}
   {#each (exp.valoraciones || []) as v (v.id)}
    <div class="regcard">
     <div class="regmeta">
      <strong>{v.nombre || v.instrumento}</strong>
      <span class="muted">{fmtFecha(v.fecha)} · {v.evaluador_nombre || '—'} · v{v.version}</span>
      <span class="badge2 estado-{v.estado}">{v.estado === 'finalizado' ? 'Firmada' : 'Borrador'}</span>
     </div>
     {#if v.puntaje != null}<p><strong>Puntaje:</strong> {v.puntaje}</p>{/if}
     {#if v.interpretacion}<p><strong>Interpretación:</strong> {v.interpretacion}</p>{/if}
     {#if v.notas}<p class="muted small">{v.notas}</p>{/if}
     {#if Object.keys(v.respuestas || {}).length}
      <details><summary class="muted small">Respuestas</summary>
       <ul class="resp">{#each Object.entries(v.respuestas) as [k, val]}<li><span>{k}:</span> {val}</li>{/each}</ul>
      </details>
     {/if}
     {#if v.hash_sha256}<p class="muted tiny">Hash: {v.hash_sha256.slice(0, 16)}…</p>{/if}
     <div class="acciones">
      {#if v.estado === 'borrador' && (esAdmin || v.evaluador_id === perfil?.id)}
       <button class="mini ghost" onclick={() => abrirValForm(v.instrumento, v)}>Editar</button>
       <button class="mini" onclick={() => pedirFirma('valoracion', v.id)}>Firmar</button>
      {/if}
      {#if v.estado === 'finalizado' && (esAdmin || v.evaluador_id === perfil?.id)}
       <button class="mini ghost" onclick={() => nuevaVersionValoracion(v)}>Nueva versión</button>
       <button class="mini ghost" onclick={() => generarDoc('valoracion_gero', { valoracion_id: v.id })}>PDF</button>
      {/if}
     </div>
    </div>
   {:else}<p class="muted">Sin valoraciones registradas.</p>{/each}

   <h4>Plan individualizado de atención</h4>
   {#if permitePlan}<button class="mini" onclick={() => abrirPlanForm()}>+ Nuevo plan</button>{/if}
   {#each (exp.planes || []) as p (p.id)}
    <div class="regcard">
     <div class="regmeta"><strong>{p.titulo}</strong><span class="muted">v{p.version} · {p.autor_nombre || '—'}</span><span class="badge2">{p.estado}</span></div>
     {#if (p.objetivos || []).length}<p><strong>Objetivos:</strong></p><ul>{#each p.objetivos as o}<li>{o.descripcion}{o.indicador ? ' — indicador: ' + o.indicador : ''}{o.fecha_objetivo ? ' (' + fmtFecha(o.fecha_objetivo) + ')' : ''}</li>{/each}</ul>{/if}
     {#if (p.intervenciones || []).length}<p><strong>Intervenciones:</strong></p><ul>{#each p.intervenciones as i}<li>{i.disciplina ? '[' + i.disciplina + '] ' : ''}{i.accion}{i.responsable ? ' — ' + i.responsable : ''}{i.frecuencia ? ' (' + i.frecuencia + ')' : ''}</li>{/each}</ul>{/if}
     <div class="acciones">
      {#if permitePlan}<button class="mini ghost" onclick={() => abrirPlanForm(p)}>Editar (v{p.version + 1})</button>{/if}
      <button class="mini ghost" onclick={() => generarDoc('plan_atencion', { plan_id: p.id })}>PDF</button>
     </div>
    </div>
   {/each}
  {/if}

  <!-- Documentos y exportación -->
  {#if secActual?.id === 'documentos'}
   <h4>Documentos complementarios</h4>
   {#if permiteTipo('documento')}
    <div class="acciones">
     <label class="mini" style="cursor:pointer">📎 Adjuntar archivo
      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.txt" style="display:none" onchange={adjuntarDirecto} />
     </label>
    </div>
    <p class="muted tiny">Sube un archivo (máx. 10 MB) y se registra como documento complementario en el expediente.</p>
   {/if}
   <h4>Generar documento</h4>
   <div class="acciones">
    <button class="mini" onclick={imprimirHistoria}>Imprimir historia clínica</button>
    {#each DOC_TIPOS as [t, lbl]}<button class="mini" onclick={() => generarDoc(t)}>{lbl}</button>{/each}
   </div>
   <p class="muted small">{docMsg}</p>
   <h4>Interoperabilidad</h4>
   <div class="acciones">
    <button class="mini ghost" onclick={() => exportar('json')}>Exportar JSON (ECE v1)</button>
    <button class="mini ghost" onclick={() => exportar('fhir')}>Exportar FHIR R4</button>
   </div>
   <p class="muted small">La exportación FHIR es una estructura preparada para intercambio; no constituye interoperabilidad certificada.</p>
   <h4>Documentos generados</h4>
   {#each (exp.documentos || []) as d (d.id)}
    <div class="regcard">
     <div class="regmeta"><strong>{d.titulo}</strong><span class="muted">{fmtFechaHora(d.generado_at)} · {d.generado_por_nombre || '—'}</span></div>
     <p class="muted tiny">SHA-256: {d.hash_sha256}</p>
     <button class="mini ghost" onclick={() => pdfDocumento(d.id)}>Descargar PDF</button>
    </div>
   {:else}<p class="muted">Sin documentos generados.</p>{/each}
  {/if}

  <!-- Auditoría del expediente -->
  {#if secActual?.id === 'auditoria'}
   {#if (exp.auditoria || []).length}
    <table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th><th>Resultado</th></tr></thead><tbody>
    {#each exp.auditoria as a (a.id)}
     <tr><td class="muted">{fmtFechaHora(a.created_at)}</td><td>{a.usuario_email}</td><td><span class="audit-chip">{a.accion}</span></td><td class="muted small">{a.detalle ? JSON.stringify(a.detalle).slice(0, 90) : '—'}</td><td>{a.resultado}</td></tr>
    {/each}</tbody></table>
   {:else}<p class="muted">Sin eventos en la bitácora de este expediente.</p>{/if}
   <p class="muted small">La bitácora registra accesos, consultas, creaciones, modificaciones, firmas, adendas, exportaciones y accesos denegados (NOM-024 5.9).</p>
  {/if}

  <!-- Cumplimiento -->
  {#if secActual?.id === 'cumplimiento'}
   <p class="muted">Matriz de verificación de requisitos normativos. Los estados reflejan la implementación técnica; la evaluación de conformidad corresponde a la autoridad sanitaria.</p>
   {#each matriz as m (m.id)}
    <div class="regcard">
     <div class="regmeta"><strong>{m.requisito}</strong><span class="muted">{m.numeral || ''}</span></div>
     <p class="small"><strong>Funcionalidad:</strong> {m.funcionalidad || '—'}</p>
     <p class="small muted"><strong>Evidencia:</strong> {m.evidencia_tecnica || '—'}</p>
     <div class="frow"><label>Estado</label>
      <select value={m.estado} onchange={(e) => guardarMatrizItem({ ...m, estado: e.target.value })}>
       <option value="pendiente">Pendiente</option><option value="cumple">Cumple</option><option value="cumple_parcial">Cumple parcial</option><option value="no_cumple">No cumple</option><option value="no_aplica">No aplica</option>
      </select>
     </div>
     <div class="frow"><label>Observaciones</label><input value={m.observaciones || ''} onchange={(e) => guardarMatrizItem({ ...m, observaciones: e.target.value })} /></div>
     <div class="frow"><label>Responsable</label><input value={m.responsable || ''} onchange={(e) => guardarMatrizItem({ ...m, responsable: e.target.value })} /></div>
    </div>
   {:else}<p class="muted">Matriz no disponible (ejecuta supabase/schema-ece.sql).</p>{/each}
   <div class="formcard">
    <h4>Agregar requisito</h4>
    <div class="frow"><label>Requisito</label><input bind:value={matForm.requisito} /></div>
    <div class="frow"><label>Numeral</label><input bind:value={matForm.numeral} placeholder="5.x" /></div>
    <div class="frow"><label>Funcionalidad</label><input bind:value={matForm.funcionalidad} /></div>
    <div class="frow"><label>Evidencia técnica</label><input bind:value={matForm.evidencia_tecnica} /></div>
    <button class="mini" onclick={agregarMatriz}>Agregar</button>
   </div>
  {/if}
 </section>
</main>
{/if}

{#if vista === 'expediente' && !exp && !error}
 <main class="card center"><p>Cargando expediente…</p></main>
{/if}

<!-- ============ VISTAS GLOBALES ADMIN ============ -->
{#if vista === 'auditoria' && esAdmin}
<main class="layout">
 <section class="card">
  <h2>Bitácora de auditoría ECE</h2>
  <p class="muted">Accesos, consultas y operaciones sobre expedientes (NOM-024 5.9). Máx. 300 eventos recientes.</p>
  {#if auditoriaGlobal.length}
   <table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Paciente</th><th>IP</th><th>Resultado</th></tr></thead><tbody>
   {#each auditoriaGlobal as a (a.id)}
    <tr><td class="muted">{fmtFechaHora(a.created_at)}</td><td>{a.usuario_email}</td><td><span class="audit-chip">{a.accion}</span></td><td class="muted small">{a.paciente_id ? a.paciente_id.slice(0, 8) : '—'}</td><td class="muted">{a.ip || '—'}</td><td>{a.resultado}</td></tr>
   {/each}</tbody></table>
  {:else}<p class="muted">Sin eventos.</p>{/if}
 </section>
</main>
{/if}

{#if vista === 'matriz' && esAdmin}
<main class="layout">
 <section class="card">
  <h2>Auditoría de cumplimiento NOM-024-SSA3-2012</h2>
  <p class="muted">Matriz de verificación. No se declaran certificaciones: la evaluación de conformidad corresponde a la autoridad sanitaria.</p>
  {#each matriz as m (m.id)}
   <div class="regcard">
    <div class="regmeta"><strong>{m.requisito}</strong><span class="muted">{m.numeral || ''}</span></div>
    <p class="small"><strong>Funcionalidad:</strong> {m.funcionalidad || '—'}</p>
    <p class="small muted"><strong>Evidencia:</strong> {m.evidencia_tecnica || '—'}</p>
    <div class="frow"><label>Estado</label>
     <select value={m.estado} onchange={(e) => guardarMatrizItem({ ...m, estado: e.target.value })}>
      <option value="pendiente">Pendiente</option><option value="cumple">Cumple</option><option value="cumple_parcial">Cumple parcial</option><option value="no_cumple">No cumple</option><option value="no_aplica">No aplica</option>
     </select></div>
    <div class="frow"><label>Observaciones</label><input value={m.observaciones || ''} onchange={(e) => guardarMatrizItem({ ...m, observaciones: e.target.value })} /></div>
    <div class="frow"><label>Responsable</label><input value={m.responsable || ''} onchange={(e) => guardarMatrizItem({ ...m, responsable: e.target.value })} /></div>
   </div>
  {:else}<p class="muted">Ejecuta supabase/schema-ece.sql para crear la matriz.</p>{/each}
 </section>
</main>
{/if}
{/if}

<!-- ============ SNIPPETS ============ -->
{#snippet registroCard(reg)}
 <div class="regcard">
  <div class="regmeta">
   <strong>{catalogos?.tipos?.[reg.tipo]?.label || reg.tipo}</strong>
   <span class="muted">{fmtFecha(reg.created_at)}{reg.finalizado_at ? ' · firmada ' + fmtFechaHora(reg.finalizado_at) : ''} · {reg.autor_nombre || reg.autor_email || '—'}{reg.version > 1 ? ' · v' + reg.version : ''}</span>
   <span class="badge2 estado-{reg.estado}">{reg.estado === 'finalizado' ? 'Firmado' : reg.estado === 'borrador' ? 'Borrador' : 'Anulado'}</span>
  </div>
  {#if reg.resumen}<p>{reg.resumen}</p>{/if}
  {#if resumenReg(reg)}<p class="small">{resumenReg(reg)}</p>{/if}
  {#each Object.entries(reg.contenido || {}) as [k, v]}
   {#if v != null && v !== '' && !(reg.resumen && resumenReg(reg).includes(String(Array.isArray(v) ? v.join(', ') : v)))}
    <p class="small"><strong>{k.endsWith('_otro') ? 'Especificación' : (catalogos?.tipos?.[reg.tipo]?.campos?.find((c) => c.k === k)?.l || k)}:</strong> {textoValor(reg.tipo, k, v)}</p>
   {/if}
  {/each}
  {#if (adendasPorReg[reg.id] || []).length}
   <div class="adendas">
    {#each adendasPorReg[reg.id] as ad (ad.id)}
     <p class="small adenda"><strong>{ad.tipo === 'correccion' ? 'Corrección' : 'Aclaración'} — {ad.autor_nombre || ad.autor_email} ({fmtFechaHora(ad.created_at)}):</strong> {ad.texto}{ad.motivo ? ' · Motivo: ' + ad.motivo : ''}</p>
    {/each}
   </div>
  {/if}
  {#if reg.motivo_anulacion}<p class="small error">Anulado: {reg.motivo_anulacion}</p>{/if}
  {#if reg.hash_sha256}<p class="muted tiny">SHA-256: {reg.hash_sha256.slice(0, 20)}… · firma: {reg.firma_tipo || '—'}</p>{/if}
  {#if reg.contenido?.archivo_ref?.startsWith('ece/')}
   <p><button class="mini ghost" onclick={() => verArchivo(reg.contenido.archivo_ref)}>⬇ Ver archivo adjunto</button> <span class="muted tiny">{reg.contenido.archivo_ref.split('/').pop()}</span></p>
  {/if}
  <div class="acciones wrap">
   {#if reg.estado === 'borrador' && (esAdmin || reg.autor_id === perfil?.id)}
    <button class="mini ghost" onclick={() => abrirForm(reg.tipo, reg)}>Editar</button>
    <button class="mini" onclick={() => pedirFirma('registro', reg.id)}>Firmar y bloquear</button>
    <button class="mini ghost" onclick={() => eliminarRegistro(reg)}>Eliminar</button>
   {/if}
   {#if reg.estado === 'finalizado' && (esAdmin || reg.autor_id === perfil?.id)}
    <button class="mini ghost" onclick={() => nuevaVersionRegistro(reg)}>Nueva versión</button>
    <button class="mini ghost" onclick={() => generarDoc('nota_evolucion', { registro_id: reg.id })}>PDF</button>
   {/if}
   {#if reg.estado === 'finalizado' && esAdmin}
    <button class="mini ghost" onclick={() => anularRegistro(reg)}>Anular</button>
   {/if}
   {#if reg.estado !== 'borrador' && adendaDe !== reg.id}
    <button class="mini ghost" onclick={() => { adendaDe = reg.id; adendaData = { tipo: 'aclaracion', texto: '', motivo: '' }; }}>+ Adenda</button>
   {/if}
  </div>
  {#if adendaDe === reg.id}
   <div class="formcard">
    <div class="frow"><label>Tipo</label>
     <select bind:value={adendaData.tipo}><option value="aclaracion">Aclaración</option><option value="correccion">Corrección</option></select></div>
    <div class="frow"><label>Texto</label><textarea bind:value={adendaData.texto} rows="2"></textarea></div>
    <div class="frow"><label>Motivo</label><input bind:value={adendaData.motivo} /></div>
    <div class="acciones"><button class="mini" onclick={() => guardarAdenda(reg)}>Guardar adenda</button><button class="mini ghost" onclick={() => adendaDe = ''}>Cancelar</button></div>
   </div>
  {/if}
 </div>
{/snippet}

<!-- ============ FORMULARIO DE REGISTRO ============ -->
{#if formTipo && catalogos?.tipos?.[formTipo]}
 <div class="overlay" onclick={() => { formTipo = ''; formRegistro = null; }}>
  <div class="modal" onclick={(e) => e.stopPropagation()}>
   <h3>{formRegistro ? 'Editar' : 'Nuevo'}: {catalogos.tipos[formTipo].label}</h3>
   <p class="muted small">Sección: {catalogos.tipos[formTipo].seccion} · El registro queda en borrador hasta que lo firmes.</p>
   {#each catalogos.tipos[formTipo].campos as c (c.k)}
    {#if visibleCampo(c)}
     <div class="frow">
      <label>{c.l}</label>
      {#if c.tipo === 'textarea'}
       <textarea bind:value={formData[c.k]} rows="3"></textarea>
      {:else if c.tipo === 'select'}
       <select bind:value={formData[c.k]}>
        <option value="">—</option>
        {#each opcionesDe(c) as o}<option value={o.v}>{o.l}</option>{/each}
        {#if c.otro}<option value="__otro">Otro…</option>{/if}
       </select>
       {#if c.otro && formData[c.k] === '__otro'}
        <input class="otro-in" placeholder="Especifique…" bind:value={formData[c.k + '_otro']} />
       {/if}
      {:else if c.tipo === 'catalogo'}
       <input list="cat-{c.k}" placeholder="Buscar en catálogo o escribir…" bind:value={formData[c.k]} />
       <datalist id="cat-{c.k}">{#each opcionesDe(c) as o}<option value={o.l}></option>{/each}</datalist>
      {:else if c.tipo === 'multiselect'}
       <div class="chk-grid">
        {#each opcionesDe(c) as o}
         <label class="chk"><input type="checkbox" checked={(formData[c.k] || []).includes(o.v)} onchange={() => toggleMulti(c.k, o.v)} /> {o.l}</label>
        {/each}
       </div>
      {:else if c.tipo === 'bool'}
       <label class="chk"><input type="checkbox" checked={!!formData[c.k]} onchange={(e) => (formData[c.k] = e.target.checked ? 'si' : '')} /> Sí</label>
      {:else if c.tipo === 'date'}
       <input type="date" bind:value={formData[c.k]} />
      {:else if c.tipo === 'number'}
       <input type="number" step="any" bind:value={formData[c.k]} />
      {:else}
       <input bind:value={formData[c.k]} />
      {/if}
     </div>
    {/if}
   {/each}
   {#if formTipo === 'documento'}
    <div class="frow">
     <label>Archivo adjunto (PDF, imagen, Word, Excel — máx. 10 MB)</label>
     <input type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.txt" onchange={subirAdjunto} disabled={subiendoArchivo} />
     {#if subiendoArchivo}<p class="muted small">Subiendo…</p>{/if}
     {#if formData.archivo_ref}<p class="ok small">Adjunto: {formData.archivo_ref.split('/').pop()}</p>{/if}
    </div>
   {/if}
   <div class="frow"><label>Resumen</label><input bind:value={formResumen} placeholder="Resumen breve del registro" /></div>
   <div class="acciones">
    <button onclick={guardarRegistro} disabled={formSaving}>{formSaving ? 'Guardando…' : 'Guardar borrador'}</button>
    <button class="ghost" onclick={() => { formTipo = ''; formRegistro = null; }}>Cancelar</button>
   </div>
  </div>
 </div>
{/if}

<!-- ============ FORMULARIO DE VALORACIÓN ============ -->
{#if valForm && catalogos?.instrumentos?.[valForm.instrumento]}
 <div class="overlay" onclick={() => valForm = null}>
  <div class="modal" onclick={(e) => e.stopPropagation()}>
   <h3>{valForm.editId ? 'Editar' : 'Nueva'} valoración: {catalogos.instrumentos[valForm.instrumento].label}</h3>
   {#if catalogos.instrumentos[valForm.instrumento].nota}<p class="muted small">{catalogos.instrumentos[valForm.instrumento].nota}</p>{/if}
   <div class="frow"><label>Nombre</label><input bind:value={valForm.nombre} /></div>
   <div class="frow"><label>Fecha</label><input type="date" bind:value={valForm.fecha} /></div>
   {#if catalogos.instrumentos[valForm.instrumento].reactivos}
    {#each catalogos.instrumentos[valForm.instrumento].preguntas as p (p.k)}
     <div class="frow"><label>{p.texto}</label>
      <select bind:value={valForm.respuestas[p.k]}>
       <option value="">— Responder —</option>
       {#each p.opciones as o}<option value={o.v}>{o.texto}{o.puntos ? ' (+' + o.puntos + ')' : ''}</option>{/each}
      </select>
     </div>
    {/each}
    <p class="small puntaje-line"><strong>Puntaje:</strong> {puntajeVal ?? '—'}{interpVal ? ' · ' + interpVal : ''}</p>
   {:else if catalogos.instrumentos[valForm.instrumento].medida}
    {@const md = catalogos.instrumentos[valForm.instrumento].medida}
    <div class="frow"><label>{md.label}</label><input type="number" step="any" bind:value={valForm.respuestas[md.k]} /></div>
    <p class="small puntaje-line"><strong>Resultado:</strong> {puntajeVal ?? '—'}{puntajeVal != null ? ' ' + (md.unidad || '') : ''}{interpVal ? ' · ' + interpVal : ''}</p>
   {:else}
    {#each catalogos.instrumentos[valForm.instrumento].items as item}
     <div class="frow"><label>{item}</label><input bind:value={valForm.respuestas[item]} /></div>
    {/each}
    <div class="frow"><label>Puntaje</label><input type="number" step="any" bind:value={valForm.puntaje} /></div>
    <div class="frow"><label>Interpretación</label><textarea bind:value={valForm.interpretacion} rows="2"></textarea></div>
   {/if}
   <div class="frow"><label>Notas</label><textarea bind:value={valForm.notas} rows="2"></textarea></div>
   <div class="acciones">
    <button onclick={guardarValoracion} disabled={formSaving}>{formSaving ? 'Guardando…' : 'Guardar borrador'}</button>
    <button class="ghost" onclick={() => valForm = null}>Cancelar</button>
   </div>
  </div>
 </div>
{/if}

<!-- ============ FORMULARIO DE PLAN ============ -->
{#if planForm}
 <div class="overlay" onclick={() => planForm = null}>
  <div class="modal" onclick={(e) => e.stopPropagation()}>
   <h3>{planForm.editId ? 'Editar plan (nueva versión)' : 'Nuevo plan individualizado de atención'}</h3>
   <div class="frow"><label>Título</label><input bind:value={planForm.titulo} /></div>
   {#if planForm.editId}<div class="frow"><label>Estado</label><select bind:value={planForm.estado}><option value="vigente">Vigente</option><option value="suspendido">Suspendido</option><option value="cerrado">Cerrado</option></select></div>{/if}
   <div class="frow"><label>Objetivos (uno por línea: descripción | indicador | fecha)</label><textarea bind:value={planForm.objetivosTxt} rows="5" placeholder="Mejorar movilidad | TUG < 12 s | 2026-03-01"></textarea></div>
   <div class="frow"><label>Intervenciones (uno por línea: disciplina | acción | responsable | frecuencia)</label><textarea bind:value={planForm.intervTxt} rows="5" placeholder="Fisioterapia | Ejercicios de equilibrio | Lic. Pérez | 3x/sem"></textarea></div>
   <div class="acciones">
    <button onclick={guardarPlan} disabled={formSaving}>{formSaving ? 'Guardando…' : 'Guardar plan'}</button>
    <button class="ghost" onclick={() => planForm = null}>Cancelar</button>
   </div>
  </div>
 </div>
{/if}

<!-- ============ FIRMA ============ -->
{#if passPrompt}
 <div class="overlay">
  <div class="modal" onclick={(e) => e.stopPropagation()}>
   <h3>Firma electrónica del registro</h3>
   <p class="muted small">Para firmar y bloquear este registro se verifica tu identidad con tu contraseña. Se guardará la fecha, hora, huella SHA-256 del contenido y tu identidad.</p>
   <div class="frow"><label>Contraseña</label><input type="password" bind:value={passValor} onkeydown={(e) => e.key === 'Enter' && confirmarFirma()} /></div>
   <div class="acciones">
    <button onclick={confirmarFirma}>Firmar</button>
    <button class="ghost" onclick={() => { passPrompt = null; passValor = ''; }}>Cancelar</button>
   </div>
  </div>
 </div>
{/if}

<style>
:global(body) { margin: 0; font-family: system-ui, sans-serif; background: oklch(0.985 0.007 85); color: oklch(0.27 0.035 225); }
header { display: flex; justify-content: space-between; align-items: center; padding: .8rem 2rem; background: oklch(0.3 0.05 222); color: #f2eee2; border-bottom: 3px solid oklch(0.7 0.1 78); flex-wrap: wrap; gap:.5rem; }
.brand { display: flex; align-items: center; gap: .8rem; text-decoration: none; color: inherit; }
.brand-text { display: flex; flex-direction: column; }
.agency { font-size: .72rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: oklch(0.7 0.1 78); }
.norm { font-size: .75rem; font-weight: 500; color: oklch(0.75 0.06 220); }
header img { height: 44px; width: 44px; object-fit: cover; border-radius: 10px; background: #f2eee2; padding: 2px; }
header h1 { font-size: 1.05rem; margin: 0; }
header div:not(.brand) { display: flex; gap:.5rem; align-items: center; flex-wrap: wrap; }
.badge { font-size:.75rem; background: oklch(0.42 0.068 218); color: #f2eee2; padding:.3rem.6rem; border-radius: 999px; }
.vtabs { display: flex; gap:.4rem; padding: .6rem 2rem 0; flex-wrap: wrap; }
.vtabs button { background: oklch(0.94 0.02 85); color: oklch(0.4 0.05 225); }
.vtabs button.active { background: oklch(0.42 0.068 218); color: #f2eee2; }
.card { background: #fff; border-radius: 12px; padding: 1.25rem; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
.center { text-align: center; max-width: 460px; margin: 4rem auto; }
.layout { padding: 1rem 2rem; max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
.ece-layout { display: grid; grid-template-columns: 280px 1fr; align-items: start; }
@media (max-width: 900px) { .ece-layout { grid-template-columns: 1fr; } }
.muted { color: oklch(0.45 0.03 225); font-size:.85rem; }
.small { font-size:.82rem; } .tiny { font-size:.7rem; }
.error { color: oklch(0.55 0.2 27); font-size:.85rem; }
.ok { color: oklch(0.45 0.08 160); font-size:.85rem; }
.banner { margin: .6rem 2rem 0; }
.link { padding:.4rem.8rem; border: 1px solid oklch(0.45 0.03 225); border-radius: 8px; text-decoration: none; }
h2 { margin: 0 0 .5rem; font-size: 1.1rem; } h3 { margin-top: 0; font-size: 1rem; } h4 { margin: 1rem 0 .4rem; font-size: .92rem; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: .7rem; margin: .8rem 0; }
.stat { background: oklch(0.97 0.008 140); border-radius: 10px; padding: .9rem; text-align: center; }
.stat strong { display: block; font-size: 1.6rem; color: oklch(0.35 0.07 220); }
.stat span { font-size: .75rem; color: oklch(0.45 0.03 225); }
.alerta { background: #fff8e6; border-left: 3px solid oklch(0.75 0.12 80); padding: .5rem .7rem; border-radius: 6px; }
.side .pac-head { border-bottom: 1px solid oklch(0.93 0.02 85); padding-bottom: .7rem; margin-bottom: .7rem; }
.seclist { display: flex; flex-direction: column; gap: .25rem; max-height: 70vh; overflow-y: auto; }
.secbtn { display: flex; justify-content: space-between; align-items: center; gap:.4rem; background: transparent; color: oklch(0.35 0.05 225); border: 1px solid transparent; text-align: left; font-weight: 500; font-size: .83rem; padding: .45rem .6rem; border-radius: 8px; }
.secbtn:hover { background: oklch(0.96 0.01 85); }
.secbtn.active { background: oklch(0.42 0.068 218); color: #f2eee2; }
.cnt { background: oklch(0.9 0.03 220); color: oklch(0.3 0.06 225); border-radius: 999px; font-size: .7rem; padding: .05rem .45rem; }
.secbtn.active .cnt { background: rgba(255,255,255,.25); color: #fff; }
.sechead { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .5rem; margin-bottom: .8rem; }
.acciones { display: flex; gap: .4rem; flex-wrap: wrap; margin: .5rem 0; }
.acciones.wrap { margin-top: .3rem; }
.regcard { border: 1px solid oklch(0.92 0.02 85); border-radius: 10px; padding: .8rem 1rem; margin-bottom: .7rem; background: #fff; }
.regmeta { display: flex; gap: .6rem; align-items: baseline; flex-wrap: wrap; margin-bottom: .3rem; }
.badge2 { font-size: .68rem; border-radius: 999px; padding: .1rem .55rem; background: oklch(0.94 0.02 85); }
.badge2.estado-finalizado { background: #d1e7dd; color: #0f5132; }
.badge2.estado-borrador { background: #fff3cd; color: #664d03; }
.badge2.estado-anulado { background: #f8d7da; color: #842029; }
.adendas { border-left: 3px solid oklch(0.7 0.1 78); padding-left: .6rem; margin: .4rem 0; }
.adenda { color: oklch(0.4 0.06 160); }
.resp { margin: .3rem 0; padding-left: 1.2rem; font-size: .82rem; }
.histres { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: .6rem; margin: .8rem 0; }
.histcard { display: flex; flex-direction: column; gap:.2rem; background: oklch(0.97 0.008 140); border: 1px solid oklch(0.92 0.02 85); border-radius: 10px; padding: .8rem; }
.histcard strong { font-size: 1.4rem; color: oklch(0.35 0.07 220); }
.histcard span { font-size: .75rem; color: oklch(0.45 0.03 225); }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: .3rem 1.5rem; }
.grid2 p { margin: .2rem 0; font-size: .88rem; }
.frow { display: flex; flex-direction: column; gap: .2rem; margin: .5rem 0; }
.frow label { font-size: .78rem; font-weight: 600; color: oklch(0.4 0.05 225); }
input, select, textarea { padding: .5rem .6rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; font-size: .85rem; }
textarea { width: 100%; box-sizing: border-box; }
.formcard { background: oklch(0.98 0.008 140); border: 1px solid oklch(0.92 0.02 85); border-radius: 10px; padding: .9rem; margin-top: .8rem; }
.overlay { position: fixed; inset: 0; background: rgba(20,25,35,.45); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 1rem; }
.chk-grid { display: flex; flex-direction: column; gap: .3rem; padding: .3rem 0; }
.chk { display: flex; align-items: center; gap: .45rem; font-weight: 400 !important; font-size: .85rem !important; cursor: pointer; }
.chk input { width: auto; }
.otro-in { margin-top: .3rem; }
.puntaje-line { background: oklch(0.95 0.03 218); border-radius: 8px; padding: .45rem .7rem; }
.modal { background: #fff; border-radius: 14px; padding: 1.4rem; max-width: 640px; width: 100%; max-height: 88vh; overflow-y: auto; box-shadow: 0 10px 40px rgba(0,0,0,.25); }
.selpac select { width: 100%; padding: .6rem; font-size: .9rem; }
table { width: 100%; border-collapse: collapse; font-size: .82rem; }
th, td { text-align: left; padding: .45rem .4rem; border-bottom: 1px solid oklch(0.93 0.025 140); }
.audit-chip { font-size: .7rem; background: oklch(0.94 0.02 85); border-radius: 999px; padding: .1rem .5rem; }
button { padding:.5rem .9rem; border: 0; border-radius: 8px; background: oklch(0.42 0.068 218); color: #f2eee2; font-weight: 600; cursor: pointer; font-size: .82rem; }
button.mini { padding:.3rem .7rem; font-size:.78rem; }
button.ghost, .secbtn.ghost { background: transparent; color: oklch(0.4 0.05 225); border: 1px solid oklch(0.7 0.05 225); }
.vtabs button.ghost, header button.ghost { color: inherit; }
button:disabled { opacity: .6; cursor: default; }
</style>
