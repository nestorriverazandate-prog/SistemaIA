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
 let fotoDocumento = $state('');
 let cfg = $state(null);
 let extras = $state({});
 let historial = $state([]);
 let escala = $state(1);
 let visorEl = $state(null);
 let stageEl = $state(null);
 let msg = $state('');
 let editando = $state(false);
 let editForm = $state({ titular: '', datosJson: '{}' });
 let editSaving = $state(false);

 const folio = $derived(new URLSearchParams(location.search).get('f') || '');
 const nombreAgencia = $derived(cfg?.nombre_agencia || 'Agencia Gerontológica Integral');
 const ciudad = $derived([cfg?.ciudad || 'Ciudad Juárez', cfg?.estado || 'Chihuahua'].filter(Boolean).join(', '));
 const hoy = $derived(new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }));

 const TIPO_LABEL = { constancia_capacitacion: 'Constancia de capacitación', credencial_paciente: 'Credencial de paciente', credencial_trabajador: 'Credencial de trabajador', credencial_directivo: 'Credencial de directivo' };
 const CATEGORIA = { constancia_capacitacion: 'Capacitación', credencial_paciente: 'Identificación — Pacientes', credencial_trabajador: 'Identificación — Personal', credencial_directivo: 'Identificación — Dirección' };
 const ESTADO_LABEL = { vigente: 'Vigente', vencida: 'Vencida', suspendida: 'Suspendida', cancelado: 'Cancelado', borrador: 'Borrador', pendiente_revision: 'Pendiente de revisión', en_revision: 'En revisión', aprobado: 'Aprobado', emitido: 'Emitido' };
 const ACCION_LABEL = { generado: 'Documento generado', editado: 'Información editada', estado: 'Cambio de estado', renovado: 'Documento renovado', eliminado: 'Documento eliminado', foto: 'Fotografía actualizada' };

 const d = $derived(doc?.datos || {});
 const paciente = $derived(extras.paciente || {});
 const trabajador = $derived(extras.trabajador || {});
 const esAdmin = $derived(perfil?.rol === 'admin');
 const esDirectivo = $derived(doc?.tipo === 'credencial_directivo');

 const proximoVencer = $derived.by(() => {
  const fv = d.fecha_vencimiento;
  if (!fv || doc?.estado !== 'vigente') return false;
  const dias = (new Date(fv) - new Date()) / 86400000;
  return dias > 0 && dias <= 60;
 });
 const estadoVisual = $derived.by(() => {
  if (!doc) return '';
  const fv = d.fecha_vencimiento;
  if (fv && new Date(fv) < new Date(new Date().toDateString())) return 'VENCIDA';
  if (proximoVencer) return 'PRÓXIMO A VENCER';
  return { vigente: 'VIGENTE', vencida: 'VENCIDA', suspendida: 'SUSPENDIDA', cancelado: 'CANCELADO', borrador: 'BORRADOR', pendiente_revision: 'PENDIENTE DE REVISIÓN', en_revision: 'EN REVISIÓN', aprobado: 'APROBADO', emitido: 'EMITIDO' }[doc.estado] || String(doc.estado).toUpperCase();
 });
 const estadoClase = $derived.by(() => {
  const e = estadoVisual;
  if (e === 'VIGENTE' || e === 'APROBADO' || e === 'EMITIDO') return 'ok';
  if (e === 'PRÓXIMO A VENCER' || e === 'PENDIENTE DE REVISIÓN' || e === 'EN REVISIÓN') return 'warn';
  return 'bad';
 });
 const vigencia = $derived.by(() => {
  if (!doc) return '—';
  if (d.fecha_vencimiento) return new Date(d.fecha_vencimiento + 'T12:00:00').toLocaleDateString('es-MX');
  if (d.vigencia_anios) { const f = new Date(doc.created_at); f.setFullYear(f.getFullYear() + Number(d.vigencia_anios)); return f.toLocaleDateString('es-MX'); }
  return '—';
 });
 const tituloDoc = $derived(d.tipo_doc === 'diploma' ? 'DIPLOMA' : d.tipo_doc === 'asistencia' ? 'CONSTANCIA DE ASISTENCIA' : 'CONSTANCIA DE CAPACITACIÓN');
 const leyendaDoc = $derived(d.plantilla === 'participacion' ? 'por su participación' : d.plantilla === 'asistencia' ? 'por su asistencia' : 'por haber concluido satisfactoriamente');

 async function resolverExtras() {
  if (!doc) return;
  if (doc.tipo === 'credencial_paciente' && d.paciente_id) {
   try {
    const [p, foto, exp] = await Promise.all([
     api.pacientes().then((r) => (r.pacientes || r || []).find((x) => x.id === d.paciente_id)).catch(() => null),
     api.fotoPaciente(d.paciente_id).then((r) => r.url).catch(() => ''),
     api.eceExpediente ? api.eceExpediente(d.paciente_id).catch(() => null) : Promise.resolve(null)
    ]);
    fotoPaciente = foto; extras.paciente = p;
    extras.expediente = exp?.expediente?.folio || exp?.folio || null;
   } catch {}
  }
  if ((doc.tipo === 'credencial_trabajador' || doc.tipo === 'credencial_directivo') && d.trabajador_id) {
   try {
    const [t, foto] = await Promise.all([
     api.trabajadores().then((r) => (r.trabajadores || []).find((x) => x.id === d.trabajador_id)).catch(() => null),
     api.fotoPerfil(d.trabajador_id).then((r) => r.url).catch(() => '')
    ]);
    fotoTrabajador = foto; extras.trabajador = t;
    if (doc.tipo === 'credencial_trabajador') {
     const deps = await api.departamentos().catch(() => ({ departamentos: [] }));
     extras.departamento = deps.departamentos?.find((x) => x.id === t?.departamento_id)?.nombre || '';
    }
   } catch {}
  }
  if ((!d.correo || !d.telefono) && extras.trabajador) {
   d.correo = d.correo || extras.trabajador.correo || '';
   d.telefono = d.telefono || extras.trabajador.telefono || '';
  }
 }

 async function cargarHistorial() {
  try { const r = await api.historialDocumento(doc.id); historial = r.historial || []; } catch { historial = []; }
 }

 onMount(async () => {
  try {
   if (!getToken()) { setToken(null); window.location.href = '/'; return; }
   const me = await api.me(); perfil = me.user?.perfil;
   api.configuracion().then((r) => { cfg = r.configuracion; }).catch(() => {});
   const r = await api.documentoVerificar(folio);
   doc = r.documento;
   if (doc.datos?.foto_path) fotoDocumento = await api.fotoDocumento(doc.id).then((x) => x.url).catch(() => '');
   // El QR apunta a la URL pública de producción, no a localhost
   const origin = location.origin;
   const esLocal = /localhost|127\.0\.0\.1/.test(origin);
   const base = env.PUBLIC_WEB_URL || (esLocal ? 'https://sistemaia-elw4-lake.vercel.app' : origin);
   qrUrl = await QRCode.toDataURL(`${base}/verificar?f=${doc.folio}`, { width: 400, margin: 1 });
   await resolverExtras();
   await cargarHistorial();
  } catch (e) { error = e.message || 'Documento no encontrado'; }
  finally { loading = false; }
 });

 // ---------- Visor ----------
 function zoom(factor) { escala = Math.min(3, Math.max(0.3, +(escala * factor).toFixed(2))); }
 function ajustarAncho() {
  if (!visorEl || !stageEl) return;
  const docAncho = stageEl.scrollWidth / escala || stageEl.offsetWidth;
  const disponible = visorEl.clientWidth - 32;
  escala = Math.min(2, Math.max(0.3, +(disponible / docAncho).toFixed(2)));
 }
 function pantallaCompleta() {
  const el = visorEl?.closest('.visor-wrap') || visorEl;
  if (!el) return;
  if (document.fullscreenElement) document.exitFullscreen();
  else el.requestFullscreen?.();
 }
 const imprimir = () => window.print();
 const descargar = () => window.print(); // el diálogo permite "Guardar como PDF"
 const nuevaPestana = () => window.open(location.href, '_blank');
 async function copiar(texto, que) { try { await navigator.clipboard.writeText(texto); msg = `${que} copiado al portapapeles`; } catch { msg = 'No se pudo copiar'; } }
 const verificar = () => window.open(`/verificar?f=${doc.folio}`, '_blank');
 const compartir = () => copiar(`${location.origin}/documentos/vista?f=${doc.folio}`, 'Enlace del documento');

 // ---------- Acciones administrativas ----------
 async function cambiarEstado(estado) {
  const motivos = { cancelado: 'Motivo de cancelación:', suspendida: 'Motivo de suspensión:', vigente: 'Motivo (opcional):', vencida: 'Nota (opcional):' };
  const motivo = prompt(motivos[estado] || 'Confirmar:');
  if (motivo === null) return;
  try {
   await api.actualizarDocumento(doc.id, { estado, motivo_cancelacion: motivo || null });
   doc = (await api.documentoVerificar(folio)).documento;
   msg = `Estado actualizado a ${ESTADO_LABEL[estado] || estado}`;
   await cargarHistorial();
  } catch (e) { error = e.message; }
 }
 async function renovar() {
  if (!confirm('¿Generar una nueva versión de este documento?')) return;
  try {
   const r = await api.actualizarDocumento(doc.id, { accion: 'renovar' });
   window.location.href = `/documentos/vista?f=${r.documento.folio}`;
  } catch (e) { error = e.message; }
 }
 async function renovarVigencia() {
  if (!d.vigencia_anios && !d.fecha_vencimiento) { msg = 'Este documento no maneja vigencia'; return; }
  try {
   const nd = { ...d };
   if (nd.fecha_vencimiento) { const f = new Date(nd.fecha_vencimiento); f.setFullYear(f.getFullYear() + 1); nd.fecha_vencimiento = f.toISOString().slice(0, 10); }
   else nd.vigencia_anios = (Number(nd.vigencia_anios) || 1) + 1;
   await api.actualizarDocumento(doc.id, { datos: nd });
   doc = (await api.documentoVerificar(folio)).documento;
   msg = 'Vigencia renovada por un período';
   await cargarHistorial();
  } catch (e) { error = e.message; }
 }
 function abrirEditar() {
  editForm = { titular: doc.titular || '', datosJson: JSON.stringify(d, null, 2) };
  editando = true;
 }
 async function guardarEditar() {
  editSaving = true;
  try {
   const datos = JSON.parse(editForm.datosJson);
   await api.actualizarDocumento(doc.id, { titular: editForm.titular || null, datos });
   doc = (await api.documentoVerificar(folio)).documento;
   editando = false; msg = 'Documento actualizado';
   await resolverExtras(); await cargarHistorial();
  } catch (e) { error = e.message || 'JSON inválido'; }
  finally { editSaving = false; }
 }
