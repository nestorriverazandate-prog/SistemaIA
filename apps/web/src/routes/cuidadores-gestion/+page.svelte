<script>
  import { onMount } from 'svelte';
  import { api, getToken } from '$lib/api';
  import { sesion } from '$lib/sesion.svelte.js';
  import Panel from '$lib/cuidadores/Panel.svelte';
  import Calendario from '$lib/cuidadores/Calendario.svelte';
  import Directorio from '$lib/cuidadores/Directorio.svelte';
  import Monitoreo from '$lib/cuidadores/Monitoreo.svelte';
  import Reportes from '$lib/cuidadores/Reportes.svelte';
  import Finanzas from '$lib/cuidadores/Finanzas.svelte';
  import { JORNADA_LABEL, nomPersona, hoyISO, dinero } from '$lib/cuidadores/util.js';

  const esAdmin = $derived(sesion.user?.perfil?.rol === 'admin');
  let loading = $state(true);
  let cargando = $state(false);
  let error = $state('');
  let msg = $state('');
  let tab = $state('panel');
  let solicitudes = $state([]);
  let jornadas = $state([]);
  let tarifas = $state([]);
  let cuidadores = $state([]);
  let pacientes = $state([]);
  let dash = $state(null);
  let alertasData = $state({ alertas: [], historial: [] });
  let actualizada = $state('');
  let focoJornada = $state(null);

  // ---- Modales ----
  let showJornada = $state(false);
  let jornadaForm = $state({ solicitud_id: '', paciente_id: '', cuidador_id: '', jornada: 'diurna', fecha: hoyISO(), hora_inicio: '07:00', hora_fin: '19:00', actividades: '', indicaciones: '' });
  let showCuidador = $state(false);
  let cuidadorForm = $state({ nombre: '', email: '', password: '', telefono: '', profesion: '', zona: '', experiencia_anos: '', rol: 'cuidador' });
  let cotiSol = $state(null);   // solicitud en cotización
  let cotiForm = $state({ servicio: '', cuidador_id: '', cantidad: 1 });

  const EST_SOL_MAP = {
    pendiente: 'Pendiente', en_revision: 'En revisión', cotizacion: 'Cotización',
    autorizada: 'Autorizada', rechazada: 'Rechazada', cancelada: 'Cancelada'
  };
  const solPendientes = $derived(solicitudes.filter((s) => ['pendiente', 'en_revision'].includes(s.estado)));
  const solCoti = $derived(solicitudes.filter((s) => s.estado === 'cotizacion'));
  const solAutorizadas = $derived(solicitudes.filter((s) => s.estado === 'autorizada'));
  const solCerradas = $derived(solicitudes.filter((s) => ['rechazada', 'cancelada'].includes(s.estado)));
  const precioCoti = $derived(
    cotiSol && cotiForm.servicio
      ? (tarifas.find((t) => t.clave === cotiForm.servicio)?.precio || 0) * (Number(cotiForm.cantidad) || 1)
      : null
  );

  async function cargar() {
    cargando = true;
    try {
      const [sol, jor, tar, dir, pac, d, ale] = await Promise.all([
        api.solicitudesCuidado().catch(() => ({ solicitudes: [] })),
        api.jornadasCuidado('?desde=2024-01-01').catch(() => ({ jornadas: [] })),
        api.tarifasCuidado().catch(() => ({ tarifas: [] })),
        api.cuidadoresDirectorio().catch(() => ({ cuidadores: [] })),
        api.pacientes().catch(() => ({ pacientes: [] })),
        api.cuidadoresDashboard().catch(() => null),
        api.alertasCuidado().catch(() => ({ alertas: [], historial: [] }))
      ]);
      solicitudes = sol.solicitudes || [];
      jornadas = jor.jornadas || [];
      tarifas = tar.tarifas || [];
      cuidadores = dir.cuidadores || [];
      pacientes = pac.pacientes || [];
      dash = d;
      alertasData = ale || { alertas: [], historial: [] };
      actualizada = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
      api.alertasCuidadoSync().catch(() => {});
    } catch (e) { error = e.message; }
    finally { cargando = false; loading = false; }
  }

  // ---- Solicitudes ----
  function abrirCoti(s) {
    cotiSol = s;
    cotiForm = { servicio: s.cotizacion_servicio || '', cuidador_id: s.cotizacion_cuidador_id || '', cantidad: Number(s.cotizacion_cantidad) || 1 };
  }
  async function enviarCoti() {
    error = '';
    const body = { accion: 'cotizar', cantidad: cotiForm.cantidad, servicio: cotiForm.servicio || null, cuidador_id: cotiForm.cuidador_id || null };
    if (!body.servicio) {
      const m = prompt('Sin servicio de tarifa: monto manual de la cotización ($):');
      if (m == null) return;
      body.cotizacion = Number(m);
      if (!(body.cotizacion > 0)) { error = 'Monto inválido'; return; }
    }
    try { await api.actualizarSolicitudCuidado(cotiSol.id, body); cotiSol = null; await cargar(); }
    catch (e) { error = e.message; }
  }
  async function accionSol(s, accion) {
    error = '';
    let body = { accion };
    if (accion === 'rechazar' || accion === 'cancelar') {
      const mot = prompt(accion === 'rechazar' ? 'Motivo del rechazo (el familiar lo verá):' : 'Motivo de la cancelación:');
      if (!mot) return;
      body.motivo = mot;
    }
    try { await api.actualizarSolicitudCuidado(s.id, body); await cargar(); }
    catch (e) { error = e.message; }
  }
  function programarDesde(s) {
    jornadaForm = {
      solicitud_id: s.id, paciente_id: s.paciente_id,
      cuidador_id: s.cotizacion_cuidador_id || '',
      jornada: s.jornada, fecha: s.fecha_inicio || hoyISO(),
      hora_inicio: s.jornada === 'diurna' ? '07:00' : '19:00',
      hora_fin: s.jornada === 'diurna' ? '19:00' : '07:00',
      actividades: '', indicaciones: s.indicaciones || ''
    };
    showJornada = true; tab = 'programacion';
  }

  // ---- Jornadas ----
  function nuevaJornada(fecha) {
    jornadaForm = { solicitud_id: '', paciente_id: '', cuidador_id: '', jornada: 'diurna', fecha: fecha || hoyISO(), hora_inicio: '07:00', hora_fin: '19:00', actividades: '', indicaciones: '' };
    showJornada = true;
  }
  async function crearJornada() {
    error = '';
    if (!jornadaForm.paciente_id) { error = 'Selecciona el paciente'; return; }
    try {
      await api.crearJornadaCuidado(jornadaForm);
      msg = 'Jornada creada'; showJornada = false; await cargar();
    } catch (e) { error = e.message; }
  }

  // ---- Cuidador ----
  async function registrarCuidador() {
    error = '';
    if (!cuidadorForm.nombre || !cuidadorForm.email || !cuidadorForm.password) { error = 'Nombre, correo y contraseña son obligatorios'; return; }
    try {
      await api.crearTrabajador({ ...cuidadorForm, rol: 'cuidador' });
      msg = 'Cuidador registrado'; showCuidador = false;
      cuidadorForm = { nombre: '', email: '', password: '', telefono: '', profesion: '', zona: '', experiencia_anos: '', rol: 'cuidador' };
      await cargar();
    } catch (e) { error = e.message; }
  }

  // ---- Alertas ----
  async function atenderAlerta(id, accion) {
    try { await api.actualizarAlertaCuidado(id, accion); await cargar(); }
    catch (e) { error = e.message; }
  }
  async function syncAlertas() {
    try { const r = await api.alertasCuidadoSync(); msg = `${r.generadas} alerta(s) nueva(s)`; await cargar(); }
    catch (e) { error = e.message; }
  }

  // ---- Tarifas ----
  async function guardarTarifas() {
    error = '';
    try { const r = await api.guardarTarifasCuidado(tarifas); tarifas = r.tarifas || []; msg = 'Tarifas actualizadas'; }
    catch (e) { error = e.message; }
  }

  // ---- Exportar ----
  function exportar() {
    const filas = [['Fecha', 'Jornada', 'Estado', 'Paciente', 'Cuidador', 'Entrada', 'Salida', 'Ingreso', 'Costo']];
    for (const j of jornadas) {
      filas.push([j.fecha, j.jornada, j.estado, nomPersona(j.pacientes), nomPersona(j.perfiles), j.hora_inicio || '', j.hora_fin || '', j.ingreso ?? '', j.costo_cuidador ?? '']);
    }
    const csv = filas.map((f) => f.map((c) => `"${String(c ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
    a.download = `cuidadores-${hoyISO()}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  }

  function verJornada(id) { focoJornada = id; tab = 'programacion'; }
  function verSolicitud(id) { tab = 'solicitudes'; }

  onMount(async () => {
    if (!getToken()) { loading = false; return; }
    try { const { user: me } = await api.me(); sesion.user = sesion.user || me; if (!esAdmin) { loading = false; return; } await cargar(); }
    catch { loading = false; }
  });
</script>

<svelte:head><title>Centro de Control de Cuidadores — AGI</title></svelte:head>

<div class="wrap">
  <header class="dir-head">
    <div>
      <h1>Centro de Control de Cuidadores</h1>
      <p class="sub">Administración, asignación, supervisión y seguimiento de los servicios de atención domiciliaria.</p>
      <p class="sub2">{new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} · actualizado {actualizada || '—'}</p>
    </div>
    <div class="head-btns">
      <button class="btn-sec" onclick={() => (showCuidador = true)}>+ Registrar cuidador</button>
      <button class="btn-sec" onclick={() => nuevaJornada()}>+ Asignar jornada</button>
      <button class="btn-sec alt" onclick={() => nuevaJornada()}>+ Programar servicio</button>
      <button class="btn-sec ghost" onclick={exportar}>⬇ Exportar</button>
    </div>
  </header>

  {#if error}<div class="err">{error}</div>{/if}
  {#if msg}<div class="okm">{msg}</div>{/if}

  {#if loading}
    <div class="card center"><p>Cargando…</p></div>
  {:else if !esAdmin}
    <div class="card center"><h2>Acceso restringido</h2><p class="muted">Solo el directivo.</p><a class="btn-sec" href="/">Volver</a></div>
  {:else}
    <nav class="tabs">
      {#each [['panel', 'Panel'], ['programacion', 'Programación'], ['cuidadores', `Cuidadores (${cuidadores.length})`], ['monitoreo', 'Monitoreo'], ['solicitudes', `Solicitudes (${solicitudes.filter((s) => !['rechazada','cancelada'].includes(s.estado)).length})`], ['reportes', 'Reportes'], ['finanzas', 'Finanzas'], ['tarifas', 'Tarifas']] as [v, l]}
        <button class="tab" class:on={tab === v} onclick={() => (tab = v)}>{l}</button>
      {/each}
    </nav>

    {#if tab === 'panel'}
      <Panel {dash} alertas={alertasData.alertas} historial={alertasData.historial} {cargando}
        onSync={syncAlertas} onAlerta={atenderAlerta} onIrTab={(t) => (tab = t)}
        onVerJornada={verJornada} onVerSolicitud={verSolicitud} />
    {:else if tab === 'programacion'}
      <Calendario {jornadas} {cuidadores} {focoJornada} onCambio={cargar} onNueva={() => nuevaJornada()} />
    {:else if tab === 'cuidadores'}
      <Directorio {cuidadores} onCambio={cargar} />
    {:else if tab === 'monitoreo'}
      <Monitoreo {jornadas} onRecargar={cargar} />
    {:else if tab === 'reportes'}
      <Reportes />
    {:else if tab === 'finanzas'}
      <Finanzas />
    {:else if tab === 'solicitudes'}
      <!-- Pendientes -->
      <section class="card">
        <h2>Pendientes de revisión ({solPendientes.length})</h2>
        {#each solPendientes as s (s.id)}
          <div class="item">
            <div class="i-head"><strong>{nomPersona(s.pacientes)}</strong><span class="sem sem-warn">{EST_SOL_MAP[s.estado]}</span></div>
            <p class="small">{JORNADA_LABEL[s.jornada]} · inicia {s.fecha_inicio} · {s.frecuencia}{s.dias_semana ? ' · ' + s.dias_semana : ''} · por {s.perfiles?.nombre}</p>
            {#if s.necesidades}<p class="small"><b>Necesidades:</b> {s.necesidades}</p>{/if}
            {#if s.nivel_dependencia}<p class="small"><b>Dependencia:</b> {s.nivel_dependencia}</p>{/if}
            {#if s.indicaciones}<p class="small"><b>Indicaciones:</b> {s.indicaciones}</p>{/if}
            {#if s.contacto_emergencia}<p class="small"><b>Emergencia:</b> {s.contacto_emergencia}</p>{/if}
            <div class="acciones">
              <button class="mini" onclick={() => accionSol(s, 'revisar')}>Marcar en revisión</button>
              <button class="mini ok" onclick={() => abrirCoti(s)}>Enviar cotización</button>
              <button class="mini ghost" onclick={() => accionSol(s, 'rechazar')}>Rechazar</button>
            </div>
          </div>
        {:else}<p class="muted">Sin solicitudes pendientes.</p>{/each}
      </section>
      <!-- Cotizadas -->
      <section class="card">
        <h2>Cotizadas — por autorizar ({solCoti.length})</h2>
        {#each solCoti as s (s.id)}
          <div class="item">
            <div class="i-head"><strong>{nomPersona(s.pacientes)}</strong><span class="sem sem-warn">{dinero(s.cotizacion)}</span></div>
            <p class="small">{JORNADA_LABEL[s.jornada]} · {s.frecuencia} · por {s.perfiles?.nombre}</p>
            {#if s.cotizacion_detalle}<p class="small"><b>Cotización:</b> {s.cotizacion_detalle}{s.cuidador_cotizado?.nombre ? ` · Cuidador: ${s.cuidador_cotizado.nombre}` : ''}</p>{/if}
            <div class="acciones">
              <button class="mini ok" onclick={() => accionSol(s, 'autorizar')}>Autorizar servicio</button>
              <button class="mini" onclick={() => abrirCoti(s)}>Ajustar cotización</button>
              <button class="mini ghost" onclick={() => accionSol(s, 'rechazar')}>Rechazar</button>
            </div>
          </div>
        {:else}<p class="muted">Ninguna.</p>{/each}
      </section>
      <!-- Autorizadas -->
      <section class="card">
        <h2>Autorizadas ({solAutorizadas.length})</h2>
        {#each solAutorizadas as s (s.id)}
          <div class="item">
            <div class="i-head"><strong>{nomPersona(s.pacientes)}</strong><span class="sem sem-ok">Autorizada{s.cotizacion ? ' · ' + dinero(s.cotizacion) : ''}</span></div>
            <p class="small">{JORNADA_LABEL[s.jornada]} · inicia {s.fecha_inicio} · {s.frecuencia} · por {s.perfiles?.nombre}{s.cotizacion_cuidador_id ? ' · cuidador ofrecido: ' + (cuidadores.find((c) => c.id === s.cotizacion_cuidador_id)?.nombre || '—') : ''}</p>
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
            <div class="item done"><div class="i-head"><strong>{nomPersona(s.pacientes)}</strong><span class="sem sem-bad">{EST_SOL_MAP[s.estado]}</span></div><p class="small muted">{s.jornada} · {s.motivo_rechazo || ''}</p></div>
          {/each}
        </section>
      {/if}
    {:else if tab === 'tarifas'}
      <section class="card">
        <h2>Tarifas del servicio de cuidadores</h2>
        <p class="muted">Precio = lo que se cobra (alimenta cotizaciones y finanzas). Costo estimado = referencia del pago al cuidador para el margen bruto.</p>
        <div class="tabla-wrap">
          <table class="tabla">
            <thead><tr><th>Servicio</th><th>Descripción</th><th>Precio ($)</th><th>Costo est. ($)</th></tr></thead>
            <tbody>
              {#each tarifas as t (t.clave)}
                <tr>
                  <td><b>{t.nombre}</b></td>
                  <td class="muted">{t.descripcion || '—'}</td>
                  <td><input type="number" step="0.01" min="0" class="precio-in" bind:value={t.precio} /></td>
                  <td><input type="number" step="0.01" min="0" class="precio-in" bind:value={t.costo_estimado} /></td>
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

<!-- Modal: nueva jornada -->
{#if showJornada}
  <div class="overlay" onclick={() => (showJornada = false)} role="button" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (showJornada = false)} aria-label="Cerrar"></div>
  <div class="modal">
    <h3>Programar jornada de cuidado</h3>
    <form onsubmit={(e) => { e.preventDefault(); crearJornada(); }}>
      <div class="frow">
        <label class="grow">Paciente *
          <select bind:value={jornadaForm.paciente_id} required><option value="">Selecciona…</option>{#each pacientes as p}<option value={p.id}>{p.nombre} {p.apellido}</option>{/each}</select>
        </label>
        <label>Cuidador
          <select bind:value={jornadaForm.cuidador_id}><option value="">— Sin asignar —</option>{#each cuidadores as c}<option value={c.id}>{c.nombre || c.email}{c.profesion ? ' · ' + c.profesion : ''}</option>{/each}</select>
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
      <div class="modal-acc"><button class="btn-sec">Crear jornada</button><button type="button" class="btn-sec ghost" onclick={() => (showJornada = false)}>Cancelar</button></div>
    </form>
  </div>
{/if}

<!-- Modal: registrar cuidador -->
{#if showCuidador}
  <div class="overlay" onclick={() => (showCuidador = false)} role="button" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (showCuidador = false)} aria-label="Cerrar"></div>
  <div class="modal">
    <h3>Registrar cuidador</h3>
    <form onsubmit={(e) => { e.preventDefault(); registrarCuidador(); }}>
      <div class="frow">
        <label class="grow">Nombre completo *<input bind:value={cuidadorForm.nombre} required /></label>
        <label class="grow">Correo *<input type="email" bind:value={cuidadorForm.email} required /></label>
      </div>
      <div class="frow">
        <label class="grow">Contraseña temporal *<input type="text" bind:value={cuidadorForm.password} required minlength="6" placeholder="Mínimo 6 caracteres" /></label>
        <label>Teléfono<input bind:value={cuidadorForm.telefono} /></label>
      </div>
      <div class="frow">
        <label class="grow">Profesión / perfil<input bind:value={cuidadorForm.profesion} placeholder="Ej. Cuidador geriátrico, enfermería…" /></label>
        <label>Zona de cobertura<input bind:value={cuidadorForm.zona} placeholder="Ej. Centro, Norte…" /></label>
        <label>Experiencia (años)<input type="number" min="0" bind:value={cuidadorForm.experiencia_anos} /></label>
      </div>
      <p class="small muted">Se creará la cuenta con rol <b>cuidador</b> ya aprobada. Comparte la contraseña temporal de forma segura.</p>
      <div class="modal-acc"><button class="btn-sec">Registrar cuidador</button><button type="button" class="btn-sec ghost" onclick={() => (showCuidador = false)}>Cancelar</button></div>
    </form>
  </div>
{/if}

<!-- Modal: cotización -->
{#if cotiSol}
  <div class="overlay" onclick={() => (cotiSol = null)} role="button" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (cotiSol = null)} aria-label="Cerrar"></div>
  <div class="modal">
    <h3>Cotizar servicio — {nomPersona(cotiSol.pacientes)}</h3>
    <p class="small muted">{JORNADA_LABEL[cotiSol.jornada]} · frecuencia {cotiSol.frecuencia} · el total se calcula con la tarifa configurada × cantidad.</p>
    <div class="frow">
      <label class="grow">Servicio
        <select bind:value={cotiForm.servicio}>
          <option value="">— Monto manual —</option>
          {#each tarifas as t}<option value={t.clave}>{t.nombre}{t.precio ? ` · ${dinero(t.precio)}` : ' · sin precio'}</option>{/each}
        </select>
      </label>
      <label>Cuidador propuesto
        <select bind:value={cotiForm.cuidador_id}><option value="">— Por definir —</option>{#each cuidadores as c}<option value={c.id}>{c.nombre || c.email}</option>{/each}</select>
      </label>
      <label>Cantidad
        <input type="number" min="1" bind:value={cotiForm.cantidad} />
      </label>
    </div>
    {#if precioCoti != null}
      <p class="coti-total">Total cotizado: <b>{dinero(precioCoti)}</b>{cotiForm.servicio && cotiForm.cantidad > 1 ? ` (${dinero(tarifas.find((t) => t.clave === cotiForm.servicio)?.precio)} × ${cotiForm.cantidad})` : ''}</p>
    {/if}
    <div class="modal-acc"><button class="btn-sec" onclick={enviarCoti}>Enviar cotización</button><button class="btn-sec ghost" onclick={() => (cotiSol = null)}>Cancelar</button></div>
  </div>
{/if}

<style>
  .wrap { max-width: 1280px; margin: 0 auto; padding: 26px 24px 60px; }
  .dir-head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap; }
  .dir-head h1 { margin: 0; font-size: 24px; color: #0d3a5c; }
  .sub { margin: 4px 0 0; color: #7a8694; font-size: 13px; }
  .sub2 { margin: 4px 0 0; color: #a08d4f; font-size: 11.5px; font-weight: 700; }
  .head-btns { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn-sec { padding: 9px 16px; border: none; border-radius: 10px; background: #0d3a5c; color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-block; }
  .btn-sec.alt { background: #8a6d1f; }
  .btn-sec.ghost { background: #fff; color: #0d3a5c; border: 1px solid #d8d2c2; }
  .err { background: #fdecea; color: #c0392b; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
  .okm { background: #e5f5ec; color: #14663f; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; }
  .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13,58,92,.05); margin-bottom: 18px; }
  .card h2 { margin: 0 0 14px; font-size: 15px; color: #0d3a5c; }
  .center { text-align: center; padding: 50px 20px; color: #4a5a68; }
  .muted { color: #8a94a0; font-size: 12px; }
  .small { font-size: 12.5px; color: #4a5a68; margin: 4px 0; overflow-wrap: break-word; }
  .tabs { display: flex; gap: 6px; margin-bottom: 18px; flex-wrap: wrap; }
  .tab { padding: 9px 16px; border: 1px solid #e3ddcd; background: #fff; border-radius: 10px; font-size: 13px; font-weight: 700; color: #4a5a68; cursor: pointer; }
  .tab.on { background: #0d3a5c; color: #fff; border-color: #0d3a5c; }
  .item { border: 1px solid #eee8d8; border-radius: 12px; padding: 14px; margin-bottom: 10px; }
  .item.done { opacity: .65; }
  .i-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; color: #0d3a5c; margin-bottom: 4px; flex-wrap: wrap; }
  .i-head strong { min-width: 0; overflow-wrap: break-word; }
  .sem { font-size: 10.5px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .acciones { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
  .mini { padding: 5px 11px; border: none; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; }
  .mini.ghost { background: #fff; border: 1px solid #ddd6c4; }
  .mini.ok { background: #e5f5ec; color: #14663f; }
  .tabla-wrap { overflow-x: auto; }
  .tabla { width: 100%; border-collapse: collapse; font-size: 13px; }
  .tabla th { text-align: left; font-size: 10.5px; text-transform: uppercase; color: #8a94a0; padding: 6px 8px; border-bottom: 1px solid #eee8d8; }
  .tabla td { padding: 8px; border-bottom: 1px solid #f3efe4; color: #24303d; }
  .precio-in { width: 100px; padding: 6px 8px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 13px; }
  .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.45); z-index: 80; }
  .modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(640px, 94vw); max-height: 88vh; overflow-y: auto; background: #fff; border-radius: 18px; padding: 24px; z-index: 90; box-shadow: 0 24px 60px rgba(0,0,0,.25); }
  .modal h3 { margin: 0 0 14px; font-size: 17px; color: #0d3a5c; }
  .frow { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
  .frow label { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
  .frow label.grow { flex: 1; min-width: 180px; }
  .frow input, .frow select { padding: 8px 10px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 13px; min-width: 110px; }
  .modal-acc { display: flex; gap: 8px; margin-top: 14px; }
  .coti-total { background: #fdf8ec; border: 1px solid #e4d5a8; border-radius: 10px; padding: 10px 14px; font-size: 14px; color: #6b5a1e; margin: 10px 0 0; }
</style>
