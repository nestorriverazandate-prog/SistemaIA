<script>
 import { onMount } from 'svelte';
 import { api, getToken, setToken } from '$lib/api';

 let perfil = $state(null);
 let loading = $state(true);
 let grupos = $state([]);
 let error = $state('');
 let msgOk = $state('');
 let tab = $state('panel');
 let selId = $state('');

 // Notificaciones
 let notif = $state([]);

 // Encuestas (existente)
 let encuestas = $state([]);
 let encPreguntas = $state([]);
 let encNiveles = $state({});
 let encForm = $state({});
 let encComentario = $state('');
 let encContacto = $state(false);
 let encMsg = $state('');
 let encAbierta = $state(null);

 // Pagos (existente)
 let cuentasPago = $state([]);
 let comprobantes = $state([]);
 let compForm = $state({ paciente_id: '', monto: '', fecha_deposito: new Date().toISOString().slice(0, 10), metodo: 'transferencia', referencia: '' });
 let compArchivo = $state(null);
 let compEnviando = $state(false);
 let compMsg = $state('');
 let compErr = $state('');
 let copiado = $state('');
 let famForm = $state({ nombre: '', telefono: '' });
 let famMsg = $state('');
 let famErr = $state('');
 let famSaving = $state(false);

 // Solicitudes de cuidado / reportes
 let solicitudes = $state([]);
 let solForm = $state({ paciente_id: '', jornada: 'diurna', fecha_inicio: new Date().toISOString().slice(0, 10), frecuencia: 'semanal', necesidades: '' });
 let solMsg = $state('');
 let solErr = $state('');
 let solSaving = $state(false);

 // Emergencias
 let emergencias = $state([]);
 let emForm = $state({ paciente_id: '', contacto_respaldo: '' });
 let emMsg = $state('');
 let emErr = $state('');
 let emBusy = $state(false);

 // Expediente ECE (detalle bajo demanda)
 let eceData = $state({});
 let eceLoading = $state({});

 const TABS = [
  ['panel', 'Panel'], ['visitas', 'Visitas'], ['expediente', 'Expediente'], ['evolucion', 'Evolución'],
  ['mensajes', 'Mensajes'], ['agenda', 'Agenda'], ['pagos', 'Pagos'], ['encuestas', 'Encuestas'],
  ['documentos', 'Documentos'], ['emergencias', 'Emergencias']
 ];

 const sel = $derived(grupos.find((g) => g.paciente.id === selId) || grupos[0] || null);
 const noLeidas = $derived(notif.filter((n) => !n.leida).length);

 const INST_LABELS = {
  barthel: 'Barthel (actividades básicas)', lawton: 'Lawton (actividades instrumentales)', mmse: 'Mini-Mental (cognición)',
  mna: 'MNA (nutrición)', gds: 'GDS (depresión)', tug: 'TUG (marcha y equilibrio)', caidas: 'Riesgo de caídas',
  red_apoyo: 'Red de apoyo social', zarit: 'Zarit (carga del cuidador)'
 };

 function copiar(txt, cual) {
  navigator.clipboard?.writeText(txt).then(() => { copiado = cual; setTimeout(() => (copiado = ''), 1500); });
 }
 function onCompArchivo(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) { compErr = 'El archivo no debe superar 8 MB'; return; }
  const rd = new FileReader();
  rd.onload = () => (compArchivo = rd.result);
  rd.readAsDataURL(f);
 }
 async function enviarComprobante() {
  compErr = ''; compMsg = '';
  if (!compForm.paciente_id || !Number(compForm.monto) || !compForm.referencia.trim()) {
   compErr = 'Completa paciente, monto y referencia de la operación'; return;
  }
  compEnviando = true;
  try {
   await api.enviarComprobante({ ...compForm, monto: Number(compForm.monto), comprobante: compArchivo });
   compMsg = 'Tu comprobante ha sido enviado correctamente. Nuestro equipo administrativo verificará tu pago y recibirás una notificación cuando haya sido validado.';
   compForm = { paciente_id: '', monto: '', fecha_deposito: new Date().toISOString().slice(0, 10), metodo: 'transferencia', referencia: '' };
   compArchivo = null;
   const cr = await api.comprobantes();
   comprobantes = cr.comprobantes || [];
   await cargar();
  } catch (e) { compErr = e.message; }
  finally { compEnviando = false; }
 }
 async function verComp(c) {
  try { const r = await api.comprobanteUrl(c.id); window.open(r.url, '_blank'); }
  catch (e) { compErr = e.message; }
 }
 function estadoComp(e) { return e === 'aprobado' ? 'Aprobado' : e === 'rechazado' ? 'Rechazado' : 'Pendiente de revisión'; }

 async function responderEncuesta(e) {
  encMsg = '';
  const faltan = encPreguntas.filter((p) => !encForm[e.id]?.[p.k]);
  if (faltan.length) { encMsg = 'Responde todas las preguntas'; return; }
  try {
   await api.responderEncuestaPeriodo(e.id, { respuestas: encForm[e.id], comentario: encComentario, solicitar_contacto: encContacto });
   encMsg = 'Encuesta enviada. ¡Gracias por tu opinión!';
   encAbierta = null;
   const er = await api.encuestasPeriodo();
   encuestas = er.encuestas || [];
  } catch (err) { encMsg = err.message; }
 }

 async function guardarMisDatos() {
  famErr = ''; famMsg = '';
  famSaving = true;
  try {
   const { perfil: p } = await api.actualizarPerfil(perfil.id, famForm);
   perfil = { ...perfil, ...p };
   famMsg = 'Datos actualizados';
  } catch (e) { famErr = e.message; }
  finally { famSaving = false; }
 }

 function fmtFecha(f) { return f ? new Date(f.length === 10 ? f + 'T12:00:00' : f).toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—'; }
 function fmtFechaHora(f) { return f ? new Date(f).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
 function fmtHora(f) { return f ? new Date(f).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '—'; }
 function durMin(v) {
  if (!v?.llegada_at || !v?.salida_at) return null;
  return Math.max(0, Math.round((new Date(v.salida_at) - new Date(v.llegada_at)) / 60000));
 }
 function checkinLabel(v) {
  if (v.checkin_source === 'qr') return 'Check-in QR';
  if (v.checkin_source === 'gps') return 'Check-in GPS';
  if (v.llegada_at) return 'Registro manual';
  return '—';
 }
 function estadoVisita(v) {
  return { programada: 'Programada', en_curso: 'En curso', finalizada: 'Realizada', cancelada: 'Cancelada', no_show: 'No se presentó' }[v.estado] || v.estado;
 }

 // ---- Notificaciones ----
 async function cargarNotif() {
  try { const r = await api.notificaciones(); notif = r.notificaciones || []; } catch {}
 }
 async function leerNotif(n) {
  if (!n.leida) { await api.leerNotificacion(n.id).catch(() => {}); n.leida = true; notif = [...notif]; }
 }
 async function leerTodasNotif() { await api.leerTodas().catch(() => {}); notif = notif.map((n) => ({ ...n, leida: true })); }

 // ---- Carga general ----
 async function cargar() {
  try {
   const r = await api.misFamiliares();
   grupos = r.pacientes || [];
   if (!selId && grupos.length) selId = grupos[0].paciente.id;
   try {
    const er = await api.encuestasPeriodo();
    encuestas = er.encuestas || [];
    encPreguntas = er.preguntas || [];
    encNiveles = er.niveles || {};
   } catch {}
   try {
    const pr = await api.misPagos();
    cuentasPago = pr.cuentas || [];
   } catch {}
   try {
    const cr = await api.comprobantes();
    comprobantes = cr.comprobantes || [];
   } catch {}
   try {
    const sr = await api.solicitudesCuidado();
    solicitudes = sr.solicitudes || [];
   } catch {}
   cargarNotif();
  } catch (e) { error = e.message; }
 }

 // ---- Expediente ECE (solo lectura) ----
 async function cargarEce() {
  const id = sel?.paciente?.id;
  if (!id || eceData[id] || eceLoading[id]) return;
  eceLoading[id] = true;
  try { eceData[id] = await api.eceExpediente(id); }
  catch (e) { eceData[id] = { error: e.message }; }
  finally { eceLoading[id] = false; }
 }
 async function descargarDocEce(docId) {
  try { await api.ecePdf(docId); } catch (e) { error = e.message; }
 }

 // ---- Solicitudes ----
 async function enviarSolicitud() {
  solErr = ''; solMsg = '';
  if (!solForm.paciente_id || !solForm.fecha_inicio) { solErr = 'Selecciona el adulto mayor y la fecha de inicio'; return; }
  solSaving = true;
  try {
   await api.crearSolicitudCuidado({ ...solForm, necesidades: solForm.necesidades || null });
   solMsg = 'Solicitud enviada. El directivo la revisará y te contactará con una cotización.';
   solForm = { paciente_id: '', jornada: 'diurna', fecha_inicio: new Date().toISOString().slice(0, 10), frecuencia: 'semanal', necesidades: '' };
   const sr = await api.solicitudesCuidado();
   solicitudes = sr.solicitudes || [];
  } catch (e) { solErr = e.message; }
  finally { solSaving = false; }
 }
 function estadoSolicitud(e) {
  return { pendiente: 'Pendiente', en_revision: 'En revisión', cotizada: 'Cotizada', autorizada: 'Autorizada', rechazada: 'Rechazada', cancelada: 'Cancelada' }[e] || e;
 }

 // ---- Emergencias ----
 async function cargarEmergencias() {
  try { const r = await api.raw('/api/emergencias'); emergencias = r.emergencias || []; } catch {}
 }
 async function reportarEmergencia() {
  emErr = ''; emMsg = '';
  if (!emForm.paciente_id) { emErr = 'Selecciona el adulto mayor'; return; }
  if (!confirm('¿Confirmas que deseas reportar una emergencia? El directivo será notificado de inmediato.')) return;
  emBusy = true;
  try {
   const r = await api.raw('/api/emergencias', { method: 'POST', body: JSON.stringify({ paciente_id: emForm.paciente_id, contacto_respaldo: emForm.contacto_respaldo || perfil?.telefono || null }) });
   emMsg = 'Emergencia reportada. El directivo fue notificado y te contactará a la brevedad.';
   emForm = { paciente_id: '', contacto_respaldo: '' };
   await cargarEmergencias();
  } catch (e) { emErr = e.message; }
  finally { emBusy = false; }
 }

 // ---- Impresión ----
 function imprimirReporte(g) {
  const p = g.paciente;
  const w = window.open('', '_blank', 'width=900,height=700');
  const visitas = g.historial_visitas.map((v) => `<tr><td>${fmtFecha(v.fecha)}</td><td>${v.hora_programada || '—'}</td><td>${v.llegada_at ? fmtHora(v.llegada_at) : '—'}</td><td>${v.salida_at ? fmtHora(v.salida_at) : '—'}</td><td>${durMin(v) != null ? durMin(v) + ' min' : '—'}</td><td>${estadoVisita(v)}</td></tr>`).join('');
  const notas = g.notas.map((n) => `<div class="nota"><h4>${fmtFechaHora(n.created_at)}${n.especialidad ? ' · ' + n.especialidad : ''}</h4>
   ${n.actividades ? `<p><b>Actividades:</b> ${n.actividades}</p>` : ''}
   ${n.evolucion ? `<p><b>Evolución:</b> ${n.evolucion}</p>` : ''}
   ${n.observaciones ? `<p><b>Observaciones:</b> ${n.observaciones}</p>` : ''}
   ${n.recomendaciones ? `<p><b>Recomendaciones:</b> ${n.recomendaciones}</p>` : ''}</div>`).join('');
  w.document.write(`<html><head><title>Reporte — ${p.nombre} ${p.apellido}</title><style>
   body{font-family:Georgia,serif;max-width:800px;margin:24px auto;padding:0 16px;color:#222}
   .logo{height:56px}.brand{display:flex;align-items:center;gap:12px;border-bottom:3px solid #c9a227;padding-bottom:10px}
   h1{font-size:1.1rem;margin:0;color:#234}.ag{font-size:.65rem;letter-spacing:.12em;text-transform:uppercase;color:#8a6d1f;font-weight:700}
   .pac{display:flex;gap:14px;margin:14px 0;align-items:center}
   .pac img{width:90px;height:90px;border-radius:50%;object-fit:cover;border:2px solid #c9a227}
   table{width:100%;border-collapse:collapse;font-size:.82rem;margin:10px 0}
   th,td{border:1px solid #ccc;padding:5px 8px;text-align:left}th{background:#f4f1e8}
   .nota{border:1px solid #ddd;border-radius:8px;padding:10px;margin:8px 0;background:#faf9f5}
   .nota h4{margin:0 0 5px;font-size:.85rem;color:#234}.nota p{margin:3px 0;font-size:.8rem}
   .footer{margin-top:20px;font-size:.7rem;color:#777;border-top:1px solid #ccc;padding-top:8px}
   @media print{body{margin:0}}
  </style></head><body>
  <div class="brand"><img class="logo" src="${window.location.origin}/logo.png"/><div><h1>Agencia Gerontológica Integral</h1><div class="ag">Reporte de seguimiento</div></div></div>
  <div class="pac">
   ${p.foto_url ? `<img src="${p.foto_url}" alt=""/>` : ''}
   <div><h2 style="margin:0">${p.nombre} ${p.apellido}</h2>
   <p>${p.cedula ? p.cedula + ' años · ' : ''}${p.direccion || ''}<br/>${p.telefono || ''}</p></div>
  </div>
  <p><b>Paquete:</b> ${g.paquete?.nombre || p.tipo_servicio || '—'} — $${Number(g.paquete?.precio || 0).toFixed(2)}/mes<br/>
  <b>Servicios:</b> ${g.paquete?.servicios || g.paquete?.descripcion || '—'}</p>
  <h3>Próximas visitas</h3>
  <table><tr><th>Fecha</th><th>Hora</th><th>Estado</th></tr>${g.proximas_visitas.map((v) => `<tr><td>${fmtFecha(v.fecha)}</td><td>${v.hora_programada || '—'}</td><td>${estadoVisita(v)}</td></tr>`).join('') || '<tr><td colspan="3">Sin visitas programadas</td></tr>'}</table>
  <h3>Historial de visitas realizadas</h3>
  <table><tr><th>Fecha</th><th>Hora</th><th>Entrada</th><th>Salida</th><th>Duración</th><th>Estado</th></tr>${visitas || '<tr><td colspan="6">Sin visitas realizadas</td></tr>'}</table>
  <h3>Reportes de evolución</h3>
  ${notas || '<p>Sin información registrada</p>'}
  <div class="footer">Documento generado por la plataforma — ${new Date().toLocaleString('es-MX')}</div>
  <script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script>
  </body></html>`);
  w.document.close();
 }

 function imprimirCredencial() {
  const w = window.open('', '_blank', 'width=640,height=820');
  const nombre = perfil?.nombre || perfil?.email || 'Familiar';
  w.document.write(`<html><head><title>Credencial familiar</title><style>
   body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f4f1e8}
   .cred{width:340px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.18)}
   .cred-top{background:#234;height:14px}.cred-body{padding:20px;text-align:center}
   .logo{height:54px}.agencia{font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:#8a6d1f;font-weight:700}
   .cred-foto{width:100px;height:100px;border-radius:50%;background:#234;color:#fff;display:flex;align-items:center;justify-content:center;font-size:2rem;margin:10px auto;border:3px solid #c9a227}
   .nombre{font-size:1.15rem;font-weight:700;color:#222;margin:8px 0 2px}
   .rol{font-size:.8rem;color:#555}
   .datos{font-size:.72rem;color:#444;text-align:left;background:#faf8f0;border-radius:10px;padding:10px 12px;line-height:1.7;margin-top:10px}
   .datos b{color:#234}
   .cred-bot{background:#234;color:#f2eee2;font-size:.62rem;padding:8px;text-align:center;letter-spacing:.08em}
   @media print{body{background:#fff}.cred{box-shadow:none}}
  </style></head><body>
  <div class="cred"><div class="cred-top"></div><div class="cred-body">
   <img class="logo" src="${window.location.origin}/logo.png"/>
   <div class="agencia">Agencia Gerontológica Integral</div>
   <div class="cred-foto"></div>
   <div class="nombre">${nombre}</div>
   <div class="rol">Familiar responsable</div>
   <div class="datos">
    <b>Nombre:</b> ${nombre}<br/>
    <b>Correo:</b> ${perfil?.email || '—'}<br/>
    <b>Adultos mayores vinculados:</b> ${grupos.length}<br/>
    <b>Vigencia:</b> ${perfil?.estado === 'aprobado' ? 'Cuenta activa' : 'Pendiente'}
   </div>
  </div><div class="cred-bot">CREDENCIAL DE FAMILIAR RESPONSABLE</div></div>
  <script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script>
  </body></html>`);
  w.document.close();
 }

 function imprimirRecibo(cuenta, pago) {
  const w = window.open('', '_blank', 'width=640,height=760');
  w.document.write(`<html><head><title>Recibo ${pago.recibo_folio || ''}</title><style>
   body{font-family:Georgia,serif;max-width:560px;margin:32px auto;padding:0 20px;color:#222}
   .head{text-align:center;border-bottom:3px solid #c9a227;padding-bottom:12px}
   .head h1{font-size:1.15rem;margin:0;color:#234}.head p{margin:4px 0 0;font-size:.75rem;color:#666}
   .logo{height:52px}
   .recibo{border:2px dashed #c9a227;border-radius:12px;padding:18px;margin:18px 0}
   table{width:100%;border-collapse:collapse;font-size:.85rem}td{padding:6px 4px;border-bottom:1px solid #eee}
   .total{font-size:1.05rem;font-weight:700;color:#14663f}
   .folio{text-align:center;font-size:.72rem;color:#8a6d1f;letter-spacing:.1em;margin-top:10px}
   .foot{text-align:center;font-size:.68rem;color:#888;margin-top:18px}
   @media print{body{margin:0}}
  </style></head><body>
  <div class="head"><img class="logo" src="${window.location.origin}/logo.png"/><h1>Agencia Gerontológica Integral</h1><p>Recibo de pago oficial</p></div>
  <div class="recibo">
   <table>
    <tr><td><b>Paciente:</b></td><td>${cuenta.paciente.nombre}</td></tr>
    <tr><td><b>Paquete:</b></td><td>${cuenta.paquete || '—'}</td></tr>
    <tr><td><b>Fecha de pago:</b></td><td>${fmtFecha(pago.fecha)}</td></tr>
    <tr><td><b>Monto:</b></td><td class="total">$${Number(pago.monto).toFixed(2)}</td></tr>
    <tr><td><b>Método:</b></td><td>${pago.metodo || '—'}</td></tr>
    <tr><td><b>Periodo:</b></td><td>${pago.periodo || '—'}</td></tr>
    ${pago.comprobante_ref ? `<tr><td><b>Referencia:</b></td><td>${pago.comprobante_ref}</td></tr>` : ''}
   </table>
   <div class="folio">FOLIO ${pago.recibo_folio || '—'} · ${pago.registrado_por ? 'Registró: ' + pago.registrado_por : ''}</div>
  </div>
  <div class="foot">Documento generado por la plataforma AGI · ${new Date().toLocaleString('es-MX')}</div>
  <script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script>
  </body></html>`);
  w.document.close();
 }

 function personalSel(g) {
  const nombres = [...new Set((g.historial_visitas || []).concat(g.proximas_visitas || []).map((v) => v.perfiles?.nombre).filter(Boolean))];
  return nombres.slice(0, 2).join(', ') || null;
 }

 // ---- Series para gráficas de evolución ----
 function seriesDe(g) {
  if (!g) return [];
  const series = {};
  const push = (key, label, fecha, puntaje) => {
   const n = Number(puntaje);
   if (puntaje == null || isNaN(n) || !fecha) return;
   (series[key] ||= { key, label, puntos: [] }).puntos.push({ fecha, puntaje: n });
  };
  for (const v of g.valoraciones || []) push('v:' + v.escala, v.escala || 'Valoración', v.fecha, v.puntaje);
  for (const v of g.ece_valoraciones || []) push('e:' + v.instrumento, INST_LABELS[v.instrumento] || v.instrumento || 'Valoración', v.fecha, v.puntaje_total);
  return Object.values(series)
   .map((s) => {
    const pts = s.puntos.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    return { ...s, pts, ultimo: pts[pts.length - 1], n: pts.length };
   })
   .filter((s) => s.n >= 2);
 }
 function puntosSvg(s) {
  const vals = s.pts.map((p) => p.puntaje);
  const min = Math.min(...vals), max = Math.max(...vals);
  const rango = max - min || 1;
  const W = 300, H = 90, pad = 8;
  return s.pts.map((p, i) => {
   const x = pad + (i / (s.pts.length - 1)) * (W - pad * 2);
   const y = H - pad - ((p.puntaje - min) / rango) * (H - pad * 2);
   return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
 }

 $effect(() => {
  if (tab === 'expediente' || tab === 'documentos') cargarEce();
  if (tab === 'emergencias') cargarEmergencias();
 });

 onMount(async () => {
  if (!getToken()) { loading = false; return; }
  try {
   const { user: me } = await api.me();
   perfil = me.perfil;
   if (perfil?.rol !== 'familiar' && perfil?.rol !== 'admin') { loading = false; return; }
   famForm.nombre = perfil?.nombre || '';
   famForm.telefono = perfil?.telefono || '';
   emForm.contacto_respaldo = perfil?.telefono || '';
   await cargar();
  } catch { setToken(null); }
  finally { loading = false; }
 });
 function logout() { setToken(null); window.location.href = '/'; }
</script>

<svelte:head><title>Portal familiar — Agencia Gerontológica</title></svelte:head>

{#if loading}
 <main class="card center"><p>Cargando…</p></main>
{:else if !perfil || !['familiar', 'admin'].includes(perfil.rol)}
 <main class="card center"><h1>Acceso restringido</h1><p class="muted">Esta sección es para familiares responsables.</p><a class="ghost link" href="/">Volver</a></main>
{:else}
<header>
 <a class="brand" href="/">
  <img src="/logo.png" alt="Agencia Gerontológica Integral" />
  <div class="brand-text">
   <span class="agency">Agencia Gerontológica Integral</span>
   <h1>Portal familiar</h1>
  </div>
 </a>
 <div>
  <span class="badge">{perfil.email} · Familiar</span>
  <a class="mini ghost" href="/mensajeria" style="text-decoration:none"> Mensajes</a>
  <button class="mini ghost" onclick={imprimirCredencial}> Credencial</button>
  <button class="ghost" onclick={logout}>Salir</button>
 </div>
</header>

<nav class="tabs">
 {#each TABS as [k, lbl]}
  <button class:active={tab === k} onclick={() => tab = k}>
   {lbl}{#if k === 'panel' && noLeidas}<span class="notif-dot">{noLeidas}</span>{/if}
  </button>
 {/each}
</nav>

<main class="layout">
 {#if error}<p class="error">{error}</p>{/if}
 {#if msgOk}<p class="ok">{msgOk}</p>{/if}

 {#if !grupos.length}
  <section class="card center">
   <h2>Bienvenido, {perfil?.nombre || 'familiar'}</h2>
   <p class="muted">Aún no tienes adultos mayores vinculados. El directivo debe autorizar la vinculación con tu cuenta.</p>
   <p class="muted small">Mientras tanto puedes revisar tus datos personales, enviar mensajes a la administración y consultar las encuestas.</p>
  </section>
 {/if}

 <!-- ============ PANEL ============ -->
 {#if tab === 'panel'}
  {#if grupos.length}
   <div class="pac-grid">
    {#each grupos as g (g.paciente.id)}
     <button class="pac-card" class:sel={sel?.paciente.id === g.paciente.id} onclick={() => { selId = g.paciente.id; tab = 'visitas'; }}>
      {#if g.paciente.foto_url}<img class="pac-foto" src={g.paciente.foto_url} alt="" />{:else}<div class="pac-foto vacio">{(g.paciente.nombre || '?').charAt(0)}</div>{/if}
      <div class="pac-info">
       <strong>{g.paciente.nombre} {g.paciente.apellido}</strong>
       <span class="pac-meta">
        {g.paquete?.nombre || g.paciente.tipo_servicio || 'Sin paquete'}
        {#if g.proximas_visitas[0]} · Próxima: {fmtFecha(g.proximas_visitas[0].fecha)}{/if}
       </span>
       <span class="estado">{g.historial_visitas.length} visitas realizadas</span>
      </div>
     </button>
    {/each}
   </div>
  {/if}

  {#if sel}
   <section class="card">
    <div class="panel-head">
     {#if sel.paciente.foto_url}<img class="panel-foto" src={sel.paciente.foto_url} alt="" />{:else}<div class="panel-foto vacio">{(sel.paciente.nombre || '?').charAt(0)}</div>{/if}
     <div>
      <h2 style="margin:0">{sel.paciente.nombre} {sel.paciente.apellido}</h2>
      <p class="muted small">{sel.paciente.cedula ? sel.paciente.cedula + ' años · ' : ''}{sel.paciente.direccion || '—'} · {sel.paciente.telefono || '—'}</p>
     </div>
     <div class="panel-badges">
      <span class="estado ok">{sel.paciente.estado || 'activo'}</span>
      {#if sel.proximas_visitas[0]}<span class="estado">Próxima visita: {fmtFecha(sel.proximas_visitas[0].fecha)}</span>{/if}
     </div>
    </div>
    <div class="kpis">
     <div class="kpi"><span class="muted small">Servicio</span><strong>{sel.paquete?.nombre || sel.paciente.tipo_servicio || '—'}</strong><span class="muted tiny">${Number(sel.paquete?.precio || 0).toFixed(2)}/mes</span></div>
     <div class="kpi"><span class="muted small">Personal asignado</span><strong>{personalSel(sel) || '—'}</strong></div>
     <div class="kpi"><span class="muted small">Próxima visita</span><strong>{sel.proximas_visitas[0] ? fmtFecha(sel.proximas_visitas[0].fecha) + (sel.proximas_visitas[0].hora_programada ? ' ' + sel.proximas_visitas[0].hora_programada : '') : 'Sin programar'}</strong></div>
     <div class="kpi"><span class="muted small">Última visita</span><strong>{sel.historial_visitas[0] ? fmtFecha(sel.historial_visitas[0].fecha) : 'Sin registros'}</strong></div>
    </div>
    {#if sel.notas[0]}
     <p class="muted small"><strong>Última nota de evolución:</strong> {sel.notas[0].evolucion || sel.notas[0].actividades || sel.notas[0].observaciones || '—'} <span class="muted">({fmtFechaHora(sel.notas[0].created_at)})</span></p>
    {/if}
   </section>
  {/if}

  <section class="card">
   <h2>Notificaciones recientes {#if noLeidas}<span class="badge-warn">{noLeidas} sin leer</span>{/if}</h2>
   {#if notif.length}
    <button class="mini ghost" onclick={leerTodasNotif}>Marcar todas como leídas</button>
    <div class="notif-list">
     {#each notif.slice(0, 8) as n (n.id)}
      <button class="notif-item" class:no-leida={!n.leida} onclick={() => leerNotif(n)}>
       <span class="notif-msg">{n.mensaje}</span>
       <span class="muted tiny">{fmtFechaHora(n.created_at)}</span>
      </button>
     {/each}
    </div>
   {:else}<p class="muted">Sin notificaciones por ahora.</p>{/if}
  </section>
 {/if}

 <!-- ============ VISITAS ============ -->
 {#if tab === 'visitas'}
  {#if !sel}<section class="card center"><p class="muted">Selecciona un adulto mayor para ver sus visitas.</p></section>
  {:else}
   <section class="card">
    <h2>Visitas de {sel.paciente.nombre} {sel.paciente.apellido}</h2>
    <h4>Próximas visitas</h4>
    {#if sel.proximas_visitas.length}
     <table><thead><tr><th>Fecha</th><th>Hora</th><th>Duración est.</th><th>Estado</th><th>Personal</th></tr></thead><tbody>
     {#each sel.proximas_visitas as v (v.id)}
      <tr><td>{fmtFecha(v.fecha)}</td><td>{v.hora_programada || '—'}</td><td>{v.duracion_estimada_min || 60} min</td><td>{estadoVisita(v)}</td><td>{v.perfiles?.nombre || 'Por asignar'}{v.perfiles?.profesion ? ' · ' + v.perfiles.profesion : ''}</td></tr>
     {/each}
     </tbody></table>
    {:else}<p class="muted">Sin visitas programadas.</p>{/if}

    <h4>Historial de visitas realizadas</h4>
    {#if sel.historial_visitas.length}
     {#each sel.historial_visitas as v (v.id)}
      {@const dm = durMin(v)}
      <div class="visita-card">
       <div class="regmeta">
        <strong>{fmtFecha(v.fecha)}</strong>
        <span class="muted">{v.hora_programada || '—'}{v.disciplina ? ' · ' + v.disciplina : ''}</span>
        <span class="estado" class:ok={v.estado === 'finalizada'}>{estadoVisita(v)}</span>
       </div>
       <div class="visita-times">
        <span><b>Entrada:</b> {v.llegada_at ? fmtHora(v.llegada_at) : '—'} <em class="muted tiny">({checkinLabel(v)})</em></span>
        <span><b>Salida:</b> {v.salida_at ? fmtHora(v.salida_at) : '—'}</span>
        <span><b>Duración:</b> {dm != null ? dm + ' min' : '—'}</span>
        <span><b>Atendió:</b> {v.perfiles?.nombre || '—'}{v.perfiles?.profesion ? ' (' + v.perfiles.profesion + ')' : ''}</span>
       </div>
       {#each sel.notas.filter((n) => n.visita_id === v.id) as n (n.id)}
        <div class="nota-mini">
         <strong class="small">{n.especialidad || 'Nota de atención'} · {fmtFechaHora(n.created_at)}</strong>
         {#if n.actividades}<p class="small"><b>Actividades:</b> {n.actividades}</p>{/if}
         {#if n.evolucion}<p class="small"><b>Evolución:</b> {n.evolucion}</p>{/if}
         {#if n.observaciones}<p class="small"><b>Observaciones:</b> {n.observaciones}</p>{/if}
         {#if n.recomendaciones}<p class="small"><b>Recomendaciones:</b> {n.recomendaciones}</p>{/if}
        </div>
       {/each}
      </div>
     {/each}
    {:else}<p class="muted">Sin visitas realizadas.</p>{/if}
    <p class="muted small">Las entradas y salidas se registran automáticamente por QR o GPS del profesional. Las notas y evidencias fotográficas autorizadas aparecen en cada visita.</p>
   </section>
  {/if}
 {/if}

 <!-- ============ EXPEDIENTE GERONTOLÓGICO ============ -->
 {#if tab === 'expediente'}
  {#if !sel}<section class="card center"><p class="muted">Selecciona un adulto mayor.</p></section>
  {:else}
   {@const ece = eceData[sel.paciente.id]}
   {#if eceLoading[sel.paciente.id] && !ece}<section class="card"><p class="muted">Cargando expediente…</p></section>
   {:else if ece?.error}<section class="card"><p class="error">{ece.error}</p></section>
   {:else if ece}
    <section class="card">
     <h2>Expediente gerontológico — {sel.paciente.nombre} {sel.paciente.apellido}</h2>
     <p class="muted small">Vista de solo lectura. Los registros profesionales son elaborados y firmados por el personal de salud; tú no puedes modificarlos.</p>

     <h4>Datos generales</h4>
     <p class="small">Nacimiento: {fmtFecha(sel.paciente.fecha_nacimiento)} · Sexo: {sel.paciente.sexo || '—'} · CURP: {sel.paciente.curp || '—'} · Grupo sanguíneo: {sel.paciente.grupo_sanguineo || '—'}<br/>
     Alergias: {sel.paciente.alergias || 'No registradas'}</p>

     <h4>Valoraciones e instrumentos ({ece.valoraciones?.length || 0})</h4>
     {#if ece.valoraciones?.length}
      <table><thead><tr><th>Instrumento</th><th>Fecha</th><th>Puntaje</th><th>Interpretación</th><th>Estado</th></tr></thead><tbody>
      {#each ece.valoraciones as v (v.id)}
       <tr><td>{INST_LABELS[v.instrumento] || v.instrumento}</td><td>{fmtFecha(v.fecha)}</td><td>{v.puntaje_total ?? '—'}</td><td class="muted small">{v.interpretacion || '—'}</td><td>{v.estado}</td></tr>
      {/each}
      </tbody></table>
     {:else}<p class="muted">Sin valoraciones registradas.</p>{/if}

     <h4>Planes de atención ({ece.planes?.length || 0})</h4>
     {#each ece.planes || [] as p (p.id)}
      <div class="regcard">
       <div class="regmeta"><strong>{p.titulo}</strong><span class="muted">v{p.version}</span></div>
       {#if (p.objetivos || []).length}<p class="small"><b>Objetivos:</b></p><ul class="small">{#each p.objetivos as o}<li>{o.descripcion}</li>{/each}</ul>{/if}
       {#if (p.intervenciones || []).length}<p class="small"><b>Intervenciones:</b></p><ul class="small">{#each p.intervenciones as i}<li>{i.accion}{i.frecuencia ? ' (' + i.frecuencia + ')' : ''}</li>{/each}</ul>{/if}
      </div>
     {:else}<p class="muted">Sin plan de atención vigente.</p>{/each}

     <h4>Registros clínicos ({ece.registros?.filter((r) => r.estado !== 'anulado').length || 0})</h4>
     {#each (ece.registros || []).filter((r) => r.estado !== 'anulado').slice(0, 30) as r (r.id)}
      <div class="regcard">
       <div class="regmeta"><strong>{r.seccion}</strong><span class="muted">{fmtFechaHora(r.created_at)}</span><span class="badge2">{r.estado === 'finalizado' ? 'Firmado' : r.estado}</span></div>
       {#if r.resumen}<p class="small">{r.resumen}</p>{/if}
      </div>
     {/each}
    </section>
   {/if}
  {/if}
 {/if}

 <!-- ============ EVOLUCIÓN ============ -->
 {#if tab === 'evolucion'}
  {#if !sel}<section class="card center"><p class="muted">Selecciona un adulto mayor.</p></section>
  {:else}
   {@const series = seriesDe(sel)}
   <section class="card">
    <h2>Evolución de {sel.paciente.nombre} {sel.paciente.apellido}</h2>
    <p class="muted small">Resultados de valoraciones e instrumentos de evaluación a lo largo del tiempo. Solo se muestran mediciones finalizadas por el personal profesional.</p>
    {#if series.length}
     <div class="charts-grid">
      {#each series as s (s.key)}
       <div class="chart-card">
        <strong class="small">{s.label}</strong>
        <svg viewBox="0 0 300 90" class="spark" preserveAspectRatio="none">
         <polyline points={puntosSvg(s)} fill="none" stroke="oklch(0.42 0.068 218)" stroke-width="2.5" />
        </svg>
        <div class="chart-foot">
         <span class="muted tiny">{s.n} mediciones</span>
         <span class="small"><b>Último:</b> {s.ultimo.puntaje} ({fmtFecha(s.ultimo.fecha)})</span>
        </div>
       </div>
      {/each}
     </div>
    {:else}
     <p class="muted">Aún no hay mediciones suficientes para graficar. Las valoraciones aparecen conforme el equipo profesional las realiza.</p>
    {/if}

    <h4>Historial de mediciones</h4>
    {#if sel.valoraciones?.length || sel.ece_valoraciones?.length}
     <table><thead><tr><th>Fecha</th><th>Instrumento</th><th>Puntaje</th><th>Interpretación</th></tr></thead><tbody>
     {#each [...(sel.valoraciones || []).map((v) => ({ ...v, _k: 'v' + v.id, _inst: v.escala, _p: v.puntaje, _i: v.interpretacion })), ...(sel.ece_valoraciones || []).map((v) => ({ ...v, _k: 'e' + v.id, _inst: INST_LABELS[v.instrumento] || v.instrumento, _p: v.puntaje_total, _i: v.interpretacion }))].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))) as m (m._k)}
      <tr><td>{fmtFecha(m.fecha)}</td><td>{m._inst}</td><td>{m._p ?? '—'}</td><td class="muted small">{m._i || '—'}</td></tr>
     {/each}
     </tbody></table>
    {:else}<p class="muted">Sin mediciones registradas.</p>{/if}
   </section>
  {/if}
 {/if}

 <!-- ============ MENSAJES / SOLICITUDES ============ -->
 {#if tab === 'mensajes'}
  <section class="card">
   <h2>Chat con Dirección</h2>
   <p class="muted">Conversación directa con el directivo: envía mensajes, adjunta documentos y consulta el historial con confirmación de lectura.</p>
   <a class="btn-link" href="/mensajeria">Abrir mensajería →</a>
  </section>

  <section class="card">
   <h2>Solicitudes y reportes</h2>
   <p class="muted small">Solicita un cuidador adicional o reporta una necesidad de atención. El directivo revisará tu solicitud y te contactará con una cotización.</p>
   <form class="comp-form" onsubmit={(e) => { e.preventDefault(); enviarSolicitud(); }}>
    <div class="frow">
     <label>Adulto mayor *
      <select bind:value={solForm.paciente_id} required>
       <option value="">Selecciona…</option>
       {#each grupos as g (g.paciente.id)}<option value={g.paciente.id}>{g.paciente.nombre} {g.paciente.apellido}</option>{/each}
      </select>
     </label>
     <label>Jornada *
      <select bind:value={solForm.jornada}><option value="diurna">Diurna</option><option value="nocturna">Nocturna</option></select>
     </label>
     <label>Fecha de inicio *<input type="date" bind:value={solForm.fecha_inicio} required /></label>
     <label>Frecuencia
      <select bind:value={solForm.frecuencia}><option value="ocasional">Ocasional</option><option value="semanal">Semanal</option><option value="recurrente">Recurrente</option></select>
     </label>
    </div>
    <label class="grow">¿Qué cuidado se necesita? (opcional)<textarea bind:value={solForm.necesidades} rows="2" placeholder="Describe la necesidad: acompañamiento, aseo, medicación, vigilancia…"></textarea></label>
    {#if solErr}<p class="error small">{solErr}</p>{/if}
    {#if solMsg}<p class="ok small">{solMsg}</p>{/if}
    <button disabled={solSaving}>{solSaving ? 'Enviando…' : 'Enviar solicitud'}</button>
   </form>

   {#if solicitudes.length}
    <h3 class="sub-h">Mis solicitudes</h3>
    {#each solicitudes as s (s.id)}
     <div class="enc-item">
      <div class="enc-head">
       <strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong>
       <span class="muted small">{fmtFecha(s.fecha_inicio)} · {s.jornada === 'nocturna' ? 'Nocturna' : 'Diurna'} · {s.frecuencia}</span>
       <span class="estado" class:ok={s.estado === 'autorizada'} class:pend={['pendiente', 'en_revision', 'cotizada'].includes(s.estado)} class:rech={s.estado === 'rechazada'}>{estadoSolicitud(s.estado)}</span>
      </div>
      {#if s.cotizacion}<p class="small muted">Cotización: ${Number(s.cotizacion).toFixed(2)}{s.cotizacion_detalle ? ' — ' + s.cotizacion_detalle : ''}</p>{/if}
      {#if s.motivo}<p class="small muted">Motivo: {s.motivo}</p>{/if}
     </div>
    {/each}
   {/if}
  </section>
 {/if}

 <!-- ============ AGENDA ============ -->
 {#if tab === 'agenda'}
  {#if !sel}<section class="card center"><p class="muted">Selecciona un adulto mayor.</p></section>
  {:else}
   <section class="card">
    <h2>Agenda de {sel.paciente.nombre} {sel.paciente.apellido}</h2>
    <h4>Próximas visitas y citas</h4>
    {#if sel.proximas_visitas.length}
     <table><thead><tr><th>Fecha</th><th>Hora</th><th>Duración</th><th>Estado</th><th>Personal</th></tr></thead><tbody>
     {#each sel.proximas_visitas as v (v.id)}
      <tr><td>{fmtFecha(v.fecha)}</td><td>{v.hora_programada || '—'}</td><td>{v.duracion_estimada_min || 60} min</td><td>{estadoVisita(v)}</td><td>{v.perfiles?.nombre || 'Por asignar'}</td></tr>
     {/each}
     </tbody></table>
    {:else}<p class="muted">Sin visitas programadas próximamente.</p>{/if}

    <h4>Recordatorios</h4>
    {#if notif.filter((n) => ['recordatorio_visita', 'visita'].includes(n.tipo)).length}
     <div class="notif-list">
      {#each notif.filter((n) => ['recordatorio_visita', 'visita'].includes(n.tipo)).slice(0, 10) as n (n.id)}
       <div class="notif-item" class:no-leida={!n.leida}><span class="notif-msg">{n.mensaje}</span><span class="muted tiny">{fmtFechaHora(n.created_at)}</span></div>
      {/each}
     </div>
    {:else}<p class="muted">Sin recordatorios.</p>{/if}
    <p class="muted small">¿Necesitas cambiar un horario? Escribe a Dirección desde la pestaña Mensajes con la fecha y hora propuestas.</p>
   </section>
  {/if}
 {/if}

 <!-- ============ PAGOS ============ -->
 {#if tab === 'pagos'}
  <section class="card">
   <h2>Datos bancarios para realizar tu pago</h2>
   <div class="bank-card">
    <div class="bank-head">
     <div class="bank-logo">BBVA</div>
     <div>
      <strong>Datos bancarios para realizar tu pago</strong>
      <p class="muted small">Banco BBVA · Verifica los datos bancarios antes de realizar tu depósito o transferencia</p>
     </div>
    </div>
    <div class="bank-datos">
     <div class="bank-row"><span>Titular de la cuenta</span><b>NESTOR RIVERA ZANDATE</b><button class="mini ghost" onclick={() => copiar('NESTOR RIVERA ZANDATE', 'titular')}>{copiado === 'titular' ? 'Copiado' : 'Copiar'}</button></div>
     <div class="bank-row"><span>Número de tarjeta</span><b class="tarjeta">4152 3144 7451 1436</b><button class="mini ghost" onclick={() => copiar('4152 3144 7451 1436', 'tarjeta')}>{copiado === 'tarjeta' ? 'Copiado' : 'Copiar'}</button></div>
    </div>
   </div>

   <h3 class="sub-h">Registrar un pago</h3>
   <form class="comp-form" onsubmit={(e) => { e.preventDefault(); enviarComprobante(); }}>
    <div class="frow">
     <label>Adulto mayor *
      <select bind:value={compForm.paciente_id} required>
       <option value="">Selecciona…</option>
       {#each grupos as g (g.paciente.id)}<option value={g.paciente.id}>{g.paciente.nombre} {g.paciente.apellido}{g.paquete?.nombre ? ' · ' + g.paquete.nombre : ''}</option>{/each}
      </select>
     </label>
     <label>Cantidad depositada *<input type="number" step="0.01" min="0.01" bind:value={compForm.monto} required placeholder="0.00" /></label>
     <label>Fecha del depósito<input type="date" bind:value={compForm.fecha_deposito} required /></label>
    </div>
    <div class="frow">
     <label>Método de pago *
      <select bind:value={compForm.metodo} required><option value="transferencia">Transferencia</option><option value="deposito">Depósito bancario</option></select>
     </label>
     <label class="grow">Número de referencia o folio *<input bind:value={compForm.referencia} required maxlength="100" placeholder="Folio de la operación" /></label>
     <label>Comprobante (JPG, PNG o PDF)
      <input type="file" accept="image/*,application/pdf" onchange={onCompArchivo} />
      {#if compArchivo}<span class="ok small">Archivo adjunto ✓</span>{/if}
     </label>
    </div>
    {#if compErr}<p class="error small">{compErr}</p>{/if}
    {#if compMsg}<p class="ok small">{compMsg}</p>{/if}
    <button disabled={compEnviando}>{compEnviando ? 'Enviando…' : 'Enviar comprobante de pago'}</button>
   </form>

   {#if comprobantes.length}
    <h3 class="sub-h">Historial de comprobantes enviados</h3>
    <table><thead><tr><th>Fecha</th><th>Paciente</th><th>Monto</th><th>Método</th><th>Referencia</th><th>Estado</th><th></th></tr></thead><tbody>
     {#each comprobantes as c (c.id)}
      <tr>
       <td>{fmtFecha(c.created_at)}</td>
       <td>{c.pacientes?.nombre} {c.pacientes?.apellido}</td>
       <td>${Number(c.monto).toFixed(2)}</td>
       <td>{c.metodo === 'deposito' ? 'Depósito' : 'Transferencia'}</td>
       <td class="muted small">{c.referencia || '—'}</td>
       <td><span class="estado" class:ok={c.estado === 'aprobado'} class:pend={c.estado === 'pendiente'} class:rech={c.estado === 'rechazado'}>{estadoComp(c.estado)}</span>
        {#if c.motivo_rechazo}<br /><span class="muted small">Motivo: {c.motivo_rechazo}</span>{/if}
        {#if c.revisado_at}<br /><span class="muted small">{fmtFecha(c.revisado_at)}</span>{/if}
       </td>
       <td>{#if c.comprobante_path}<button class="mini ghost" onclick={() => verComp(c)}>Ver</button>{/if}</td>
      </tr>
     {/each}
    </tbody></table>
   {/if}
  </section>

  <section class="card">
   <h2>Pagos y estado de cuenta</h2>
   {#if !cuentasPago.length}
    <p class="muted">No tienes pagos registrados por ahora.</p>
   {:else}
    {#each cuentasPago as c (c.paciente.id)}
     <div class="pago-cuenta">
      <div class="pago-head">
       <div><strong>{c.paciente.nombre}</strong> {#if c.paquete}<span class="muted small">· {c.paquete} (${Number(c.precio_mensual).toFixed(2)}/mes)</span>{/if}</div>
       <span class="estado" class:pend={c.adeudo > 0}>{c.adeudo > 0 ? 'Saldo $' + Number(c.adeudo).toFixed(2) : 'Al corriente'}</span>
      </div>
      {#if c.proximo_vencimiento}<p class="muted small">Próximo vencimiento: {fmtFecha(c.proximo_vencimiento)}{#if c.ultimo_pago} · Último pago: {fmtFecha(c.ultimo_pago)}{/if}</p>{/if}
      {#if c.pagos.length}
       <table><thead><tr><th>Fecha</th><th>Periodo</th><th>Monto</th><th>Estado</th><th>Folio</th><th></th></tr></thead><tbody>
       {#each c.pagos as p (p.id)}
        <tr>
         <td>{fmtFecha(p.fecha)}</td><td>{p.periodo || '—'}</td><td>${Number(p.monto).toFixed(2)}</td>
         <td>{p.estado === 'pagado' ? 'Pagado' : 'Pendiente'}</td>
         <td class="muted small">{p.recibo_folio || '—'}</td>
         <td>{#if p.estado === 'pagado'}<button class="mini ghost" onclick={() => imprimirRecibo(c, p)}>Recibo</button>{/if}</td>
        </tr>
       {/each}
       </tbody></table>
      {:else}<p class="muted small">Sin movimientos de pago.</p>{/if}
     </div>
    {/each}
   {/if}
  </section>
 {/if}

 <!-- ============ ENCUESTAS ============ -->
 {#if tab === 'encuestas'}
  <section class="card">
   <h2>Encuestas de satisfacción</h2>
   {#if encMsg}<p class="ok small">{encMsg}</p>{/if}
   {#each encuestas as e (e.id)}
    <div class="enc-item">
     <div class="enc-head">
      <strong>{e.pacientes?.nombre} {e.pacientes?.apellido}</strong>
      <span class="muted small">{e.periodo}{e.trabajador?.nombre ? ' · ' + e.trabajador.nombre + (e.trabajador.profesion ? ' (' + e.trabajador.profesion + ')' : '') : ''}</span>
      {#if e.estado === 'respondida'}<span class="estado ok">Respondida{e.respondida_at ? ' · ' + fmtFecha(e.respondida_at) : ''}</span>
      {:else}<span class="estado pend">Pendiente</span>{/if}
     </div>
     {#if e.estado === 'pendiente'}
      {#if encAbierta === e.id}
       <div class="enc-form">
        {#each encPreguntas as p}
         <div class="enc-q">
          <span>{p.texto}</span>
          <div class="enc-opts">
           {#each [1,2,3,4,5] as n}
            <label class="enc-opt" class:sel={encForm[e.id]?.[p.k] === n}>
             <input type="radio" name="enc-{e.id}-{p.k}" checked={encForm[e.id]?.[p.k] === n} onchange={() => encForm = { ...encForm, [e.id]: { ...(encForm[e.id] || {}), [p.k]: n } }} />
             {n} <em>{encNiveles[n]}</em>
            </label>
           {/each}
          </div>
         </div>
        {/each}
        <textarea bind:value={encComentario} rows="2" placeholder="Comentarios, sugerencias o inconformidades (opcional)"></textarea>
        <label class="enc-check"><input type="checkbox" bind:checked={encContacto} /> Solicito que el directivo se comunique conmigo</label>
        <button class="mini" onclick={() => responderEncuesta(e)}>Enviar encuesta</button>
        <button class="mini ghost" onclick={() => encAbierta = null}>Cancelar</button>
       </div>
      {:else}
       <button class="mini" onclick={() => { encAbierta = e.id; encForm = { ...encForm, [e.id]: {} }; encComentario = ''; encContacto = false; }}>Responder encuesta</button>
      {/if}
     {:else if e.comentario}
      <p class="muted small">Tu comentario: {e.comentario}</p>
     {/if}
    </div>
   {:else}
    <p class="muted">No tienes encuestas de satisfacción por ahora.</p>
   {/each}
  </section>
 {/if}

 <!-- ============ DOCUMENTOS ============ -->
 {#if tab === 'documentos'}
  {#if !sel}<section class="card center"><p class="muted">Selecciona un adulto mayor.</p></section>
  {:else}
   {@const ece = eceData[sel.paciente.id]}
   <section class="card">
    <h2>Documentos de {sel.paciente.nombre} {sel.paciente.apellido}</h2>
    <div class="acciones">
     <button class="mini" onclick={() => imprimirReporte(sel)}>Reporte mensual (PDF)</button>
     <button class="mini ghost" onclick={imprimirCredencial}>Credencial familiar</button>
    </div>

    <h4>Documentos del expediente ({sel.ece_documentos?.length || 0})</h4>
    {#if sel.ece_documentos?.length}
     {#each sel.ece_documentos as d (d.id)}
      <div class="regcard">
       <div class="regmeta"><strong>{d.titulo || d.tipo}</strong><span class="muted">{fmtFechaHora(d.generado_at || d.created_at)}</span></div>
       <button class="mini ghost" onclick={() => descargarDocEce(d.id)}>Descargar PDF</button>
      </div>
     {/each}
    {:else}<p class="muted">Sin documentos generados. El equipo profesional genera historia clínica, valoraciones y planes en PDF desde el expediente.</p>{/if}

    <h4>Evidencias fotográficas autorizadas ({sel.evidencias?.length || 0})</h4>
    {#if sel.evidencias?.length}
     <div class="evs">
      {#each sel.evidencias as e (e.id)}
       <figure><img src={e.url} alt={e.descripcion || ''} /><figcaption>{e.descripcion || ''} · {fmtFecha(e.created_at)}</figcaption></figure>
      {/each}
     </div>
    {:else}<p class="muted">Sin evidencias fotográficas.</p>{/if}
   </section>
  {/if}
 {/if}

 <!-- ============ EMERGENCIAS ============ -->
 {#if tab === 'emergencias'}
  <section class="card em-card">
   <h2>Emergencias</h2>
   <p class="muted">Si el adulto mayor sufre una urgencia, reporta aquí: el directivo es notificado de inmediato y te contactará. Para comunicación prioritaria durante la atención, usa el <a href="/chat-emergencia">chat de emergencia</a>.</p>
   <form class="comp-form" onsubmit={(e) => { e.preventDefault(); reportarEmergencia(); }}>
    <div class="frow">
     <label>Adulto mayor *
      <select bind:value={emForm.paciente_id} required>
       <option value="">Selecciona…</option>
       {#each grupos as g (g.paciente.id)}<option value={g.paciente.id}>{g.paciente.nombre} {g.paciente.apellido}</option>{/each}
      </select>
     </label>
     <label>Teléfono de contacto de respaldo<input bind:value={emForm.contacto_respaldo} placeholder={perfil?.telefono || 'Tu teléfono'} /></label>
    </div>
    {#if emErr}<p class="error small">{emErr}</p>{/if}
    {#if emMsg}<p class="ok small">{emMsg}</p>{/if}
    <button class="em-btn" disabled={emBusy || !grupos.length}>{emBusy ? 'Reportando…' : 'Reportar emergencia'}</button>
   </form>
  </section>

  {#if emergencias.length}
   <section class="card">
    <h2>Mis reportes de emergencia</h2>
    {#each emergencias.slice(0, 15) as em (em.id)}
     <div class="enc-item">
      <div class="enc-head">
       <strong>{fmtFechaHora(em.created_at)}</strong>
       <span class="muted small">{em.pacientes ? em.pacientes.nombre + ' ' + em.pacientes.apellido : 'Sin paciente asociado'}</span>
       <span class="estado" class:ok={['cerrada', 'resuelta', 'confirmada'].includes(em.estado)} class:pend={['activa', 'confirmada'].includes(em.estado) && !['cerrada', 'resuelta'].includes(em.estado)}>{em.estado}</span>
      </div>
     </div>
    {/each}
   </section>
  {/if}

  <section class="card">
   <h2>Mis datos personales</h2>
   <form class="msg-row" onsubmit={(e) => { e.preventDefault(); guardarMisDatos(); }}>
    <input bind:value={famForm.nombre} placeholder="Nombre completo" required />
    <input bind:value={famForm.telefono} placeholder="Teléfono" type="tel" />
    <button disabled={famSaving}>{famSaving ? 'Guardando…' : 'Guardar'}</button>
   </form>
   {#if famErr}<p class="error">{famErr}</p>{/if}
   {#if famMsg}<p class="ok">{famMsg}</p>{/if}
  </section>
 {/if}
</main>
{/if}

<style>
:global(body) { margin: 0; font-family: system-ui, sans-serif; background: oklch(0.985 0.007 85); color: oklch(0.27 0.035 225); }
header { display: flex; justify-content: space-between; align-items: center; padding: .8rem 2rem; background: oklch(0.3 0.05 222); color: #f2eee2; border-bottom: 3px solid oklch(0.7 0.1 78); flex-wrap: wrap; gap:.5rem; }
.brand { display: flex; align-items: center; gap: .8rem; text-decoration: none; color: inherit; }
.brand-text { display: flex; flex-direction: column; }
.agency { font-size: .72rem; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: oklch(0.7 0.1 78); }
header img { height: 44px; width: 44px; object-fit: cover; border-radius: 10px; background: #f2eee2; padding: 2px; }
header h1 { font-size: 1.05rem; margin: 0; }
header div:not(.brand) { display: flex; gap:.5rem; align-items: center; flex-wrap: wrap; }
.badge { font-size:.75rem; background: oklch(0.42 0.068 218); color: #f2eee2; padding:.3rem.6rem; border-radius: 999px; }
.tabs { display: flex; gap: .35rem; padding: .7rem 2rem 0; flex-wrap: wrap; background: oklch(0.985 0.007 85); position: sticky; top: 0; z-index: 20; }
.tabs button { padding: .55rem .95rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 10px 10px 0 0; background: #fff; color: inherit; font-weight: 600; font-size: .82rem; cursor: pointer; position: relative; }
.tabs button.active { background: oklch(0.42 0.068 218); color: #f2eee2; border-color: oklch(0.42 0.068 218); }
.notif-dot { position: absolute; top: -6px; right: -6px; background: oklch(0.55 0.2 27); color: #fff; font-size: .62rem; border-radius: 999px; padding: .05rem .35rem; }
.card { background: #fff; border-radius: 12px; padding: 1.25rem; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
.center { text-align: center; max-width: 560px; margin: 2rem auto; }
.layout { padding: 1rem 2rem 3rem; max-width: 1100px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
.muted { color: oklch(0.45 0.03 225); font-size:.85rem; }
.small { font-size:.78rem; }
.tiny { font-size:.68rem; }
.error { color: oklch(0.55 0.2 27); font-size:.85rem; }
.ok { color: oklch(0.45 0.08 160); font-size:.85rem; }
.pac-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: .9rem; }
.pac-card { display: flex; gap: .8rem; text-align: left; background: #fff; border: 1px solid oklch(0.9 0.02 85); border-radius: 12px; padding: .8rem; cursor: pointer; font: inherit; color: inherit; }
.pac-card:hover, .pac-card.sel { border-color: oklch(0.42 0.068 218); }
.pac-foto { width: 60px; height: 60px; border-radius: 10px; object-fit: cover; flex-shrink: 0; }
.pac-foto.vacio, .panel-foto.vacio { display: flex; align-items: center; justify-content: center; background: oklch(0.93 0.03 80); font-weight: 700; color: oklch(0.45 0.06 250); }
.panel-foto { width: 72px; height: 72px; border-radius: 12px; object-fit: cover; flex-shrink: 0; }
.panel-foto.vacio { font-size: 1.6rem; }
.pac-info { display: flex; flex-direction: column; gap: .15rem; min-width: 0; }
.pac-info strong { font-size: .95rem; }
.pac-meta { font-size: .78rem; color: oklch(0.4 0.06 250); }
.estado { align-self: flex-start; font-size: .7rem; padding: .1rem .5rem; border-radius: 999px; background: oklch(0.94 0.025 140); margin-top: .2rem; }
.estado.ok { background: #d1e7dd; color: #0f5132; }
.estado.pend { background: #fff3cd; color: #664d03; }
.estado.rech { background: #f8d7da; color: #842029; }
.panel-head { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; border-bottom: 1px solid oklch(0.93 0.025 140); padding-bottom: .9rem; }
.panel-head h2 { font-size: 1.2rem; }
.panel-badges { display: flex; gap: .4rem; flex-wrap: wrap; margin-left: auto; }
.panel-badges .estado { margin-top: 0; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: .8rem; margin: .9rem 0; }
.kpi { background: oklch(0.97 0.012 85); border-radius: 10px; padding: .7rem .9rem; display: flex; flex-direction: column; gap: .15rem; }
.kpi strong { font-size: .95rem; }
.kpi .tiny { color: oklch(0.5 0.03 225); }
h2 { margin-top: 0; font-size: 1.05rem; }
h3.sub-h { font-size: .85rem; font-weight: 700; color: #234; margin: .9rem 0 .4rem; }
h4 { margin: 1rem 0 .5rem; font-size: .95rem; color: oklch(0.3 0.05 222); }
.badge-warn { font-size: .68rem; background: #fff3cd; color: #664d03; padding: .1rem .45rem; border-radius: 999px; margin-left: .4rem; vertical-align: middle; }
.notif-list { display: flex; flex-direction: column; gap: .3rem; margin-top: .5rem; }
.notif-item { display: flex; justify-content: space-between; gap: .8rem; align-items: flex-start; text-align: left; background: oklch(0.975 0.01 85); border: 1px solid oklch(0.92 0.02 85); border-radius: 8px; padding: .5rem .7rem; font: inherit; color: inherit; cursor: pointer; }
.notif-item.no-leida { border-left: 3px solid oklch(0.55 0.2 27); background: #fff8f0; }
.notif-msg { font-size: .83rem; flex: 1; }
.visita-card { border: 1px solid oklch(0.92 0.02 85); border-radius: 10px; padding: .7rem .9rem; margin: .5rem 0; }
.regmeta { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; }
.visita-times { display: flex; gap: 1.2rem; flex-wrap: wrap; font-size: .8rem; color: #444; margin: .4rem 0 .2rem; }
.visita-times b { color: #234; }
.nota-mini { border-top: 1px dashed oklch(0.9 0.02 85); margin-top: .5rem; padding-top: .5rem; }
.nota-mini p { margin: .15rem 0; }
.regcard { border: 1px solid oklch(0.92 0.02 85); border-radius: 10px; padding: .6rem .8rem; margin: .4rem 0; }
.badge2 { font-size: .65rem; padding: .1rem .45rem; border-radius: 999px; background: oklch(0.92 0.02 85); }
table { width: 100%; border-collapse: collapse; font-size: .85rem; }
th, td { text-align: left; padding: .45rem .4rem; border-bottom: 1px solid oklch(0.93 0.025 140); }
.charts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: .9rem; margin: .8rem 0; }
.chart-card { border: 1px solid oklch(0.92 0.02 85); border-radius: 12px; padding: .8rem; }
.spark { width: 100%; height: 90px; display: block; }
.chart-foot { display: flex; justify-content: space-between; align-items: center; margin-top: .3rem; }
.evs { display: flex; flex-wrap: wrap; gap: .5rem; }
.evs figure { margin: 0; width: 130px; }
.evs img { width: 130px; height: 90px; object-fit: cover; border-radius: 8px; border: 1px solid oklch(0.86 0.02 85); }
.evs figcaption { font-size: .65rem; color: oklch(0.5 0.03 85); }
button { padding:.5rem .9rem; border: 0; border-radius: 8px; background: oklch(0.42 0.068 218); color: #f2eee2; font-weight: 600; cursor: pointer; }
button.mini { padding:.25rem .6rem; font-size:.75rem; }
button.ghost { background: transparent; color: inherit; border: 1px solid oklch(0.55 0.05 222); }
button.mini.ghost { color: oklch(0.45 0.03 225); border-color: oklch(0.45 0.03 225); }
button:disabled { opacity: .55; cursor: default; }
.btn-link { display: inline-block; margin-top: .5rem; padding: .55rem 1rem; border-radius: 8px; background: oklch(0.42 0.068 218); color: #f2eee2; font-weight: 600; text-decoration: none; font-size: .85rem; }
.msg-row { display: flex; gap: .6rem; align-items: flex-start; }
.msg-row textarea, .msg-row input { flex: 1; padding: .55rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; }
.sub-h { font-size: .85rem; font-weight: 700; color: #234; margin: .9rem 0 .4rem; }
.bank-card { border: 1.5px solid oklch(0.75 0.09 255); border-radius: 12px; padding: .9rem 1rem; background: linear-gradient(135deg, #f4f8fd, #eef3fa); margin-bottom: .8rem; }
.bank-head { display: flex; gap: .8rem; align-items: center; margin-bottom: .6rem; }
.bank-logo { background: #0b3d91; color: #fff; font-weight: 800; font-size: .8rem; letter-spacing: .05em; padding: .45rem .7rem; border-radius: 8px; }
.bank-datos { display: flex; flex-direction: column; gap: .35rem; }
.bank-row { display: flex; align-items: center; gap: .6rem; font-size: .85rem; flex-wrap: wrap; }
.bank-row span { color: #555; min-width: 150px; }
.bank-row b.tarjeta { font-size: 1rem; letter-spacing: .06em; color: #0d3a5c; }
.comp-form { display: flex; flex-direction: column; gap: .6rem; }
.frow { display: flex; gap: .6rem; flex-wrap: wrap; }
.frow label { display: flex; flex-direction: column; gap: .2rem; font-size: .72rem; font-weight: 700; color: #444; text-transform: uppercase; letter-spacing: .03em; }
.frow label.grow { flex: 1; min-width: 200px; }
.frow input, .frow select, .comp-form textarea { padding: .5rem .6rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; font-size: .85rem; min-width: 140px; text-transform: none; }
.pago-cuenta { border: 1px solid oklch(0.92 0.02 140); border-radius: 10px; padding: .6rem .8rem; margin: .5rem 0; }
.pago-head { display: flex; justify-content: space-between; align-items: center; gap: .6rem; }
.enc-item { border: 1px solid oklch(0.92 0.02 140); border-radius: 10px; padding: .6rem .8rem; margin: .4rem 0; }
.enc-head { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; }
.enc-form { margin-top: .5rem; display: flex; flex-direction: column; gap: .4rem; }
.enc-q { font-size: .82rem; }
.enc-opts { display: flex; gap: .4rem; flex-wrap: wrap; margin-top: .15rem; }
.enc-opt { display: flex; align-items: center; gap: .2rem; font-size: .72rem; border: 1px solid oklch(0.88 0.02 85); border-radius: 6px; padding: .15rem .4rem; cursor: pointer; }
.enc-opt.sel { background: oklch(0.42 0.068 218); color: #fff; border-color: oklch(0.42 0.068 218); }
.enc-opt input { display: none; }
.enc-opt em { font-style: normal; font-size: .62rem; opacity: .8; }
.enc-form textarea { padding: .5rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; }
.enc-check { font-size: .8rem; display: flex; gap: .4rem; align-items: center; }
.em-card { border: 2px solid oklch(0.6 0.2 27); }
.em-card h2 { color: oklch(0.5 0.18 27); }
.em-btn { background: oklch(0.55 0.2 27); padding: .7rem 1.2rem; font-size: .95rem; }
@media (max-width: 720px) {
 .tabs { padding: .6rem .8rem 0; overflow-x: auto; flex-wrap: nowrap; }
 .tabs button { white-space: nowrap; }
 .layout { padding: 1rem .8rem 3rem; }
 header { padding: .8rem 1rem; }
 .visita-times { gap: .8rem; }
}
</style>