</script>

<svelte:head><title>{doc ? doc.folio : 'Documento'} — Centro de Gestión Documental</title></svelte:head>

{#if loading}
 <div class="center"><p>Cargando documento…</p></div>
{:else if error && !doc}
 <div class="center error-card"><h2>Documento no disponible</h2><p>{error}</p><a href="/documentos">← Volver a documentos</a></div>
{:else if doc}
 <div class="app">
  <!-- ===== Encabezado ===== -->
  <header class="top">
   <div class="brand">
    <img src="/logo.png" alt="AGI" />
    <div><span class="agency">{nombreAgencia}</span><h1>Centro de Gestión Documental</h1></div>
   </div>
   <div class="top-right">
    <span class="folio-chip">{doc.folio}</span>
    <span class="estado-chip estado-{estadoClase}">{estadoVisual}</span>
    <a class="ghost-btn" href="/documentos">← Documentos</a>
   </div>
  </header>

  {#if msg}<p class="msg">{msg}</p>{/if}
  {#if error}<p class="error">{error}</p>{/if}

  <main class="layout">
   <!-- ===== Visor ===== -->
   <section class="visor-wrap">
    <div class="visor-tools">
     <button onclick={() => zoom(0.8)} title="Reducir">−</button>
     <button onclick={ajustarAncho} title="Ajustar al ancho">Ajustar</button>
     <button onclick={() => zoom(1.25)} title="Ampliar">+</button>
     <span class="zoom-lbl">{Math.round(escala * 100)}%</span>
     <span class="sep"></span>
     <button onclick={nuevaPestana} title="Abrir en nueva pestaña">Abrir</button>
     <button onclick={pantallaCompleta} title="Pantalla completa">Pantalla completa</button>
     <button onclick={imprimir} class="primary">Imprimir / PDF</button>
    </div>
    <div class="visor" bind:this={visorEl}>
     <div class="doc-stage" bind:this={stageEl} style="transform: scale({escala}); transform-origin: top left;">
      {#if doc.tipo === 'constancia_capacitacion'}
       <div class="constancia">
        <div class="c-deco izq"></div><div class="c-deco der"></div>
        <header class="c-head">
         <img src="/logo.png" alt="AGI" />
         <div><h1>{nombreAgencia}</h1><p>{ciudad}</p></div>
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
       <div class="cred-grid">
        <!-- FRENTE -->
        <section class="cred cred-frente" class:cred-directivo={esDirectivo}>
         <div class="cr-band"></div>
         <div class="cr-top">
          <img src="/logo.png" alt="AGI" class="cr-logo" />
          <div class="cr-agency"><b>{nombreAgencia}</b><span>Ciudad Juárez, Chihuahua</span></div>
         </div>
         <div class="cr-cuerpo">
          <div class="cr-foto">
           {#if fotoDocumento}<img src={fotoDocumento} alt="" />{:else if (doc.tipo === 'credencial_trabajador' || doc.tipo === 'credencial_directivo') && fotoTrabajador}<img src={fotoTrabajador} alt="" />{:else if doc.tipo === 'credencial_paciente' && fotoPaciente}<img src={fotoPaciente} alt="" />{:else}<div class="cr-iniciales">{(doc.titular || '?').split(' ').map(w => w[0]).slice(0,2).join('')}</div>{/if}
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
         </div>
         <div class="cr-qr-back"><img src={qrUrl} alt="QR" /><span>{esDirectivo ? estadoVisual + ' · ' : ''}Vigente hasta {vigencia}</span></div>
         <div class="cr-folio"><span>{doc.folio}</span></div>
        </section>
       </div>
      {/if}
     </div>
    </div>
   </section>

   <!-- ===== Panel lateral ===== -->
   <aside class="panel">
    <section class="card">
     <h3>Ficha del documento</h3>
     <dl>
      <div><dt>Folio</dt><dd class="mono">{doc.folio}</dd></div>
      <div><dt>Tipo</dt><dd>{TIPO_LABEL[doc.tipo] || doc.tipo}</dd></div>
      <div><dt>Categoría</dt><dd>{CATEGORIA[doc.tipo] || '—'}</dd></div>
      <div><dt>Titular</dt><dd>{doc.titular || d.participante || '—'}</dd></div>
      <div><dt>Área responsable</dt><dd>{d.area || '—'}</dd></div>
      <div><dt>Creado</dt><dd>{new Date(doc.created_at).toLocaleString('es-MX')}</dd></div>
      <div><dt>Emitido</dt><dd>{d.fecha_emision ? new Date(d.fecha_emision + 'T12:00:00').toLocaleDateString('es-MX') : new Date(doc.created_at).toLocaleDateString('es-MX')}</dd></div>
      <div><dt>Vencimiento</dt><dd>{vigencia !== '—' ? vigencia : 'Sin vigencia'}</dd></div>
      <div><dt>Generado por</dt><dd>{doc.generado_por_nombre || '—'}</dd></div>
      <div><dt>Estado</dt><dd><span class="estado-chip estado-{estadoClase}">{ESTADO_LABEL[doc.estado] || doc.estado}</span></dd></div>
      <div><dt>Versión</dt><dd>{doc.renovado_de ? 'Renovación' : 'Original'}</dd></div>
      {#if doc.motivo_cancelacion}<div><dt>Observaciones</dt><dd>{doc.motivo_cancelacion}</dd></div>{/if}
     </dl>
    </section>

    <section class="card">
     <h3>Acciones</h3>
     <div class="acciones">
      <button onclick={imprimir}>Imprimir / Descargar PDF</button>
      <button class="ghost-btn" onclick={descargar}>Guardar como PDF</button>
      <button class="ghost-btn" onclick={nuevaPestana}>Abrir en pestaña nueva</button>
      <button class="ghost-btn" onclick={() => copiar(doc.folio, 'Folio')}>Copiar folio</button>
      <button class="ghost-btn" onclick={compartir}>Copiar enlace</button>
      <button class="ghost-btn" onclick={verificar}>Verificar autenticidad</button>
      {#if esAdmin}
       <button class="ghost-btn" onclick={abrirEditar}>Editar información</button>
       <button class="ghost-btn" onclick={renovar}>Generar nueva versión</button>
       {#if d.vigencia_anios || d.fecha_vencimiento}<button class="ghost-btn" onclick={renovarVigencia}>Renovar vigencia</button>{/if}
       {#if doc.estado === 'vigente'}
        <button class="warn" onclick={() => cambiarEstado('suspendida')}>Suspender</button>
        <button class="danger" onclick={() => cambiarEstado('cancelado')}>Cancelar documento</button>
       {:else}
        <button class="ok" onclick={() => cambiarEstado('vigente')}>Reactivar</button>
       {/if}
      {/if}
     </div>
    </section>

    <section class="card">
     <h3>Historial de actividad</h3>
     {#if historial.length === 0}<p class="muted small">Sin registros todavía.</p>{/if}
     <ul class="hist">
      {#each historial as h (h.id)}
       <li>
        <b>{ACCION_LABEL[h.accion] || h.accion}</b>
        {#if h.detalle}<span class="muted"> — {h.detalle}</span>{/if}
        <div class="muted small">{new Date(h.created_at).toLocaleString('es-MX')} · {h.usuario_nombre || 'Sistema'}</div>
       </li>
      {/each}
     </ul>
    </section>
   </aside>
  </main>
 </div>
{/if}

<!-- Modal editar -->
{#if editando}
 <div class="overlay" onclick={() => (editando = false)}></div>
 <div class="modal">
  <div class="m-head"><b>Editar documento {doc.folio}</b><button class="x" onclick={() => (editando = false)}>×</button></div>
  <label>Titular<input bind:value={editForm.titular} /></label>
  <label>Datos del documento (JSON)<textarea rows="10" bind:value={editForm.datosJson} spellcheck="false"></textarea></label>
  <p class="muted small">El folio y el QR no cambian. Los cambios quedan en el historial.</p>
  <div class="acciones-finales">
   <button disabled={editSaving} onclick={guardarEditar}>{editSaving ? 'Guardando…' : 'Guardar cambios'}</button>
   <button class="ghost-btn" onclick={() => (editando = false)}>Cancelar</button>
  </div>
 </div>
{/if}

<style>
 .center { text-align: center; padding: 4rem; }
 .error-card { max-width: 480px; margin: 3rem auto; }
 .app { min-height: 100vh; background: oklch(0.96 0.01 220); }
 .top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: .8rem 1.4rem; background: linear-gradient(90deg, #14283f, #1b3a5c 60%, #2e7d74); color: #f2eee2; flex-wrap: wrap; }
 .brand { display: flex; align-items: center; gap: .8rem; }
 .brand img { width: 42px; height: 42px; border-radius: 8px; }
 .brand h1 { font-size: 1.05rem; margin: 0; }
 .agency { font-size: .7rem; opacity: .8; letter-spacing: .04em; text-transform: uppercase; }
 .top-right { display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; }
 .folio-chip { font-family: monospace; font-size: .8rem; background: rgba(255,255,255,.12); padding: .25rem .7rem; border-radius: 999px; }
 .estado-chip { font-size: .68rem; font-weight: 700; letter-spacing: .05em; padding: .2rem .7rem; border-radius: 999px; }
 .estado-ok { background: #dcfce7; color: #166534; }
 .estado-warn { background: #fef9c3; color: #854d0e; }
 .estado-bad { background: #fee2e2; color: #991b1b; }
 .layout { display: grid; grid-template-columns: 1fr 320px; gap: 1.2rem; padding: 1.2rem 1.4rem; align-items: start; }
 @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }

 /* ===== Visor ===== */
 .visor-wrap { background: #fff; border: 1px solid oklch(0.9 0.02 220); border-radius: 14px; overflow: hidden; }
 .visor-tools { display: flex; align-items: center; gap: .4rem; padding: .55rem .8rem; border-bottom: 1px solid oklch(0.92 0.02 220); background: oklch(0.98 0.005 220); flex-wrap: wrap; }
 .visor-tools button { padding: .35rem .7rem; border: 1px solid oklch(0.85 0.03 220); background: #fff; border-radius: 7px; font-size: .8rem; font-weight: 600; cursor: pointer; color: #24344d; }
 .visor-tools button.primary { background: #1b3a5c; color: #fff; border-color: #1b3a5c; }
 .zoom-lbl { font-size: .78rem; color: #666; min-width: 3rem; text-align: center; }
 .sep { width: 1px; height: 1.2rem; background: oklch(0.88 0.02 220); margin: 0 .3rem; }
 .visor { overflow: auto; max-height: calc(100vh - 170px); padding: 16px; background: repeating-conic-gradient(#eceae0 0% 25%, #f7f5ee 0% 50%) 0 0 / 24px 24px; }
 .doc-stage { transition: transform .15s ease; }

 /* ===== Panel ===== */
 .panel { display: flex; flex-direction: column; gap: .9rem; }
 .card { background: #fff; border: 1px solid oklch(0.9 0.02 220); border-radius: 14px; padding: 1rem 1.1rem; }
 .card h3 { margin: 0 0 .7rem; font-size: .82rem; text-transform: uppercase; letter-spacing: .06em; color: #1b3a5c; }
 dl { margin: 0; display: grid; gap: .45rem; }
 dl div { display: flex; justify-content: space-between; gap: .8rem; font-size: .84rem; }
 dt { color: #777; flex-shrink: 0; }
 dd { margin: 0; text-align: right; font-weight: 600; color: #24344d; }
 .mono { font-family: monospace; }
 .acciones { display: flex; flex-direction: column; gap: .45rem; }
 .acciones button, .acciones .ghost-btn { width: 100%; text-align: left; }
 button, .ghost-btn { padding: .5rem .8rem; border: 0; border-radius: 8px; background: #1b3a5c; color: #fff; font-weight: 600; cursor: pointer; font-size: .83rem; font-family: inherit; text-decoration: none; display: inline-block; }
 button.ghost-btn, .ghost-btn { background: #eef1f5; color: #24344d; }
 button.warn { background: #b45309; } button.danger { background: #b91c1c; } button.ok { background: #15803d; }
 .hist { list-style: none; margin: 0; padding: 0; display: grid; gap: .6rem; }
 .hist li { border-left: 3px solid #2e7d74; padding-left: .6rem; font-size: .82rem; }
 .muted { color: #777; } .small { font-size: .78rem; }
 .msg { margin: .8rem 1.4rem 0; padding: .6rem .9rem; background: #dcfce7; color: #166534; border-radius: 8px; font-size: .85rem; }
 .error { margin: .8rem 1.4rem 0; color: #b91c1c; }
 .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.5); z-index: 90; }
 .modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%); width: min(560px, 94vw); max-height: 88vh; overflow-y: auto; background: #fff; border-radius: 14px; padding: 1.2rem 1.4rem; z-index: 95; }
 .m-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .8rem; }
 .x { border: none; background: none; font-size: 1.1rem; cursor: pointer; color: #666; }
 .modal label { display: flex; flex-direction: column; gap: .25rem; font-size: .82rem; font-weight: 600; margin-bottom: .7rem; }
 .modal input, .modal textarea { padding: .5rem .6rem; border: 1px solid oklch(0.85 0.03 220); border-radius: 8px; font: inherit; font-weight: 400; font-family: inherit; }
 .modal textarea { font-family: monospace; font-size: .78rem; }
 .acciones-finales { display: flex; gap: .5rem; margin-top: .8rem; }
 a.ghost-btn { color: #f2eee2; border: 1px solid rgba(255,255,255,.4); }

 /* ===== Constancia ===== */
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

 /* ===== Credencial CR80 ===== */
 .cred-grid { display: flex; flex-direction: column; gap: 8mm; align-items: center; }
 .cred { position: relative; width: 85.6mm; height: 53.98mm; background: linear-gradient(135deg, #fdfcf8 0%, #f2efe6 100%); border: 0.4mm solid #1b3a5c; border-radius: 3mm; overflow: hidden; box-shadow: 0 2mm 6mm rgba(0,0,0,.15); page-break-after: always; }
 .cr-band { position: absolute; left: 0; top: 0; bottom: 0; width: 3mm; background: linear-gradient(180deg, #1b3a5c, #2e7d74); }
 .cr-top { display: flex; align-items: center; gap: 2.5mm; padding: 3mm 3mm 0 6mm; }
 .cr-logo { width: 12mm; height: 12mm; border-radius: 1.5mm; }
 .cr-agency b { display: block; font-size: 6.5pt; color: #1b3a5c; }
 .cr-agency span { font-size: 5pt; color: #777; }
 .cr-cuerpo { display: flex; gap: 3mm; padding: 2.5mm 3mm 0 6mm; align-items: center; }
 .cr-foto { width: 20mm; height: 24mm; border-radius: 2mm; border: 0.3mm solid #2e7d74; background: #e8e4d8; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 0.8mm #fff; }
 .cr-foto img { width: 100%; height: 100%; object-fit: cover; }
 .cr-iniciales { font-size: 14pt; font-weight: bold; color: #2e7d74; }
 .cr-info { display: flex; flex-direction: column; gap: .6mm; min-width: 0; }
 .cr-nombre { font-size: 8pt; color: #1b3a5c; line-height: 1.15; }
 .cr-info span { font-size: 5.8pt; color: #444; }
 .cr-leyenda { font-size: 4.8pt !important; letter-spacing: .4px; color: #2e7d74 !important; font-weight: bold; margin-top: 1mm; }
 .cr-folio { position: absolute; bottom: 1.5mm; right: 3mm; font-family: monospace; font-size: 5.5pt; color: #999; }
 .cr-back-info { padding: 4mm 4mm 0 6mm; height: 100%; display: flex; flex-direction: column; position: relative; }
 .cr-back-info h4 { margin: 0 0 2mm; font-size: 7.5pt; color: #1b3a5c; }
 .cr-back-info p { margin: 1mm 0; font-size: 6pt; color: #444; }
 .cr-aviso { font-size: 5pt !important; color: #8a6d3b !important; font-style: italic; margin-top: auto !important; }
 .cr-qr-back { position: absolute; left: 6mm; right: 3mm; bottom: 4mm; display: flex; flex-direction: column; align-items: center; gap: 1mm; }
 .cr-qr-back img { width: 20mm; height: 20mm; }
 .cr-qr-back span { font-size: 5pt; color: #666; text-align: center; }
 .cred-directivo { border-color: #8a6d1f; }
 .cred-directivo .cr-band { background: linear-gradient(180deg, #1b3a5c 0%, #2e7d74 60%, #c9a227 100%); }
 .cr-cargo { font-size: 9.5pt !important; font-weight: 800 !important; letter-spacing: 1.2px; color: #8a6d1f !important; text-transform: uppercase; }
 .cr-leyenda-oro { color: #8a6d1f !important; }
 .cr-firma-back { margin-top: auto; padding-bottom: 1.5mm; width: 45mm; }
 .cr-linea-firma { border-top: 0.3mm solid #333; margin-bottom: .8mm; }
 .cr-firma-back span { font-size: 5pt; color: #666; }

 @media print {
  .top, .visor-tools, .panel, .msg, .error, .overlay, .modal { display: none !important; }
  .app { background: #fff; }
  .layout { display: block; padding: 0; }
  .visor-wrap { border: 0; }
  .visor { max-height: none; overflow: visible; padding: 0; background: #fff; }
  .doc-stage { transform: none !important; }
  .constancia { margin: 0; border-width: 1mm; }
  .cred { box-shadow: none; }
 }
 @page { size: auto; margin: 10mm; }
</style>
