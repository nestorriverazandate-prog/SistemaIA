<script>
 import { onMount } from 'svelte';
 import { env } from '$env/dynamic/public';
 import { api, getToken, setToken } from '$lib/api.js';
 import QRCode from 'qrcode';

 let doc = $state(null);
 let qrUrl = $state('');
 let loading = $state(true);
 let error = $state('');
 let perfil = $state(null);
 let fotoPaciente = $state('');
 let fotoTrabajador = $state('');
 let cfg = $state(null);
 let extras = $state({}); // datos resueltos (paciente, trabajador, departamento)

 const folio = $derived(new URLSearchParams(location.search).get('f') || '');
 const nombreAgencia = $derived(cfg?.nombre_agencia || 'Agencia Gerontológica Integral');
 const ciudad = $derived([cfg?.ciudad || 'Ciudad Juárez', cfg?.estado || 'Chihuahua'].filter(Boolean).join(', '));
 const hoy = $derived(new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }));

 const TIPO_LABEL = { constancia_capacitacion: 'CONSTANCIA', credencial_paciente: 'CREDENCIAL', credencial_trabajador: 'CREDENCIAL' };

 async function resolverExtras() {
  if (!doc) return;
  const d = doc.datos || {};
  if (doc.tipo === 'credencial_paciente' && d.paciente_id) {
   try {
    const [p, foto, exp] = await Promise.all([
     api.pacientes().then((r) => (r.pacientes || r || []).find((x) => x.id === d.paciente_id)).catch(() => null),
     api.fotoPaciente(d.paciente_id).then((r) => r.url).catch(() => ''),
     api.eceExpediente ? api.eceExpediente(d.paciente_id).catch(() => null) : Promise.resolve(null)
    ]);
    fotoPaciente = foto;
    extras.paciente = p;
    extras.expediente = exp?.expediente?.folio || exp?.folio || null;
   } catch {}
  }
  if (doc.tipo === 'credencial_trabajador' && d.trabajador_id) {
   try {
    const [t, foto, deps] = await Promise.all([
     api.trabajadores().then((r) => (r.trabajadores || []).find((x) => x.id === d.trabajador_id)).catch(() => null),
     api.fotoPerfil(d.trabajador_id).then((r) => r.url).catch(() => ''),
     api.departamentos().catch(() => ({ departamentos: [] }))
    ]);
    fotoTrabajador = foto;
    extras.trabajador = t;
    extras.departamento = deps.departamentos?.find((x) => x.id === t?.departamento_id)?.nombre || '';
   } catch {}
  }
  if (doc.tipo === 'credencial_directivo') {
   try {
    if (d.trabajador_id) {
     const [t, foto] = await Promise.all([
      api.trabajadores().then((r) => (r.trabajadores || []).find((x) => x.id === d.trabajador_id)).catch(() => null),
      api.fotoPerfil(d.trabajador_id).then((r) => r.url).catch(() => '')
     ]);
     fotoTrabajador = foto;
     extras.trabajador = t;
    }
    // Autocompletar correo/teléfono del perfil si no se capturaron
    if ((!d.correo || !d.telefono) && extras.trabajador) {
     d.correo = d.correo || extras.trabajador.correo || '';
     d.telefono = d.telefono || extras.trabajador.telefono || '';
    }
   } catch {}
  }
 }

 onMount(async () => {
  try {
   if (!getToken()) { setToken(null); window.location.href = '/'; return; }
   const me = await api.me(); perfil = me.user?.perfil;
   api.configuracion().then((r) => { cfg = r.configuracion; }).catch(() => {});
   const r = await api.documentoVerificar(folio);
   doc = r.documento;
   // El QR debe apuntar a la URL pública de producción, no a localhost
   const origin = location.origin;
   const esLocal = /localhost|127\.0\.0\.1/.test(origin);
   const base = env.PUBLIC_WEB_URL || (esLocal ? 'https://sistemaia-elw4-lake.vercel.app' : origin);
   const url = `${base}/verificar?f=${doc.folio}`;
   qrUrl = await QRCode.toDataURL(url, { width: 400, margin: 1 });
   await resolverExtras();
  } catch (e) { error = e.message || 'Documento no encontrado'; }
  finally { loading = false; }
 });

 const d = $derived(doc?.datos || {});
 const paciente = $derived(extras.paciente || {});
 const trabajador = $derived(extras.trabajador || {});
 const vigencia = $derived.by(() => {
  if (!doc) return '';
  if (doc.datos?.fecha_vencimiento) return new Date(doc.datos.fecha_vencimiento + 'T12:00:00').toLocaleDateString('es-MX');
  const anios = Number(doc.datos?.vigencia_anios) || 1;
  const f = new Date(doc.created_at); f.setFullYear(f.getFullYear() + anios);
  return f.toLocaleDateString('es-MX');
 });
 const esDirectivo = $derived(doc?.tipo === 'credencial_directivo');
 const estadoVisual = $derived.by(() => {
  if (!doc) return '';
  const fv = doc.datos?.fecha_vencimiento;
  if (fv && new Date(fv) < new Date(new Date().toDateString())) return 'VENCIDA';
  return { vigente: 'VIGENTE', vencida: 'VENCIDA', suspendida: 'SUSPENDIDA', cancelado: 'CANCELADA' }[doc.estado] || doc.estado.toUpperCase();
 });
 const tituloDoc = $derived(d.tipo_doc === 'diploma' ? 'DIPLOMA' : d.tipo_doc === 'asistencia' ? 'CONSTANCIA DE ASISTENCIA' : 'CONSTANCIA DE CAPACITACIÓN');
 const leyendaDoc = $derived(d.plantilla === 'participacion' ? 'por su participación' : d.plantilla === 'asistencia' ? 'por su asistencia' : 'por haber concluido satisfactoriamente');
