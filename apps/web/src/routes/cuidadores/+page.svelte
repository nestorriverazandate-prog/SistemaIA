<script>
 import { onMount } from 'svelte';
 import { api, getToken, setToken } from '$lib/api';
 import { sesion } from '$lib/sesion.svelte.js';

 const rol = $derived(sesion.user?.perfil?.rol || '');
 const esFamiliar = $derived(rol === 'familiar');
 const esCuidador = $derived(rol === 'staff' || rol === 'cuidador');
 const esAdmin = $derived(rol === 'admin');

 let perfil = $state(null);
 let loading = $state(true);
 let error = $state('');
 let msg = $state('');
 let grupos = $state([]);
 let solicitudes = $state([]);
 let jornadas = $state([]);
 let tarifas = $state([]);
 let showForm = $state(false);
 let jornadaSel = $state(null); // 'diurna' | 'nocturna'

 const form = $state({
  paciente_id: '', jornada: 'diurna', fecha_inicio: new Date().toISOString().slice(0, 10),
  dias_semana: '', frecuencia: 'ocasional', necesidades: '', nivel_dependencia: '',
  indicaciones: '', contacto_emergencia: ''
 });

 const EST_SOL = {
  pendiente: 'Pendiente de revisión', en_revision: 'En revisión', cotizacion: 'Cotización enviada',
  autorizada: 'Autorizada', rechazada: 'Rechazada', cancelada: 'Cancelada'
 };
 const EST_JORN = { programada: 'Programada', en_atencion: 'En atención', finalizada: 'Finalizada', cancelada: 'Cancelada' };

 async function cargar() {
  try {
   if (esFamiliar || esAdmin) {
    const [mf, sol, tar] = await Promise.all([
     esFamiliar ? api.misFamiliares().catch(() => ({ pacientes: [] })) : Promise.resolve({ pacientes: [] }),
     api.solicitudesCuidado().catch(() => ({ solicitudes: [] })),
     api.tarifasCuidado().catch(() => ({ tarifas: [] }))
    ]);
    grupos = mf.pacientes || [];
    solicitudes = sol.solicitudes || [];
    tarifas = tar.tarifas || [];
   }
   if (esCuidador || esAdmin) {
    const jr = await api.jornadasCuidado().catch(() => ({ jornadas: [] }));
    jornadas = jr.jornadas || [];
   }
   if (esFamiliar) {
    const jr = await api.jornadasCuidado().catch(() => ({ jornadas: [] }));
    jornadas = jr.jornadas || [];
   }
  } catch (e) { error = e.message; }
 }

 let enviandoSolicitud = $state(false);
 async function enviarSolicitud() {
  error = ''; msg = '';
  if (!form.paciente_id) { error = 'Selecciona al adulto mayor'; return; }
  if (enviandoSolicitud) return;
  enviandoSolicitud = true;
  try {
   await api.crearSolicitudCuidado(form);
   msg = 'Solicitud enviada. Estado: pendiente de revisión por la agencia.';
   showForm = false;
   Object.assign(form, { paciente_id: '', jornada: 'diurna', fecha_inicio: new Date().toISOString().slice(0, 10), dias_semana: '', frecuencia: 'ocasional', necesidades: '', nivel_dependencia: '', indicaciones: '', contacto_emergencia: '' });
   await cargar();
  } catch (e) { error = e.message; }
  finally { enviandoSolicitud = false; }
 }

 // ---- Cuidador: iniciar / finalizar ----
 async function iniciar(j) {
  error = '';
  try {
   let pos = {};
   if (navigator.geolocation) {
    try { const p = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })); pos = { lat: p.coords.latitude, lng: p.coords.longitude }; } catch {}
   }
   await api.iniciarJornada(j.id, pos);
   msg = 'Jornada iniciada. Se notificó al familiar y al directivo.';
   await cargar();
  } catch (e) { error = e.message; }
 }
 let reportando = $state(null);
 const rep = $state({ estado_general: '', actividades: '', alimentacion: '', movilidad: '', higiene: '', estado_emocional: '', incidencias: '', observaciones: '', recomendaciones: '' });
 function abrirReporte(j) { reportando = j; Object.keys(rep).forEach((k) => (rep[k] = '')); }
 async function finalizar(j) {
  error = '';
  try {
   await api.finalizarJornada(j.id, { ...rep });
   reportando = null;
   msg = 'Jornada finalizada y reporte enviado.';
   await cargar();
  } catch (e) { error = e.message; }
 }

 const solicitudesActivas = $derived(solicitudes.filter((s) => !['rechazada', 'cancelada'].includes(s.estado)));
 const solicitudesCerradas = $derived(solicitudes.filter((s) => ['rechazada', 'cancelada'].includes(s.estado)));
 const jornadasProximas = $derived(jornadas.filter((j) => j.estado === 'programada').sort((a, b) => a.fecha.localeCompare(b.fecha)));
 const jornadasActivas = $derived(jornadas.filter((j) => j.estado === 'en_atencion'));
 const jornadasHistorial = $derived(jornadas.filter((j) => ['finalizada', 'cancelada'].includes(j.estado)));
 const precioJornada = $derived((clave) => tarifas.find((t) => t.clave === clave)?.precio ?? null);

 onMount(async () => {
  if (!getToken()) { loading = false; return; }
  try { const { user: me } = await api.me(); perfil = me.perfil; sesion.user = sesion.user || me; await cargar(); }
  catch { setToken(null); }
  finally { loading = false; }
 });
