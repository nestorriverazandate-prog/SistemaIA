<script>
 import { onMount } from 'svelte';
 import { api, getToken, setToken } from '$lib/api';
 import { sesion } from '$lib/sesion.svelte.js';

 const esAdmin = $derived(sesion.user?.perfil?.rol === 'admin');
 let loading = $state(true);
 let error = $state('');
 let msg = $state('');
 let tab = $state('solicitudes');
 let solicitudes = $state([]);
 let jornadas = $state([]);
 let tarifas = $state([]);
 let trabajadores = $state([]);
 let pacientes = $state([]);

 // Form nueva jornada
 let showJornada = $state(false);
 let jornadaForm = $state({ solicitud_id: '', paciente_id: '', cuidador_id: '', jornada: 'diurna', fecha: new Date().toISOString().slice(0, 10), hora_inicio: '07:00', hora_fin: '19:00', actividades: '', indicaciones: '' });
 // Edición rápida de jornada
 let editando = $state(null);
 const editForm = $state({ cuidador_id: '', fecha: '', hora_inicio: '', hora_fin: '', actividades: '', indicaciones: '' });

 const EST_SOL = { pendiente: 'Pendiente', en_revision: 'En revisión', cotizacion: 'Cotización', autorizada: 'Autorizada', rechazada: 'Rechazada', cancelada: 'Cancelada' };
 const EST_JORN = { programada: 'Programada', en_atencion: 'En atención', finalizada: 'Finalizada', cancelada: 'Cancelada' };
 const JORN_LABEL = { diurna: '☀ Diurna', nocturna: '☾ Nocturna' };

 async function cargar() {
  try {
   const [sol, jor, tar, dir, pac] = await Promise.all([
    api.solicitudesCuidado().catch(() => ({ solicitudes: [] })),
    api.jornadasCuidado('?desde=2000-01-01').catch(() => ({ jornadas: [] })),
    api.tarifasCuidado().catch(() => ({ tarifas: [] })),
    api.directorio().catch(() => ({ trabajadores: [] })),
    api.pacientes().catch(() => ({ pacientes: [] }))
   ]);
   solicitudes = sol.solicitudes || [];
   jornadas = jor.jornadas || [];
   tarifas = tar.tarifas || [];
   trabajadores = dir.trabajadores || [];
   pacientes = pac.pacientes || [];
  } catch (e) { error = e.message; }
 }

 // ---- Acciones sobre solicitudes ----
 async function accionSol(s, accion) {
  error = '';
  let body = { accion };
  if (accion === 'cotizar') {
   const c = prompt(`Cotización para ${s.pacientes?.nombre || 'el servicio'} (jornada ${s.jornada}):`);
   if (c == null) return;
   body.cotizacion = Number(c);
   if (!(body.cotizacion > 0)) { error = 'Monto inválido'; return; }
  }
  if (accion === 'rechazar' || accion === 'cancelar') {
   const mot = prompt(accion === 'rechazar' ? 'Motivo del rechazo (el familiar lo verá):' : 'Motivo de la cancelación:');
   if (!mot) return;
   body.motivo = mot;
  }
  try { await api.actualizarSolicitudCuidado(s.id, body); await cargar(); }
  catch (e) { error = e.message; }
 }
 function programarDesde(s) {
  jornadaForm = { solicitud_id: s.id, paciente_id: s.paciente_id, cuidador_id: '', jornada: s.jornada, fecha: s.fecha_inicio || new Date().toISOString().slice(0, 10), hora_inicio: s.jornada === 'diurna' ? '07:00' : '19:00', hora_fin: s.jornada === 'diurna' ? '19:00' : '07:00', actividades: '', indicaciones: s.indicaciones || '' };
  tab = 'jornadas'; showJornada = true;
 }

 // ---- Jornadas ----
 async function crearJornada() {
  error = '';
  if (!jornadaForm.paciente_id) { error = 'Selecciona el paciente'; return; }
  try {
   await api.crearJornadaCuidado(jornadaForm);
   msg = 'Jornada creada';
   showJornada = false;
   await cargar();
  } catch (e) { error = e.message; }
 }
 function abrirEdit(j) {
  editando = j;
  Object.assign(editForm, { cuidador_id: j.cuidador_id || '', fecha: j.fecha, hora_inicio: j.hora_inicio || '', hora_fin: j.hora_fin || '', actividades: j.actividades || '', indicaciones: j.indicaciones || '' });
 }
 async function guardarEdit() {
  error = '';
  try { await api.actualizarJornadaCuidado(editando.id, editForm); editando = null; await cargar(); }
  catch (e) { error = e.message; }
 }
 async function cancelarJornada(j) {
  if (!confirm(`¿Cancelar la jornada del ${j.fecha} para ${j.pacientes?.nombre}?`)) return;
  try { await api.actualizarJornadaCuidado(j.id, { estado: 'cancelada' }); await cargar(); }
  catch (e) { error = e.message; }
 }

 // ---- Tarifas ----
 async function guardarTarifas() {
  error = '';
  try { const r = await api.guardarTarifasCuidado(tarifas); tarifas = r.tarifas || []; msg = 'Tarifas actualizadas'; }
  catch (e) { error = e.message; }
 }

 const solPendientes = $derived(solicitudes.filter((s) => ['pendiente', 'en_revision'].includes(s.estado)));
 const solCoti = $derived(solicitudes.filter((s) => s.estado === 'cotizacion'));
 const solAutorizadas = $derived(solicitudes.filter((s) => s.estado === 'autorizada'));
 const solCerradas = $derived(solicitudes.filter((s) => ['rechazada', 'cancelada'].includes(s.estado)));
 const jornProximas = $derived(jornadas.filter((j) => j.estado !== 'finalizada' && j.estado !== 'cancelada').sort((a, b) => a.fecha.localeCompare(b.fecha)));
 const jornFinalizadas = $derived(jornadas.filter((j) => j.estado === 'finalizada').slice(0, 30));
 const sinAsignar = $derived(jornProximas.filter((j) => !j.cuidador_id));
 const nombreCuidador = (id) => trabajadores.find((t) => t.id === id)?.nombre || trabajadores.find((t) => t.id === id)?.email || '—';

 onMount(async () => {
  if (!getToken()) { loading = false; return; }
  try { const { user: me } = await api.me(); sesion.user = sesion.user || me; if (!esAdmin) { loading = false; return; } await cargar(); }
  catch { setToken(null); }
  finally { loading = false; }
 });