</script>

<svelte:head><title>{doc ? doc.folio : 'Documento'} — AGI</title></svelte:head>

{#if loading}
 <div class="center"><p>Cargando documento…</p></div>
{:else if error}
 <div class="center error-card"><h2>Documento no disponible</h2><p>{error}</p><a href="/documentos">← Volver a documentos</a></div>
{:else if doc}
 <div class="no-print">
  <button onclick={() => window.print()}>🖨 Imprimir / Guardar PDF</button>
  <a href="/documentos">← Volver</a>
 </div>

 {#if doc.tipo === 'constancia_capacitacion'}
  <!-- ===== CONSTANCIA — carta horizontal ===== -->
  <div class="constancia">
   <div class="c-deco izq"></div>
   <div class="c-deco der"></div>
   <header class="c-head">
    <img src="/logo.png" alt="AGI" />
    <div>
     <h1>{nombreAgencia}</h1>
     <p>{ciudad}</p>
    </div>
    <div class="c-qr"><img src={qrUrl} alt="QR" /><span>{doc.folio}</span></div>
   </header>
   <h2 class="c-titulo">{tituloDoc}</h2>
   <div class="c-cuerpo">
    <p>Se hace constar que</p>
    <p class="c-nombre">{d.participante || doc.titular}</p>
    <p>{leyendaDoc} el programa de</p>
    <p class="c-curso">{d.curso}</p>
    <div class="c-datos">
     {#if d.horas}<div><span>Horas</span><b>{d.horas} h</b></div>{/if}
     {#if d.modalidad}<div><span>Modalidad</span><b>{{presencial:'Presencial',virtual:'Virtual',hibrida:'Híbrida'}[d.modalidad] || d.modalidad}</b></div>{/if}
     {#if d.fecha}<div><span>Fecha de realización</span><b>{new Date(d.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}</b></div>{/if}
     <div><span>Fecha de expedición</span><b>{hoy}</b></div>
     <div><span>Folio</span><b class="mono">{doc.folio}</b></div>
    </div>
    {#if d.instructor}<p class="c-instr">Impartido por: <b>{d.instructor}</b></p>{/if}
   </div>
   <footer class="c-firmas">
    <div class="c-firma"><div class="linea"></div><p>{d.firmante1 || 'Director Institucional'}</p><small>Dirección</small></div>
    <div class="c-firma"><div class="linea"></div><p>{d.firmante2 || 'Responsable Académico'}</p><small>Responsable académico</small></div>
   </footer>
   <p class="c-pie">Documento verificado mediante código QR — {nombreAgencia}, {ciudad}</p>
  </div>

 {:else}
  <!-- ===== CREDENCIAL CR80 — frente y reverso ===== -->
  <div class="cred-grid">
   <!-- FRENTE -->
   <section class="cred cred-frente" class:cred-directivo={esDirectivo}>
    <div class="cr-band"></div>
    {#if esDirectivo}<div class="cr-oro"></div>{/if}
    <div class="cr-top">
     <img src="/logo.png" alt="AGI" class="cr-logo" />
     <div class="cr-agency"><b>{nombreAgencia}</b><span>Ciudad Juárez, Chihuahua</span></div>
    </div>
    <div class="cr-cuerpo">
     <div class="cr-foto">
      {#if (doc.tipo === 'credencial_trabajador' || doc.tipo === 'credencial_directivo') && fotoTrabajador}<img src={fotoTrabajador} alt="" />{:else if doc.tipo === 'credencial_paciente' && fotoPaciente}<img src={fotoPaciente} alt="" />{:else}<div class="cr-iniciales">{(doc.titular || '?').split(' ').map(w => w[0]).slice(0,2).join('')}</div>{/if}
     </div>
     <div class="cr-info">
      <b class="cr-nombre">{doc.titular}</b>
      {#if doc.tipo === 'credencial_paciente'}
       <span>N° EXP: {extras.expediente || '—'}</span>
       <span class="cr-leyenda">PERSONA USUARIA DE SERVICIOS GERONTOLÓGICOS</span>
      {:else if doc.tipo === 'credencial_directivo'}
       <span class="cr-cargo">{d.cargo || 'Director General'}</span>
       <span>{nombreAgencia}</span>
       {#if d.area}<span>{d.area}</span>{/if}
       {#if d.id_institucional}<span>ID: {d.id_institucional}</span>{/if}
       <span class="cr-leyenda cr-leyenda-oro">IDENTIFICACIÓN INSTITUCIONAL</span>
      {:else}
       <span>{trabajador.puesto || trabajador.profesion || 'Personal'}</span>
       {#if trabajador.profesion}<span>{trabajador.profesion}</span>{/if}
       {#if extras.departamento}<span>{extras.departamento}</span>{/if}
       <span class="cr-leyenda">{trabajador.id_laboral ? 'EMP. ' + trabajador.id_laboral : 'PERSONAL AUTORIZADO'}</span>
      {/if}
     </div>
    </div>
    <div class="cr-folio"><span>{doc.folio}</span></div>
   </section>
   <!-- REVERSO -->
   <section class="cred cred-reverso" class:cred-directivo={esDirectivo}>
    <div class="cr-band"></div>
    {#if esDirectivo}<div class="cr-oro"></div>{/if}
    <div class="cr-back-info">
     {#if doc.tipo === 'credencial_paciente'}
      <h4>En caso de emergencia</h4>
      {#if paciente.contacto_emergencia}<p><b>Responsable:</b> {paciente.contacto_emergencia}</p>{/if}
      {#if paciente.telefono_emergencia}<p><b>Teléfono:</b> {paciente.telefono_emergencia}</p>{/if}
      {#if cfg?.telefono}<p><b>Institución:</b> {cfg.telefono}</p>{/if}
     {:else if doc.tipo === 'credencial_directivo'}
      <h4>{nombreAgencia}</h4>
      {#if d.correo}<p>{d.correo}</p>{/if}
      {#if d.telefono || cfg?.telefono}<p>Tel: {d.telefono || cfg?.telefono}</p>{/if}
      <div class="cr-firma-back"><div class="cr-linea-firma"></div><span>Firma del titular</span></div>
      <p class="cr-aviso">Documento de identificación institucional. Uso exclusivo del titular.</p>
     {:else}
      <h4>{nombreAgencia}</h4>
      {#if cfg?.telefono}<p>Tel: {cfg.telefono}</p>{/if}
      {#if cfg?.direccion}<p>{cfg.direccion}</p>{/if}
      <p class="cr-aviso">CREDENCIAL PROPIEDAD DE LA INSTITUCIÓN. En caso de pérdida, reportar de inmediato.</p>
     {/if}
     <div class="cr-qr-back"><img src={qrUrl} alt="QR" /><span>{esDirectivo ? estadoVisual + ' · ' : ''}Vigente hasta {vigencia}</span></div>
    </div>
    <div class="cr-folio"><span>{doc.folio}</span></div>
   </section>
  </div>
 {/if}
{/if}

<style>
 .center { text-align: center; padding: 3rem; }
 .error-card { max-width: 480px; margin: 3rem auto; }
 .no-print { display: flex; gap: .6rem; justify-content: center; padding: 1rem; }
 .no-print button { padding: .6rem 1.4rem; background: oklch(0.42 0.068 218); color: #f2eee2; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; }
 .no-print a { align-self: center; }

 /* ===== Constancia carta horizontal ===== */
 .constancia { position: relative; width: 297mm; min-height: 210mm; margin: 0 auto; background: #fdfcf8; border: 1.5mm solid #1b3a5c; outline: 0.6mm solid #2e7d74; outline-offset: 2mm; padding: 14mm 18mm; font-family: Georgia, 'Times New Roman', serif; box-sizing: border-box; overflow: hidden; }
 .c-deco { position: absolute; top: 0; bottom: 0; width: 6mm; background: linear-gradient(180deg, #1b3a5c 0%, #2e7d74 55%, #c9a227 100%); opacity: .9; }
 .c-deco.izq { left: 4mm; } .c-deco.der { right: 4mm; }
 .c-head { display: flex; align-items: center; gap: 6mm; border-bottom: 0.4mm solid #1b3a5c; padding-bottom: 5mm; }
 .c-head img { width: 22mm; height: 22mm; }
 .c-head h1 { font-size: 15pt; color: #1b3a5c; margin: 0; letter-spacing: .5px; }
 .c-head p { margin: 1mm 0 0; color: #555; font-size: 9.5pt; }
 .c-qr { margin-left: auto; text-align: center; }
 .c-qr img { width: 22mm; height: 22mm; display: block; }
 .c-qr span { font-family: monospace; font-size: 7pt; color: #555; }
 .c-titulo { text-align: center; font-size: 20pt; letter-spacing: 4px; color: #1b3a5c; margin: 10mm 0 8mm; text-transform: uppercase; }
 .c-cuerpo { text-align: center; color: #333; font-size: 11.5pt; line-height: 1.7; }
 .c-nombre { font-size: 18pt; font-weight: bold; color: #1b3a5c; margin: 3mm 0; text-decoration: underline; text-underline-offset: 3mm; }
 .c-curso { font-size: 14pt; color: #2e7d74; font-style: italic; margin: 2mm 0 6mm; }
 .c-datos { display: flex; flex-wrap: wrap; justify-content: center; gap: 4mm; margin: 7mm auto; max-width: 200mm; }
 .c-datos div { background: #f4f1e8; border: 0.3mm solid #d8d2c0; border-radius: 2mm; padding: 3mm 5mm; min-width: 32mm; }
 .c-datos span { display: block; font-size: 7.5pt; color: #777; text-transform: uppercase; letter-spacing: .5px; }
 .c-datos b { font-size: 10.5pt; color: #1b3a5c; }
 .c-instr { font-size: 10pt; color: #555; }
 .c-firmas { display: flex; justify-content: space-around; margin-top: 22mm; padding: 0 20mm; }
 .c-firma { text-align: center; width: 55mm; }
 .c-firma .linea { border-top: 0.4mm solid #333; margin-bottom: 2mm; }
 .c-firma p { font-weight: bold; margin: 0; font-size: 10pt; }
 .c-firma small { color: #666; font-size: 8pt; }
 .c-pie { position: absolute; bottom: 6mm; left: 0; right: 0; text-align: center; font-size: 7.5pt; color: #999; }
 .mono { font-family: monospace; }

 /* ===== Credencial CR80 ===== */
 .cred-grid { display: flex; flex-direction: column; gap: 8mm; align-items: center; }
 .cred { position: relative; width: 85.6mm; height: 53.98mm; background: linear-gradient(135deg, #fdfcf8 0%, #f2efe6 100%); border: 0.4mm solid #1b3a5c; border-radius: 3mm; overflow: hidden; box-shadow: 0 2mm 6mm rgba(0,0,0,.15); page-break-after: always; }
 .cr-band { position: absolute; left: 0; top: 0; bottom: 0; width: 3mm; background: linear-gradient(180deg, #1b3a5c, #2e7d74); }
 .cr-top { display: flex; align-items: center; gap: 2.5mm; padding: 3mm 3mm 0 6mm; }
 .cr-logo { width: 12mm; height: 12mm; border-radius: 1.5mm; }
 .cr-agency b { display: block; font-size: 6.5pt; color: #1b3a5c; }
 .cr-agency span { font-size: 5pt; color: #777; }
 .cr-cuerpo { display: flex; gap: 3mm; padding: 2.5mm 3mm 0 6mm; align-items: center; }
 .cr-foto { width: 20mm; height: 24mm; border-radius: 2mm; border: 0.3mm solid #2e7d74; background: #e8e4d8; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
 .cr-foto img { width: 100%; height: 100%; object-fit: cover; }
 .cr-iniciales { font-size: 14pt; font-weight: bold; color: #2e7d74; }
 .cr-info { display: flex; flex-direction: column; gap: .6mm; min-width: 0; }
 .cr-nombre { font-size: 8pt; color: #1b3a5c; line-height: 1.15; }
 .cr-info span { font-size: 5.8pt; color: #444; }
 .cr-leyenda { font-size: 4.8pt !important; letter-spacing: .4px; color: #2e7d74 !important; font-weight: bold; margin-top: 1mm; }
 .cr-folio { position: absolute; bottom: 1.5mm; right: 3mm; font-family: monospace; font-size: 5.5pt; color: #999; }
 .cr-back-info { padding: 4mm 4mm 0 6mm; height: 100%; display: flex; flex-direction: column; }
 .cr-back-info h4 { margin: 0 0 2mm; font-size: 7.5pt; color: #1b3a5c; }
 .cr-back-info p { margin: 1mm 0; font-size: 6pt; color: #444; }
 .cr-aviso { font-size: 5pt !important; color: #8a6d3b !important; font-style: italic; margin-top: auto !important; }
 .cr-qr-back { display: flex; align-items: center; gap: 2.5mm; margin-top: auto; padding-bottom: 2mm; }
 .cr-qr-back img { width: 18mm; height: 18mm; }
 .cr-qr-back span { font-size: 5pt; color: #666; }

 /* ===== Credencial directivo — línea ejecutiva ===== */
 .cred-directivo { border-color: #8a6d1f; }
 .cred-directivo .cr-band { background: linear-gradient(180deg, #1b3a5c 0%, #2e7d74 60%, #c9a227 100%); }
 .cr-oro { position: absolute; left: 0; right: 0; top: 9.5mm; height: 0.5mm; background: linear-gradient(90deg, transparent, #c9a227 20%, #c9a227 80%, transparent); }
 .cr-cargo { font-size: 9.5pt !important; font-weight: 800 !important; letter-spacing: 1.2px; color: #8a6d1f !important; text-transform: uppercase; }
 .cr-leyenda-oro { color: #8a6d1f !important; }
 .cr-firma-back { margin-top: auto; padding-bottom: 1.5mm; width: 45mm; }
 .cr-linea-firma { border-top: 0.3mm solid #333; margin-bottom: .8mm; }
 .cr-firma-back span { font-size: 5pt; color: #666; }

 @media print {
  .no-print { display: none !important; }
  body { margin: 0; }
  .constancia { margin: 0; border-width: 1mm; }
  .cred { box-shadow: none; }
 }
 @page { size: auto; margin: 10mm; }
</style>
