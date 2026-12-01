<script>
  import { onMount, onDestroy } from 'svelte';
  import { api, getToken } from '$lib/api';
  import Icon from '$lib/Icon.svelte';

  let visible = $state(false);
  let fase = $state('idle'); // idle | confirmar | activa | enviando | error
  let abierto = $state(false); // panel modal abierto
  let silenciosa = $state(false);
  let emergencia = $state(null);
  let paciente = $state(null);
  let error = $state('');
  let motivo = $state('');
  let watchId = $state(null);
  let ultimoEnvio = 0;
  let me = $state(null);
  let estadoEmergencia = $state('activa');
  let empleadoConfirmo = $state(false);
  let pollEmergencia = null;

  function posActual() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    });
  }

  async function buscarVisitaActiva() {
    try {
      const data = await api.raw('/api/visitas');
      const lista = data.visitas || data || [];
      return (lista || []).find((v) =>
        v.estado === 'activa' || v.estado === 'en_curso' || v.estado === 'en_progreso'
      ) || null;
    } catch { return null; }
  }

  async function activar() {
    fase = 'enviando'; error = '';
    try {
      const gps = await posActual();
      const visita = await buscarVisitaActiva();
      const body = {
        lat: gps?.lat ?? null, lng: gps?.lng ?? null,
        paciente_id: visita?.paciente_id || null,
        visita_id: visita?.id || null,
        servicio: visita?.tipo_servicio || visita?.servicio || null,
        silenciosa
      };
      const res = await api.raw('/api/emergencias', { method: 'POST', body: JSON.stringify(body) });
      emergencia = res.emergencia;
      paciente = res.paciente;
      fase = 'activa';
      estadoEmergencia = 'activa';
      empleadoConfirmo = false;
      abierto = true;
      iniciarSeguimientoGps();
      iniciarPollingEstado();
    } catch (e) {
      error = e.message || 'No se pudo activar la emergencia';
      fase = 'error';
    }
  }

  function iniciarSeguimientoGps() {
    if (!navigator.geolocation || watchId != null) return;
    watchId = navigator.geolocation.watchPosition(
      async (p) => {
        const ahora = Date.now();
        if (ahora - ultimoEnvio < 12000 || !emergencia?.id) return;
        ultimoEnvio = ahora;
        try {
          await api.raw(`/api/emergencias/${emergencia.id}/ubicacion`, {
            method: 'POST',
            body: JSON.stringify({ lat: p.coords.latitude, lng: p.coords.longitude })
          });
        } catch {}
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  }

  async function cancelar() {
    if (!emergencia?.id) return;
    try {
      await api.raw(`/api/emergencias/${emergencia.id}/cancelar`, {
        method: 'POST', body: JSON.stringify({ motivo: motivo || 'Activación accidental' })
      });
    } catch {}
    detenerGps();
    if (pollEmergencia) { clearInterval(pollEmergencia); pollEmergencia = null; }
    fase = 'idle'; emergencia = null; paciente = null; motivo = ''; estadoEmergencia = 'activa'; empleadoConfirmo = false; abierto = false;
  }

  function detenerGps() {
    if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  async function confirmarRecepcion() {
    if (!emergencia?.id) return;
    try {
      await api.raw(`/api/emergencias/${emergencia.id}/confirmar-recepcion`, { method: 'POST', body: '{}' });
      empleadoConfirmo = true;
    } catch {}
  }

  function iniciarPollingEstado() {
    if (pollEmergencia) clearInterval(pollEmergencia);
    pollEmergencia = setInterval(async () => {
      if (!emergencia?.id || fase !== 'activa') return;
      try {
        const d = await api.raw('/api/emergencias');
        const actual = (d.emergencias || []).find((e) => e.id === emergencia.id);
        if (!actual) {
          detenerGps();
          if (pollEmergencia) { clearInterval(pollEmergencia); pollEmergencia = null; }
          fase = 'idle'; emergencia = null; paciente = null; estadoEmergencia = 'activa'; empleadoConfirmo = false; abierto = false;
          return;
        }
        estadoEmergencia = actual.estado;
        empleadoConfirmo = !!actual.empleado_confirmo_at;
        if (!['activa', 'confirmada', 'en_gestion', 'atendida'].includes(actual.estado)) {
          detenerGps();
          if (pollEmergencia) { clearInterval(pollEmergencia); pollEmergencia = null; }
          setTimeout(() => { fase = 'idle'; emergencia = null; paciente = null; estadoEmergencia = 'activa'; abierto = false; }, 4000);
        }
      } catch {}
    }, 8000);
  }

  const ETIQUETAS = {
    activa: ' ALERTA ACTIVADA — esperando respuesta del directivo',
    confirmada: ' DIRECTIVO ENTERADO — está gestionando la ayuda',
    en_gestion: ' AYUDA EN GESTIÓN',
    atendida: ' EMERGENCIA ATENDIDA',
    cerrada: ' EMERGENCIA CERRADA'
  };

  async function restaurarEmergenciaActiva() {
    try {
      const miId = me?.user?.id || me?.id;
      if (!miId) return;
      const d = await api.raw('/api/emergencias');
      const activa = (d.emergencias || []).find((e) =>
        e.empleado_id === miId && ['activa', 'confirmada', 'en_gestion', 'atendida'].includes(e.estado)
      );
      if (!activa) return;
      emergencia = activa;
      estadoEmergencia = activa.estado;
      empleadoConfirmo = !!activa.empleado_confirmo_at;
      paciente = activa.pacientes || null;
      fase = 'activa';
      iniciarSeguimientoGps();
      iniciarPollingEstado();
    } catch {}
  }

  function alTocarIcono() {
    if (fase === 'idle' || fase === 'error') { fase = 'confirmar'; error = ''; abierto = true; }
    else abierto = !abierto;
  }
  const claseIcono = $derived(
    fase === 'activa'
      ? estadoEmergencia === 'atendida' ? 'atendida' : 'activa'
      : ''
  );

  onMount(async () => {
    visible = !!getToken() && !window.location.pathname.startsWith('/chat-emergencia');
    if (!visible) return;
    try { me = await api.raw('/api/me'); } catch {}
    restaurarEmergenciaActiva();
  });
  onDestroy(() => { detenerGps(); if (pollEmergencia) clearInterval(pollEmergencia); });
</script>

{#if visible}
<button
  class="panic-btn {claseIcono}"
  onclick={alTocarIcono}
  title="Botón de pánico"
  aria-label="Botón de pánico"
>
  <Icon name="siren" size={15} />
  <span class="panic-txt">{fase === 'activa' ? 'Emergencia' : 'Pánico'}</span>
  {#if fase === 'activa'}<span class="badge"></span>{/if}
</button>

{#if abierto && fase !== 'idle'}
  <div class="overlay" onclick={() => { if (fase === 'confirmar') { fase = 'idle'; } abierto = false; }} role="button" tabindex="-1" aria-label="Cerrar"></div>
  <div class="modal">
    {#if fase === 'confirmar' || fase === 'error'}
      <div class="m-head"><Icon name="siren" size={20} /><b>¿Activar emergencia?</b></div>
      <p class="sub">Se alertará al directivo con tu ubicación{paciente ? ' y paciente' : ''}.</p>
      <label class="sil"><input type="checkbox" bind:checked={silenciosa} /> Modo silencioso</label>
      {#if error}<p class="err">{error}</p>{/if}
      <div class="acciones">
        <button class="btn-rojo" onclick={activar}>ACTIVAR AHORA</button>
        <button class="btn-gris" onclick={() => { fase = 'idle'; abierto = false; }}>Cancelar</button>
      </div>
      <p class="nota911">En peligro inmediato llama al <b>911</b>. Esto no sustituye la emergencia nacional.</p>
    {:else if fase === 'enviando'}
      <div class="m-head"><Icon name="siren" size={20} /><b>Enviando alerta…</b></div>
      <p class="sub">Localizando tu posición y notificando al directivo.</p>
    {:else if fase === 'activa'}
      <div class="m-head"><Icon name="siren" size={20} /><b class="rojo"> EMERGENCIA ACTIVA</b></div>
      <p class="sub estado-linea">{ETIQUETAS[estadoEmergencia] || ' ALERTA ACTIVADA'}</p>
      {#if ['confirmada','en_gestion'].includes(estadoEmergencia) && !empleadoConfirmo}
        <div class="aviso-enterado">
          <p><b>TU ALERTA DE EMERGENCIA HA SIDO RECIBIDA.</b></p>
          <p>El directivo ya está enterado de tu situación y está gestionando la ayuda correspondiente.</p>
          <p>Mantén la calma, busca un lugar seguro si es posible y permanece atento a las indicaciones y comunicaciones del directivo.</p>
          <p><b>NO ESTÁS SOLO. ESTAMOS ATENDIENDO TU EMERGENCIA.</b></p>
          <button class="btn-rojo" onclick={confirmarRecepcion}> CONFIRMAR QUE RECIBÍ EL AVISO</button>
        </div>
      {:else if empleadoConfirmo}
        <p class="sub"> Confirmaste recepción del aviso del directivo.</p>
      {/if}
      {#if paciente}<p class="sub">Paciente: <b>{paciente.nombre} {paciente.apellido || ''}</b></p>{/if}
      <div class="acciones">
        <a class="btn-llamar" href="tel:911">Llamar 911</a>
        {#if emergencia?.id}<a class="btn-chatlink" href="/chat-emergencia?e={emergencia.id}"> Chat de emergencia</a>{/if}
        <input class="motivo" placeholder="Motivo (si es falsa alarma)" bind:value={motivo} />
        <button class="btn-gris" onclick={cancelar}>Cancelar emergencia</button>
        <button class="btn-gris" onclick={() => (abierto = false)}>Cerrar</button>
      </div>
    {/if}
  </div>
{/if}
{/if}

<style>
  .panic-btn {
    position: relative; height: 38px; padding: 0 12px; border-radius: 10px;
    border: 1px solid #f3c1bb; background: #fff; color: #c0392b;
    display: flex; align-items: center; gap: 6px; cursor: pointer;
    font-size: 12.5px; font-weight: 800; letter-spacing: .02em;
    transition: background .15s, border-color .15s, transform .15s;
  }
  .panic-txt { white-space: nowrap; }
  @media (max-width: 900px) { .panic-txt { display: none; } .panic-btn { padding: 0 10px; } }
  .panic-btn:hover { background: #fdecea; border-color: #e74c3c; transform: scale(1.05); }
  .panic-btn.activa { background: #c0392b; border-color: #c0392b; color: #fff; animation: pulsoIcono 1.6s infinite; }
  .panic-btn.atendida { background: #16a085; border-color: #16a085; color: #fff; animation: pulsoIcono 2.4s infinite; }
  @keyframes pulsoIcono {
    0%,100% { box-shadow: 0 0 0 0 rgba(231,76,60,.5); }
    50% { box-shadow: 0 0 0 6px rgba(231,76,60,0); }
  }
  .badge {
    position: absolute; top: -3px; right: -3px; width: 10px; height: 10px;
    border-radius: 50%; background: #e74c3c; border: 2px solid #fff;
    animation: pulsoBadge 1.2s infinite;
  }
  @keyframes pulsoBadge { 0%,100% { transform: scale(1); } 50% { transform: scale(1.25); } }
  .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.45); z-index: 95; }
  .modal {
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: min(360px, 92vw); background: #fff; border-radius: 16px; padding: 20px;
    z-index: 100; box-shadow: 0 24px 60px rgba(0,0,0,.3); color: #222; font-size: 14px;
    border-top: 4px solid #e74c3c;
  }
  .m-head { display: flex; align-items: center; gap: 8px; font-size: 15px; color: #c0392b; margin-bottom: 4px; }
  .m-head .rojo { color: #c0392b; }
  .sub { margin: 6px 0; color: #555; font-size: 13px; }
  .sil { display: flex; align-items: center; gap: 8px; margin: 10px 0; font-size: 13px; cursor: pointer; }
  .acciones { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  .btn-rojo {
    background: #c0392b; color: #fff; border: none; border-radius: 10px;
    padding: 12px; font-weight: 800; font-size: 15px; cursor: pointer;
  }
  .btn-gris {
    background: #eee; color: #333; border: none; border-radius: 10px;
    padding: 10px; font-weight: 600; cursor: pointer; font-size: 13px;
  }
  .btn-llamar {
    background: #16a085; color: #fff; text-align: center; border-radius: 10px;
    padding: 10px; font-weight: 700; text-decoration: none; font-size: 13px;
  }
  .btn-chatlink {
    background: #0ea5e9; color: #fff; text-align: center; border-radius: 10px;
    padding: 10px; font-weight: 700; text-decoration: none; font-size: 13px;
  }
  .motivo { padding: 8px; border: 1px solid #ccc; border-radius: 8px; font-size: 13px; }
  .nota911 { font-size: 11px; color: #888; margin-top: 8px; }
  .estado-linea { font-weight: 700; color: #c0392b; }
  .aviso-enterado {
    background: #ecfdf5; border: 1px solid #16a085; border-radius: 10px;
    padding: 10px; margin: 8px 0; font-size: 13px; color: #065f46;
  }
  .aviso-enterado p { margin: 5px 0; }
  .err { color: #c0392b; font-size: 12px; font-weight: 600; }
</style>