</script>

<svelte:head><title>Gestión de cuidadores — AGI</title></svelte:head>

<div class="wrap">
 <header class="dir-head">
  <div>
   <h1>Gestión de cuidadores</h1>
   <p class="sub">Solicitudes, asignaciones y tarifas del servicio de cuidadores geriátricos</p>
  </div>
  {#if sinAsignar.length}<span class="alerta-chip">⚠ {sinAsignar.length} jornada(s) sin cuidador</span>{/if}
 </header>
 {#if error}<div class="err">{error}</div>{/if}
 {#if msg}<div class="okm">{msg}</div>{/if}

 {#if loading}
  <div class="card center"><p>Cargando…</p></div>
 {:else if !esAdmin}
  <div class="card center"><h2>Acceso restringido</h2><p class="muted">Solo el directivo.</p><a class="btn-sec" href="/">Volver</a></div>
 {:else}
  <nav class="tabs">
   <button class="tab" class:on={tab === 'solicitudes'} onclick={() => (tab = 'solicitudes')}>Solicitudes ({solicitudes.length})</button>
   <button class="tab" class:on={tab === 'jornadas'} onclick={() => (tab = 'jornadas')}>Jornadas ({jornadas.length})</button>
   <button class="tab" class:on={tab === 'tarifas'} onclick={() => (tab = 'tarifas')}>Tarifas</button>
  </nav>

  {#if tab === 'solicitudes'}
   <!-- Pendientes de revisión -->
   <section class="card">
    <h2>Pendientes de revisión ({solPendientes.length})</h2>
    {#each solPendientes as s (s.id)}
     <div class="item">
      <div class="i-head"><strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong><span class="sem warn">{EST_SOL[s.estado]}</span></div>
      <p class="small">{s.jornada === 'diurna' ? '☀ Diurna 7–19h' : '☾ Nocturna 19–7h'} · inicia {s.fecha_inicio} · {s.frecuencia}{s.dias_semana ? ' · ' + s.dias_semana : ''} · por {s.perfiles?.nombre}</p>
      {#if s.necesidades}<p class="small"><b>Necesidades:</b> {s.necesidades}</p>{/if}
      {#if s.nivel_dependencia}<p class="small"><b>Dependencia:</b> {s.nivel_dependencia}</p>{/if}
      {#if s.indicaciones}<p class="small"><b>Indicaciones:</b> {s.indicaciones}</p>{/if}
      {#if s.contacto_emergencia}<p class="small"><b>Emergencia:</b> {s.contacto_emergencia}</p>{/if}
      <div class="acciones">
       <button class="mini" onclick={() => accionSol(s, 'revisar')}>Marcar en revisión</button>
       <button class="mini ok" onclick={() => accionSol(s, 'cotizar')}>Enviar cotización</button>
       <button class="mini ghost" onclick={() => accionSol(s, 'rechazar')}>Rechazar</button>
      </div>
     </div>
    {:else}<p class="muted">Sin solicitudes pendientes.</p>{/each}
   </section>

   <!-- Cotizadas esperando autorización -->
   <section class="card">
    <h2>Cotizadas — por autorizar ({solCoti.length})</h2>
    {#each solCoti as s (s.id)}
     <div class="item">
      <div class="i-head"><strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong><span class="sem warn">Cotización ${Number(s.cotizacion || 0).toLocaleString('es-MX')}</span></div>
      <p class="small">{s.jornada === 'diurna' ? '☀ Diurna' : '☾ Nocturna'} · {s.frecuencia} · por {s.perfiles?.nombre}</p>
      <div class="acciones">
       <button class="mini ok" onclick={() => accionSol(s, 'autorizar')}>Autorizar servicio</button>
       <button class="mini" onclick={() => accionSol(s, 'cotizar')}>Ajustar cotización</button>
       <button class="mini ghost" onclick={() => accionSol(s, 'rechazar')}>Rechazar</button>
      </div>
     </div>
    {:else}<p class="muted">Ninguna.</p>{/each}
   </section>

   <!-- Autorizadas: programar jornadas -->
   <section class="card">
    <h2>Autorizadas ({solAutorizadas.length})</h2>
    {#each solAutorizadas as s (s.id)}
     <div class="item">
      <div class="i-head"><strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong><span class="sem ok">Autorizada{s.cotizacion ? ' · $' + Number(s.cotizacion).toLocaleString('es-MX') : ''}</span></div>
      <p class="small">{s.jornada === 'diurna' ? '☀ Diurna' : '☾ Nocturna'} · inicia {s.fecha_inicio} · {s.frecuencia} · por {s.perfiles?.nombre}</p>
      <div class="acciones">
       <button class="mini" onclick={() => programarDesde(s)}>+ Programar jornada</button>
       <button class="mini ghost" onclick={() => accionSol(s, 'cancelar')}>Cancelar</button>
      </div>
     </div>
    {:else}<p class="muted">Ninguna autorizada pendiente de programación.</p>{/each}
   </section>

   {#if solCerradas.length}
    <section class="card">
     <h2>Cerradas ({solCerradas.length})</h2>
     {#each solCerradas.slice(0, 15) as s (s.id)}
      <div class="item done"><div class="i-head"><strong>{s.pacientes?.nombre} {s.pacientes?.apellido}</strong><span class="sem bad">{EST_SOL[s.estado]}</span></div><p class="small muted">{s.jornada} · {s.motivo_rechazo || ''}</p></div>
     {/each}
    </section>
   {/if}

  {:else if tab === 'jornadas'}
   <section class="card">
    <div class="card-head">
     <h2>Jornadas programadas y en curso</h2>
     <button class="btn-sec" onclick={() => { showJornada = !showJornada; if (showJornada) jornadaForm = { solicitud_id: '', paciente_id: '', cuidador_id: '', jornada: 'diurna', fecha: new Date().toISOString().slice(0, 10), hora_inicio: '07:00', hora_fin: '19:00', actividades: '', indicaciones: '' }; }}>+ Nueva jornada</button>
    </div>
    {#if showJornada}
     <form class="plan-form" onsubmit={(e) => { e.preventDefault(); crearJornada(); }}>
      <div class="frow">
       <label class="grow">Paciente *
        <select bind:value={jornadaForm.paciente_id} required><option value="">Selecciona…</option>{#each pacientes as p}<option value={p.id}>{p.nombre} {p.apellido}</option>{/each}</select>
       </label>
       <label>Cuidador
        <select bind:value={jornadaForm.cuidador_id}><option value="">— Sin asignar —</option>{#each trabajadores as t}<option value={t.id}>{t.nombre || t.email}{t.profesion ? ' · ' + t.profesion : ''}</option>{/each}</select>
       </label>
       <label>Jornada
        <select bind:value={jornadaForm.jornada} onchange={() => { jornadaForm.hora_inicio = jornadaForm.jornada === 'diurna' ? '07:00' : '19:00'; jornadaForm.hora_fin = jornadaForm.jornada === 'diurna' ? '19:00' : '07:00'; }}><option value="diurna">Diurna 7–19</option><option value="nocturna">Nocturna 19–7</option></select>
       </label>
      </div>
      <div class="frow">
       <label>Fecha *<input type="date" bind:value={jornadaForm.fecha} required /></label>
       <label>Entrada <input type="time" bind:value={jornadaForm.hora_inicio} /></label>
       <label>Salida <input type="time" bind:value={jornadaForm.hora_fin} /></label>
      </div>
      <div class="frow">
       <label class="grow">Actividades <input bind:value={jornadaForm.actividades} placeholder="Qué debe hacer el cuidador" /></label>
       <label class="grow">Indicaciones <input bind:value={jornadaForm.indicaciones} placeholder="Rutinas, medicación, alertas…" /></label>
      </div>
      <button class="btn-sec">Crear jornada</button>
     </form>
    {/if}
    {#each jornProximas as j (j.id)}
     <div class="item" class:done={j.estado === 'cancelada'}>
      <div class="i-head">
       <strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong>
       <span class="sem {j.estado === 'en_atencion' ? 'warn' : j.estado === 'programada' ? 'ok' : 'bad'}">{EST_JORN[j.estado]} · {JORN_LABEL[j.jornada]}</span>
      </div>
      <p class="small"><b>Fecha:</b> {j.fecha} · {j.hora_inicio}–{j.hora_fin} · <b>Cuidador:</b> {j.cuidador_id ? nombreCuidador(j.cuidador_id) : '⚠ sin asignar'}</p>
      {#if j.pacientes?.direccion}<p class="small muted">{j.pacientes.direccion}</p>{/if}
      {#if j.llegada_at}<p class="small">Llegada: {new Date(j.llegada_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>{/if}
      {#if j.salida_at}<p class="small">Salida: {new Date(j.salida_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>{/if}
      {#if j.indicaciones}<p class="small"><b>Indicaciones:</b> {j.indicaciones}</p>{/if}
      {#if j.reporte}<details><summary class="mini ghost" style="display:inline-block">Reporte de atención</summary><div class="reporte">{#each Object.entries(j.reporte) as [k, v]}{#if v}<p class="small"><b>{k}:</b> {v}</p>{/if}{/each}</div></details>{/if}
      {#if j.estado !== 'finalizada' && j.estado !== 'cancelada'}
       <div class="acciones">
        <button class="mini" onclick={() => abrirEdit(j)}>{editando?.id === j.id ? 'Cerrando…' : 'Editar / reasignar'}</button>
        <button class="mini ghost" onclick={() => cancelarJornada(j)}>Cancelar</button>
       </div>
      {/if}
      {#if editando?.id === j.id}
       <div class="edit-box">
        <div class="frow">
         <label>Cuidador <select bind:value={editForm.cuidador_id}><option value="">— Sin asignar —</option>{#each trabajadores as t}<option value={t.id}>{t.nombre || t.email}</option>{/each}</select></label>
         <label>Fecha <input type="date" bind:value={editForm.fecha} /></label>
         <label>Entrada <input type="time" bind:value={editForm.hora_inicio} /></label>
         <label>Salida <input type="time" bind:value={editForm.hora_fin} /></label>
        </div>
        <div class="frow">
         <label class="grow">Actividades <input bind:value={editForm.actividades} /></label>
         <label class="grow">Indicaciones <input bind:value={editForm.indicaciones} /></label>
        </div>
        <div class="acciones"><button class="mini ok" onclick={guardarEdit}>Guardar</button><button class="mini ghost" onclick={() => (editando = null)}>Cancelar</button></div>
       </div>
      {/if}
     </div>
    {:else}<p class="muted">Sin jornadas programadas.</p>{/each}
   </section>

   {#if jornFinalizadas.length}
    <section class="card">
     <h2>Jornadas finalizadas recientes</h2>
     {#each jornFinalizadas as j (j.id)}
      <div class="item done"><div class="i-head"><strong>{j.pacientes?.nombre} {j.pacientes?.apellido}</strong><span class="sem ok">Finalizada · {j.fecha}</span></div><p class="small muted">{JORN_LABEL[j.jornada]} · {j.cuidador_id ? nombreCuidador(j.cuidador_id) : '—'}{j.salida_at ? ' · ' + new Date(j.salida_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</p></div>
     {/each}
    </section>
   {/if}

  {:else if tab === 'tarifas'}
   <section class="card">
    <h2>Tarifas del servicio de cuidadores</h2>
    <p class="muted">Los precios son administrables — el familiar ve la cotización que tú autorices.</p>
    <div class="tabla-wrap">
     <table class="tabla">
      <thead><tr><th>Servicio</th><th>Descripción</th><th>Precio ($)</th></tr></thead>
      <tbody>
       {#each tarifas as t (t.clave)}
        <tr>
         <td><b>{t.nombre}</b></td>
         <td class="muted">{t.descripcion || '—'}</td>
         <td><input type="number" step="0.01" min="0" class="precio-in" bind:value={t.precio} /></td>
        </tr>
       {/each}
      </tbody>
     </table>
    </div>
    <button class="btn-sec" style="margin-top:14px" onclick={guardarTarifas}>Guardar tarifas</button>
   </section>
  {/if}
 {/if}
</div>

<style>
 .wrap { max-width: 960px; margin: 0 auto; padding: 26px 24px 60px; }
 .dir-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap; }
 .dir-head h1 { margin: 0; font-size: 24px; color: #0d3a5c; }
 .sub { margin: 4px 0 0; color: #7a8694; font-size: 13px; }
 .alerta-chip { background: #fdecea; color: #96281b; padding: 8px 14px; border-radius: 20px; font-size: 12.5px; font-weight: 700; }
 .err { background: #fdecea; color: #c0392b; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
 .okm { background: #e5f5ec; color: #14663f; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
 .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13,58,92,.05); margin-bottom: 18px; }
 .card h2 { margin: 0 0 14px; font-size: 15px; color: #0d3a5c; }
 .card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; gap: 10px; flex-wrap: wrap; }
 .center { text-align: center; padding: 50px 20px; color: #4a5a68; }
 .muted { color: #8a94a0; font-size: 12px; }
 .btn-sec { padding: 9px 16px; border: none; border-radius: 10px; background: #0d3a5c; color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
 .tabs { display: flex; gap: 6px; margin-bottom: 18px; flex-wrap: wrap; }
 .tab { padding: 9px 16px; border: 1px solid #e3ddcd; background: #fff; border-radius: 10px; font-size: 13px; font-weight: 700; color: #4a5a68; cursor: pointer; }
 .tab.on { background: #0d3a5c; color: #fff; border-color: #0d3a5c; }
 .item { border: 1px solid #eee8d8; border-radius: 12px; padding: 14px; margin-bottom: 10px; }
 .item.done { opacity: .65; }
 .i-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; color: #0d3a5c; margin-bottom: 4px; flex-wrap: wrap; }
 .sem { font-size: 10.5px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
 .sem-ok { background: #e5f5ec; color: #14663f; }
 .sem-warn { background: #fdf3e0; color: #8a5a10; }
 .sem-bad { background: #fdecea; color: #96281b; }
 .small { font-size: 12.5px; color: #4a5a68; margin: 4px 0; }
 .acciones { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
 .mini { padding: 5px 11px; border: none; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; }
 .mini.ghost { background: #fff; border: 1px solid #ddd6c4; }
 .mini.ok { background: #e5f5ec; color: #14663f; }
 .plan-form { display: flex; flex-direction: column; gap: 10px; background: #f8f6f0; border: 1px solid #e9e4d8; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
 .frow { display: flex; gap: 10px; flex-wrap: wrap; }
 .frow label { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
 .frow label.grow { flex: 1; min-width: 200px; }
 .frow input, .frow select { padding: 8px 10px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 13px; min-width: 130px; }
 .edit-box { margin-top: 10px; padding: 12px; background: #f8f6f0; border-radius: 10px; }
 .reporte { margin-top: 8px; padding: 10px; background: #f8f6f0; border-radius: 10px; }
 .tabla-wrap { overflow-x: auto; }
 .tabla { width: 100%; border-collapse: collapse; font-size: 13px; }
 .tabla th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: #8a94a0; padding: 8px 10px; border-bottom: 2px solid #efe9da; }
 .tabla td { padding: 9px 10px; border-bottom: 1px solid #f3efe4; }
 .precio-in { width: 110px; padding: 7px 10px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 14px; font-weight: 700; color: #0d3a5c; }
 details summary { cursor: pointer; }
</style>