</script>

<svelte:head><title>Cuidadores geriátricos — AGI</title></svelte:head>

<div class="wrap">
 <header class="dir-head">
  <div>
   <h1>Cuidadores geriátricos</h1>
   <p class="sub">Atención domiciliaria por jornadas diurnas y nocturnas de 12 horas</p>
  </div>
 </header>
 {#if error}<div class="err">{error}</div>{/if}
 {#if msg}<div class="okm">{msg}</div>{/if}

 {#if loading}
  <div class="card center"><p>Cargando…</p></div>
 {:else if esAdmin}
  <div class="card center">
   <h2>Gestión administrativa</h2>
   <p class="muted">Las solicitudes, asignaciones y tarifas se administran desde el panel de gestión.</p>
   <a class="btn-sec" href="/cuidadores-gestion">Ir a gestión de cuidadores</a>
  </div>
 {:else if esCuidador}
  <!-- ============ VISTA CUIDADOR ============ -->
  {#if jornadasActivas.length}
   <section class="card activa">
    <h2>Jornada en curso</h2>
    {#each jornadasActivas as j (j.id)}
     <div class="jornada-card en_atencion">
      <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem warn">EN ATENCIÓN</span></div>
      <p class="small">{j.jornada === 'diurna' ? '☀ Jornada diurna' : '☾ Jornada nocturna'} · {j.fecha} · {j.hora_inicio}–{j.hora_fin}</p>
      {#if j.direccion}<p class="small muted">{j.direccion}</p>{/if}
      {#if j.indicaciones}<p class="small"><b>Indicaciones:</b> {j.indicaciones}</p>{/if}
      <div class="acciones">
       <a class="mini" href="https://www.google.com/maps/search/?api=1&query={encodeURIComponent(j.direccion || (j.pacientes?.nombre || ''))}" target="_blank" rel="noopener">Cómo llegar</a>
       <button class="btn-fin" onclick={() => abrirReporte(j)}>FINALIZAR JORNADA</button>
      </div>
     </div>
    {/each}
   </section>
  {/if}

  <section class="card">
   <h2>Mis jornadas de atención ({jornadasProximas.length} próximas)</h2>
   {#each jornadasProximas as j (j.id)}
    <div class="jornada-card">
     <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem ok">PROGRAMADA</span></div>
     <p class="small">{j.jornada === 'diurna' ? '☀ Diurna 07:00–19:00' : '☾ Nocturna 19:00–07:00'} · {j.fecha} · {j.hora_inicio}–{j.hora_fin}</p>
     {#if j.pacientes?.direccion}<p class="small muted">{j.pacientes.direccion}</p>{/if}
     {#if j.pacientes?.telefono}<p class="small muted">Tel. paciente: {j.pacientes.telefono}</p>{/if}
     {#if j.actividades}<p class="small"><b>Actividades:</b> {j.actividades}</p>{/if}
     {#if j.indicaciones}<p class="small"><b>Indicaciones:</b> {j.indicaciones}</p>{/if}
     <div class="acciones">
      <a class="mini" href="https://www.google.com/maps/search/?api=1&query={encodeURIComponent(j.pacientes?.direccion || '')}" target="_blank" rel="noopener">Cómo llegar</a>
      <button class="btn-inicio" onclick={() => iniciar(j)}>INICIAR JORNADA</button>
     </div>
    </div>
   {:else}<p class="muted">No tienes jornadas programadas próximamente.</p>{/each}
  </section>

  {#if jornadasHistorial.length}
   <section class="card">
    <h2>Historial</h2>
    {#each jornadasHistorial.slice(0, 20) as j (j.id)}
     <div class="jornada-card done">
      <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem {j.estado === 'finalizada' ? 'ok' : 'bad'}">{EST_JORN[j.estado]}</span></div>
      <p class="small muted">{j.jornada} · {j.fecha}{j.llegada_at ? ' · Llegada ' + new Date(j.llegada_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}{j.salida_at ? ' · Salida ' + new Date(j.salida_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
      {#if j.reporte?.actividades}<p class="small"><b>Reporte:</b> {j.reporte.actividades}</p>{/if}
      {#if j.reporte?.incidencias}<p class="small neg"><b>Incidencias:</b> {j.reporte.incidencias}</p>{/if}
     </div>
    {/each}
   </section>
  {/if}

 {:else}
  <!-- ============ VISTA FAMILIAR ============ -->
  {#if !grupos.length}
   <div class="card center"><p class="muted">No tienes adultos mayores vinculados. El directivo debe autorizar la vinculación.</p></div>
  {:else}
   <section class="card">
    <h2>Solicitar cuidador</h2>
    {#if !showForm}
     <div class="jornada-cards">
      <button class="jornada-card-btn dia" onclick={() => { jornadaSel = 'diurna'; showForm = true; form.jornada = 'diurna'; }}>
       <span class="j-icon">☀</span>
       <strong>Jornada diurna</strong>
       <span>7:00 a.m. – 7:00 p.m.</span>
       <em>12 horas · atención y acompañamiento durante el día · supervisión de actividades cotidianas</em>
       {#if precioJornada('jornada_diurna') != null}<b class="precio">${Number(precioJornada('jornada_diurna')).toLocaleString('es-MX')}/jornada</b>{/if}
      </button>
      <button class="jornada-card-btn noche" onclick={() => { jornadaSel = 'nocturna'; showForm = true; form.jornada = 'nocturna'; }}>
       <span class="j-icon">☾</span>
       <strong>Jornada nocturna</strong>
       <span>7:00 p.m. – 7:00 a.m.</span>
       <em>12 horas · supervisión durante la noche · acompañamiento y asistencia en el descanso</em>
       {#if precioJornada('jornada_nocturna') != null}<b class="precio">${Number(precioJornada('jornada_nocturna')).toLocaleString('es-MX')}/jornada</b>{/if}
      </button>
     </div>
     <p class="muted small">Las jornadas son de 12 horas. La cobertura se organiza conforme a la legislación laboral aplicable, incluyendo descansos y relevos del personal.</p>
    {:else}
     <form class="sol-form" onsubmit={(e) => { e.preventDefault(); enviarSolicitud(); }}>
      <h3>{form.jornada === 'diurna' ? '☀ Jornada diurna' : '☾ Jornada nocturna'} — nueva solicitud</h3>
      <div class="frow">
       <label class="grow">Adulto mayor *
        <select bind:value={form.paciente_id} required>
         <option value="">Selecciona…</option>
         {#each grupos as g (g.paciente.id)}<option value={g.paciente.id}>{g.paciente.nombre} {g.paciente.apellido}</option>{/each}
        </select>
       </label>
       <label>Fecha de inicio *<input type="date" bind:value={form.fecha_inicio} required /></label>
       <label>Frecuencia
        <select bind:value={form.frecuencia}><option value="ocasional">Ocasional</option><option value="semanal">Semanal</option><option value="recurrente">Recurrente</option></select>
       </label>
      </div>
      <div class="frow">
       <label class="grow">Días que necesita el servicio <input bind:value={form.dias_semana} placeholder="Ej. lunes, miércoles y viernes · o 'diario'" /></label>
       <label class="grow">Nivel de dependencia
        <select bind:value={form.nivel_dependencia}><option value="">—</option><option>Independiente</option><option>Dependencia leve</option><option>Dependencia moderada</option><option>Dependencia severa</option><option>Gran dependencia</option></select>
       </label>
      </div>
      <div class="frow">
       <label class="grow">Necesidades del adulto mayor <textarea bind:value={form.necesidades} rows="2" placeholder="Ej. ayuda para comer, medicación, acompañamiento…"></textarea></label>
      </div>
      <div class="frow">
       <label class="grow">Indicaciones importantes <textarea bind:value={form.indicaciones} rows="2" placeholder="Rutinas, preferencias, alertas médicas…"></textarea></label>
       <label class="grow">Contacto para emergencias <input bind:value={form.contacto_emergencia} placeholder="Nombre y teléfono" /></label>
      </div>
      <div class="acciones">
       <button class="btn-main" disabled={enviandoSolicitud}>{enviandoSolicitud ? 'Enviando…' : 'Solicitar cuidador'}</button>
       <button type="button" class="mini ghost" onclick={() => (showForm = false)}>Cancelar</button>
      </div>
     </form>
    {/if}
   </section>

   <!-- Mis solicitudes -->
   <section class="card">
    <h2>Mis solicitudes</h2>
    {#each solicitudesActivas as s (s.id)}
     <div class="sol-card">
      <div class="j-head">
       <strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong>
       <span class="sem {s.estado === 'autorizada' ? 'ok' : s.estado === 'rechazada' ? 'bad' : 'warn'}">{EST_SOL[s.estado]}</span>
      </div>
      <p class="small">{s.jornada === 'diurna' ? '☀ Diurna' : '☾ Nocturna'} · inicia {s.fecha_inicio} · {s.frecuencia}{s.dias_semana ? ' · ' + s.dias_semana : ''}</p>
      {#if s.cotizacion}<p class="small"><b>Cotización:</b> ${Number(s.cotizacion).toLocaleString('es-MX')}</p>{/if}
      {#if s.motivo_rechazo}<p class="small neg"><b>Motivo:</b> {s.motivo_rechazo}</p>{/if}
     </div>
    {/each}
    {#if !solicitudesActivas.length}<p class="muted">Sin solicitudes activas.</p>{/if}
    {#if solicitudesCerradas.length}
     <details><summary class="muted small">Ver rechazadas/canceladas ({solicitudesCerradas.length})</summary>
      {#each solicitudesCerradas as s (s.id)}
       <div class="sol-card done"><div class="j-head"><strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong><span class="sem bad">{EST_SOL[s.estado]}</span></div><p class="small muted">{s.jornada} · {s.motivo_rechazo || ''}</p></div>
      {/each}
     </details>
    {/if}
   </section>

   <!-- Seguimiento de mi servicio -->
   <section class="card">
    <h2>Seguimiento de mi servicio</h2>
    {#each jornadasProximas as j (j.id)}
     <div class="jornada-card">
      <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem ok">PROGRAMADA</span></div>
      <p class="small">{j.jornada === 'diurna' ? '☀ Diurna 07:00–19:00' : '☾ Nocturna 19:00–07:00'} · {j.fecha} · {j.hora_inicio}–{j.hora_fin}</p>
      {#if j.perfiles?.nombre}
       <div class="cuidador-info">
        <div>
         <strong>{j.perfiles.nombre}</strong>
         {#if j.perfiles.profesion}<span class="muted small"> · {j.perfiles.profesion}</span>{/if}
         <p class="muted small">Cuidador asignado · contacta a la agencia para cualquier comunicación directa</p>
        </div>
       </div>
      {:else}
       <p class="muted small">Cuidador por asignar — te notificaremos cuando se confirme.</p>
      {/if}
     </div>
    {/each}
    {#each jornadasActivas as j (j.id)}
     <div class="jornada-card en_atencion">
      <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem warn">EN ATENCIÓN</span></div>
      <p class="small">{j.jornada === 'diurna' ? '☀ Diurna' : '☾ Nocturna'} · {j.fecha}</p>
      {#if j.llegada_at}<p class="small">Llegada: {new Date(j.llegada_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>{/if}
     </div>
    {/each}
    {#each jornadasHistorial.slice(0, 10) as j (j.id)}
     <div class="jornada-card done">
      <div class="j-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem {j.estado === 'finalizada' ? 'ok' : 'bad'}">{EST_JORN[j.estado]}</span></div>
      <p class="small muted">{j.jornada} · {j.fecha}{j.salida_at ? ' · Finalizó ' + new Date(j.salida_at).toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
      {#if j.reporte}
       <details><summary class="mini ghost" style="display:inline-block">Ver reporte de atención</summary>
        <div class="reporte">
         {#if j.reporte.estado_general}<p class="small"><b>Estado general:</b> {j.reporte.estado_general}</p>{/if}
         {#if j.reporte.actividades}<p class="small"><b>Actividades:</b> {j.reporte.actividades}</p>{/if}
         {#if j.reporte.alimentacion}<p class="small"><b>Alimentación:</b> {j.reporte.alimentacion}</p>{/if}
         {#if j.reporte.movilidad}<p class="small"><b>Movilidad:</b> {j.reporte.movilidad}</p>{/if}
         {#if j.reporte.higiene}<p class="small"><b>Higiene:</b> {j.reporte.higiene}</p>{/if}
         {#if j.reporte.estado_emocional}<p class="small"><b>Estado emocional:</b> {j.reporte.estado_emocional}</p>{/if}
         {#if j.reporte.incidencias}<p class="small neg"><b>Incidencias:</b> {j.reporte.incidencias}</p>{/if}
         {#if j.reporte.observaciones}<p class="small"><b>Observaciones:</b> {j.reporte.observaciones}</p>{/if}
         {#if j.reporte.recomendaciones}<p class="small"><b>Recomendaciones:</b> {j.reporte.recomendaciones}</p>{/if}
        </div>
       </details>
      {/if}
     </div>
    {/each}
    {#if !jornadasProximas.length && !jornadasActivas.length && !jornadasHistorial.length}
     <p class="muted">Aún no tienes servicios de cuidador programados.</p>
    {/if}
   </section>
  {/if}
 {/if}
</div>

{#if reportando}
 <div class="overlay" role="presentation" onclick={() => (reportando = null)}>
  <div class="sheet" onclick={(e) => e.stopPropagation()}>
   <h3>Reporte de atención — {reportando.pacientes?.nombre} {reportando.pacientes?.apellido}</h3>
   <p class="muted small">{reportando.jornada} · {reportando.fecha}</p>
   <div class="rep-form">
    <label>Estado general observado
     <select bind:value={rep.estado_general}><option value="">—</option><option>Bueno</option><option>Regular</option><option>Requiere atención</option></select>
    </label>
    <label>Actividades realizadas <textarea bind:value={rep.actividades} rows="2"></textarea></label>
    <label>Alimentación e hidratación <textarea bind:value={rep.alimentacion} rows="2"></textarea></label>
    <label>Movilidad y desplazamientos <textarea bind:value={rep.movilidad} rows="2"></textarea></label>
    <label>Higiene y cuidados personales <textarea bind:value={rep.higiene} rows="2"></textarea></label>
    <label>Estado emocional observado <textarea bind:value={rep.estado_emocional} rows="2"></textarea></label>
    <label>Incidencias presentadas <textarea bind:value={rep.incidencias} rows="2" placeholder="Ninguna / describir…"></textarea></label>
    <label>Observaciones para el siguiente turno <textarea bind:value={rep.observaciones} rows="2"></textarea></label>
    <label>Recomendaciones de seguimiento <textarea bind:value={rep.recomendaciones} rows="2"></textarea></label>
   </div>
   <div class="acciones">
    <button class="btn-fin" onclick={() => finalizar(reportando)}>ENVIAR Y FINALIZAR JORNADA</button>
    <button class="mini ghost" onclick={() => (reportando = null)}>Cancelar</button>
   </div>
  </div>
 </div>
{/if}

<style>
 .wrap { max-width: 960px; margin: 0 auto; padding: 26px 24px 60px; }
 .dir-head { margin-bottom: 18px; }
 .dir-head h1 { margin: 0; font-size: 24px; color: #0d3a5c; }
 .sub { margin: 4px 0 0; color: #7a8694; font-size: 13px; }
 .err { background: #fdecea; color: #c0392b; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
 .okm { background: #e5f5ec; color: #14663f; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
 .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13,58,92,.05); margin-bottom: 18px; }
 .card h2 { margin: 0 0 14px; font-size: 16px; color: #0d3a5c; }
 .card.activa { border-left: 4px solid #1e8e5a; }
 .center { text-align: center; padding: 40px 20px; color: #4a5a68; }
 .muted { color: #8a94a0; font-size: 12.5px; }
 .neg { color: #c0392b; }
 .btn-sec { display: inline-block; padding: 10px 18px; border-radius: 10px; background: #0d3a5c; color: #fff; font-weight: 700; font-size: 13px; text-decoration: none; }
 .small { font-size: 12.5px; color: #4a5a68; margin: 4px 0; }

 .jornada-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 10px; }
 .jornada-card-btn { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 20px; border-radius: 14px; border: 2px solid #e9e4d8; background: #fff; cursor: pointer; text-align: left; font: inherit; transition: transform .15s, box-shadow .15s; }
 .jornada-card-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(13,58,92,.12); }
 .jornada-card-btn.dia { border-color: #d4af37; background: linear-gradient(135deg, #fffdf5, #fdf8ea); }
 .jornada-card-btn.noche { border-color: #0d3a5c; background: linear-gradient(135deg, #f4f8fd, #eef3fa); }
 .j-icon { font-size: 26px; }
 .jornada-card-btn strong { font-size: 16px; color: #0d3a5c; }
 .jornada-card-btn span { font-size: 12.5px; color: #4a5a68; }
 .jornada-card-btn em { font-style: normal; font-size: 11.5px; color: #8a94a0; }
 .precio { color: #14663f; font-size: 15px; }

 .sol-form { display: flex; flex-direction: column; gap: 12px; }
 .sol-form h3 { margin: 0; font-size: 15px; color: #0d3a5c; }
 .frow { display: flex; gap: 12px; flex-wrap: wrap; }
 .frow label { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: #4a5a68; text-transform: uppercase; letter-spacing: .03em; }
 .frow label.grow { flex: 1; min-width: 200px; }
 .frow input, .frow select, .frow textarea { padding: 9px 12px; border: 1px solid #ddd6c4; border-radius: 9px; font-size: 13px; font-weight: 500; }
 .btn-main { align-self: flex-start; padding: 11px 22px; border: none; border-radius: 10px; background: #0d3a5c; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
 .acciones { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; align-items: center; }
 .mini { padding: 5px 11px; border: none; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; text-decoration: none; display: inline-block; }
 .mini.ghost { background: #fff; border: 1px solid #ddd6c4; }
 .btn-inicio { padding: 10px 18px; border: none; border-radius: 10px; background: #1e8e5a; color: #fff; font-size: 13px; font-weight: 800; cursor: pointer; letter-spacing: .03em; }
 .btn-fin { padding: 10px 18px; border: none; border-radius: 10px; background: #c0392b; color: #fff; font-size: 13px; font-weight: 800; cursor: pointer; letter-spacing: .03em; }

 .sol-card, .jornada-card { border: 1px solid #eee8d8; border-radius: 12px; padding: 14px; margin-bottom: 10px; }
 .sol-card.done, .jornada-card.done { opacity: .7; }
 .jornada-card.en_atencion { border-color: #1e8e5a; background: #f4fbf7; }
 .j-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; color: #0d3a5c; margin-bottom: 4px; flex-wrap: wrap; }
 .sem { font-size: 10.5px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
 .sem-ok { background: #e5f5ec; color: #14663f; }
 .sem-warn { background: #fdf3e0; color: #8a5a10; }
 .sem-bad { background: #fdecea; color: #96281b; }
 .cuidador-info { display: flex; gap: 10px; align-items: center; margin-top: 8px; padding: 10px; background: #f8f6f0; border-radius: 10px; }
 .reporte { margin-top: 8px; padding: 10px; background: #f8f6f0; border-radius: 10px; }
 .overlay { position: fixed; inset: 0; background: rgba(13,30,50,.5); display: flex; align-items: flex-start; justify-content: center; z-index: 60; padding: 2rem 1rem; overflow-y: auto; }
 .sheet { background: #fff; border-radius: 16px; padding: 22px; max-width: 640px; width: 100%; }
 .sheet h3 { margin: 0 0 6px; color: #0d3a5c; font-size: 17px; }
 .rep-form { display: flex; flex-direction: column; gap: 10px; margin: 14px 0; }
 .rep-form label { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
 .rep-form textarea, .rep-form select { padding: 9px 12px; border: 1px solid #ddd6c4; border-radius: 9px; font-size: 13px; font-weight: 500; }
 details summary { cursor: pointer; }
 @media (max-width: 700px) { .jornada-cards { grid-template-columns: 1fr; } }
</style>
