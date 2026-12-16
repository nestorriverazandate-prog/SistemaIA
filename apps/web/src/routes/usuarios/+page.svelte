<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/api.js';
  import { sesion } from '$lib/sesion.svelte.js';
  import Icon from '$lib/Icon.svelte';

  const esAdmin = $derived(sesion.user?.perfil?.rol === 'admin');
  const miId = $derived(sesion.user?.id || sesion.user?.perfil?.id || '');
  const miEmail = $derived(sesion.user?.email || '');

  let loading = $state(true);
  let error = $state('');
  let aviso = $state('');
  let perfiles = $state([]);
  let filtroEstado = $state('pendiente');
  let filtroRol = $state('');
  let busqueda = $state('');

  let modalHistorial = $state(null); // perfil
  let historial = $state([]);
  let cargandoHistorial = $state(false);
  let confirmDelete = $state(null); // perfil

  const ROLES = [
    ['admin', 'Directivo'], ['staff', 'Empleado'], ['cuidador', 'Cuidador'],
    ['coordinador', 'Coordinador'], ['familiar', 'Familiar'], ['paciente', 'Paciente']
  ];
  const ESTADOS = [
    ['pendiente', 'Pendiente'], ['aprobado', 'Aprobado'], ['rechazado', 'Rechazado']
  ];

  const estadoTxt = (e) => ESTADOS.find(([k]) => k === e)?.[1] || e;
  const rolTxt = (r) => ROLES.find(([k]) => k === r)?.[1] || r;

  async function cargar() {
    loading = true; error = '';
    try {
      const r = await api.perfiles(filtroEstado || null);
      perfiles = r.perfiles || [];
    } catch (e) {
      error = e.message || 'No se pudieron cargar los usuarios';
      perfiles = [];
    }
    loading = false;
  }

  const filtrados = $derived.by(() => {
    const q = busqueda.trim().toLowerCase();
    return perfiles.filter((p) => {
      if (filtroRol && p.rol !== filtroRol) return false;
      if (!q) return true;
      return (p.nombre || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q);
    });
  });

  const conteos = $derived.by(() => {
    const c = { total: perfiles.length, pendiente: 0, aprobado: 0, rechazado: 0 };
    // Los conteos por estado requieren la lista completa; se calculan con lo cargado
    for (const p of perfiles) if (c[p.estado] != null) c[p.estado]++;
    return c;
  });

  let busy = $state(new Set());
  function conBusy(id, fn) {
    if (busy.has(id)) return;
    busy = new Set(busy).add(id);
    Promise.resolve(fn()).finally(() => { const s = new Set(busy); s.delete(id); busy = s; });
  }

  async function cambiarEstado(p, estado) {
    try {
      await api.actualizarPerfil(p.id, { estado });
      p.estado = estado;
      aviso = estado === 'aprobado' ? `${p.nombre || p.email} aprobado` : `${p.nombre || p.email} rechazado`;
      setTimeout(() => (aviso = ''), 3000);
    } catch (e) { error = e.message || 'No se pudo actualizar'; }
  }

  async function cambiarRol(p, rol) {
    if (rol === p.rol) return;
    try {
      await api.actualizarPerfil(p.id, { rol });
      p.rol = rol;
      aviso = 'Rol actualizado';
      setTimeout(() => (aviso = ''), 3000);
    } catch (e) { error = e.message || 'No se pudo cambiar el rol'; }
  }

  async function abrirHistorial(p) {
    modalHistorial = p; historial = []; cargandoHistorial = true;
    try { historial = (await api.historialPerfil(p.id)).historial || []; }
    catch { historial = []; }
    cargandoHistorial = false;
  }

  async function eliminar(p) {
    try {
      await api.eliminarTrabajador(p.id);
      perfiles = perfiles.filter((x) => x.id !== p.id);
      confirmDelete = null;
      aviso = 'Usuario eliminado';
      setTimeout(() => (aviso = ''), 3000);
    } catch (e) { error = e.message || 'No se pudo eliminar'; confirmDelete = null; }
  }

  const esCuentaAdmin = (p) => p.email === miEmail || p.id === miId;
  const fmtFecha = (f) => f ? new Date(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  onMount(cargar);
</script>

<svelte:head><title>Usuarios y accesos — AGI</title></svelte:head>

<div class="wrap">
  <header class="dir-head">
    <div>
      <h1>Usuarios y accesos</h1>
      <p class="sub">Control de cuentas, roles y aprobaciones del sistema</p>
    </div>
    <a class="btn-sec" href="/personal">Registrar trabajador</a>
  </header>

  {#if !esAdmin}
    <div class="card center"><h2>Acceso restringido</h2><p class="muted">Esta sección es exclusiva del directivo.</p><a class="btn-sec" href="/">Volver al inicio</a></div>
  {:else}
    {#if error}<div class="alerta-error">{error}</div>{/if}
    {#if aviso}<div class="alerta-ok">{aviso}</div>{/if}

    <!-- Filtros por estado -->
    <div class="tabs">
      {#each [['pendiente', 'Pendientes'], ['aprobado', 'Aprobados'], ['rechazado', 'Rechazados'], ['', 'Todos']] as [k, t]}
        <button class="tab" class:activa={filtroEstado === k} onclick={() => { filtroEstado = k; cargar(); }}>
          {t}{#if k === 'pendiente' && conteos.pendiente}<span class="n">{conteos.pendiente}</span>{/if}
        </button>
      {/each}
      <div class="filtros">
        <select bind:value={filtroRol} onchange={cargar}>
          <option value="">Todos los roles</option>
          {#each ROLES as [k, t]}<option value={k}>{t}</option>{/each}
        </select>
        <input type="search" placeholder="Buscar por nombre o correo…" bind:value={busqueda} />
      </div>
    </div>

    {#if loading}
      <div class="card center"><p>Cargando usuarios…</p></div>
    {:else}
      <section class="card tabla-card">
        <table>
          <thead>
            <tr>
              <th>Usuario</th><th>Rol</th><th>Estado</th><th>Registro</th><th class="acc">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {#each filtrados as p (p.id)}
              <tr>
                <td>
                  <div class="u">
                    <span class="ini">{(p.nombre || p.email || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
                    <div>
                      <b>{p.nombre || 'Sin nombre'}</b>
                      <span>{p.email}</span>
                      {#if esCuentaAdmin(p)}<em>cuenta administradora</em>{/if}
                    </div>
                  </div>
                </td>
                <td>
                  {#if esCuentaAdmin(p)}
                    <span class="chip admin">Directivo</span>
                  {:else}
                    <select class="sel-rol" value={p.rol} disabled={busy.has(p.id)} onchange={(e) => conBusy(p.id, () => cambiarRol(p, e.target.value))}>
                      {#each ROLES.filter(([k]) => k !== 'admin') as [k, t]}<option value={k}>{t}</option>{/each}
                    </select>
                  {/if}
                </td>
                <td><span class="chip" class:pendiente={p.estado === 'pendiente'} class:rechazado={p.estado === 'rechazado'} class:aprobado={p.estado === 'aprobado'}>{estadoTxt(p.estado)}</span></td>
                <td class="fecha">{fmtFecha(p.created_at)}</td>
                <td class="acciones">
                  {#if p.estado === 'pendiente' && !esCuentaAdmin(p)}
                    <button class="mini ok" disabled={busy.has(p.id)} onclick={() => conBusy(p.id, () => cambiarEstado(p, 'aprobado'))}><Icon name="check" size={12} /> Aprobar</button>
                    <button class="mini danger" disabled={busy.has(p.id)} onclick={() => conBusy(p.id, () => cambiarEstado(p, 'rechazado'))}><Icon name="alert" size={12} /> Rechazar</button>
                  {:else if p.estado === 'aprobado' && !esCuentaAdmin(p)}
                    <button class="mini" disabled={busy.has(p.id)} onclick={() => conBusy(p.id, () => cambiarEstado(p, 'rechazado'))}>Suspender</button>
                  {:else if p.estado === 'rechazado' && !esCuentaAdmin(p)}
                    <button class="mini ok" disabled={busy.has(p.id)} onclick={() => conBusy(p.id, () => cambiarEstado(p, 'aprobado'))}>Reactivar</button>
                  {/if}
                  <button class="mini" onclick={() => abrirHistorial(p)}>Historial</button>
                  {#if !esCuentaAdmin(p)}
                    <button class="mini danger" disabled={busy.has(p.id)} onclick={() => (confirmDelete = p)}>Eliminar</button>
                  {/if}
                </td>
              </tr>
            {:else}
              <tr><td colspan="5" class="vacio">Sin usuarios{filtroEstado || filtroRol || busqueda ? ' con esos filtros' : ''}</td></tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/if}
  {/if}
</div>

<!-- Modal historial -->
{#if modalHistorial}
  <div class="overlay" onclick={() => (modalHistorial = null)} role="button" tabindex="-1" aria-label="Cerrar"></div>
  <div class="modal">
    <div class="m-head">
      <b>Historial de {modalHistorial.nombre || modalHistorial.email}</b>
      <button class="x" onclick={() => (modalHistorial = null)}>✕</button>
    </div>
    {#if cargandoHistorial}
      <p class="muted">Cargando…</p>
    {:else if !historial.length}
      <p class="muted">Sin cambios registrados en el expediente.</p>
    {:else}
      <ul class="hist">
        {#each historial as h (h.id)}
          <li>
            <div><b>{h.campo}</b><span>{h.valor_anterior ?? '—'} → {h.valor_nuevo ?? '—'}</span></div>
            <em>{h.actor || 'sistema'} · {new Date(h.created_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</em>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}

<!-- Confirmar eliminación -->
{#if confirmDelete}
  <div class="overlay" onclick={() => (confirmDelete = null)} role="button" tabindex="-1" aria-label="Cerrar"></div>
  <div class="modal modal-chico">
    <div class="m-head"><b>Eliminar usuario</b><button class="x" onclick={() => (confirmDelete = null)}>✕</button></div>
    <p>¿Eliminar la cuenta de <b>{confirmDelete.nombre || confirmDelete.email}</b>? Se borrará su acceso y su perfil. Esta acción no se puede deshacer.</p>
    <div class="acciones">
      <button class="btn-rojo" disabled={busy.has(confirmDelete.id)} onclick={() => conBusy(confirmDelete.id, () => eliminar(confirmDelete))}>Sí, eliminar</button>
      <button class="btn-gris" onclick={() => (confirmDelete = null)}>Cancelar</button>
    </div>
  </div>
{/if}

<style>
  .wrap { max-width: 1180px; margin: 0 auto; padding: 26px 24px 60px; }
  .dir-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 22px; }
  .dir-head h1 { margin: 0; font-size: 24px; color: #0d3a5c; }
  .sub { margin: 4px 0 0; color: #7a8694; font-size: 13px; }
  .btn-sec {
    padding: 9px 16px; border-radius: 10px; background: #0d3a5c; color: #fff;
    font-size: 13px; font-weight: 700; text-decoration: none; white-space: nowrap;
  }
  .btn-sec:hover { background: #14507c; }
  .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13, 58, 92, .05); }
  .center { text-align: center; padding: 60px 20px; color: #4a5a68; }
  .muted { font-size: 12px; color: #8a94a0; }
  .alerta-error { background: #fdecea; border: 1px solid #e8b4b0; color: #96281b; padding: 11px 16px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; font-weight: 600; }
  .alerta-ok { background: #e8f7ef; border: 1px solid #a9dcc0; color: #14663f; padding: 11px 16px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; font-weight: 600; }

  .tabs { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
  .tab {
    padding: 8px 14px; border-radius: 20px; border: 1px solid #e0dac8; background: #fff;
    font-size: 12.5px; font-weight: 700; color: #4a5a68; cursor: pointer;
  }
  .tab.activa { background: #0d3a5c; border-color: #0d3a5c; color: #fff; }
  .tab .n { background: #c0392b; color: #fff; border-radius: 10px; font-size: 10px; padding: 1px 6px; margin-left: 5px; }
  .tab.activa .n { background: #fff; color: #c0392b; }
  .filtros { margin-left: auto; display: flex; gap: 8px; }
  .filtros select, .filtros input, .sel-rol {
    padding: 8px 11px; border: 1px solid #e0dac8; border-radius: 9px; font-size: 12.5px;
    background: #fff; color: #24303d; font-family: inherit;
  }
  .filtros input { min-width: 210px; }

  .tabla-card { padding: 0; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: #8a7a4e; padding: 13px 16px; border-bottom: 1px solid #eee8d8; background: #faf8f2; }
  td { padding: 12px 16px; border-bottom: 1px solid #f3efe4; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #faf8f2; }
  .vacio { text-align: center; color: #9aa5b1; padding: 34px !important; }
  .u { display: flex; align-items: center; gap: 10px; }
  .u .ini {
    width: 34px; height: 34px; border-radius: 50%; flex-shrink: 0;
    background: #0d3a5c; color: #d4af37; display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 11px;
  }
  .u b { display: block; font-size: 13px; color: #0d3a5c; }
  .u span { display: block; font-size: 11.5px; color: #8a94a0; }
  .u em { font-style: normal; font-size: 10px; color: #8a7a4e; font-weight: 700; }
  .fecha { color: #6b7a89; font-size: 12px; white-space: nowrap; }
  .acciones { white-space: nowrap; }
  .chip {
    display: inline-block; padding: 4px 11px; border-radius: 20px;
    font-size: 11px; font-weight: 800; letter-spacing: .03em;
    background: #e8f7ef; color: #14663f;
  }
  .chip.pendiente { background: #fdf3e0; color: #8a6d1f; }
  .chip.rechazado { background: #fdecea; color: #96281b; }
  .chip.admin { background: #0d3a5c; color: #fff; }
  .mini {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 5px 10px; border-radius: 8px; font-size: 11px; font-weight: 700;
    border: 1px solid #e0dac8; background: #fff; color: #4a5a68; cursor: pointer;
    margin-right: 5px; font-family: inherit;
  }
  .mini:hover { border-color: #b8932f; color: #8a6d1f; }
  .mini:disabled, .sel-rol:disabled { opacity: .55; cursor: default; }
  .mini.ok { background: #e8f7ef; border-color: #a9dcc0; color: #14663f; }
  .mini.danger { background: #fdecea; border-color: #e8b4b0; color: #c0392b; }
  .sel-rol { padding: 5px 8px; font-size: 12px; }

  .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.45); z-index: 95; }
  .modal {
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: min(520px, 92vw); max-height: 80vh; overflow-y: auto;
    background: #fff; border-radius: 16px; padding: 20px; z-index: 100;
    box-shadow: 0 24px 60px rgba(0,0,0,.3);
  }
  .modal-chico { width: min(400px, 92vw); }
  .m-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .m-head b { font-size: 14px; color: #0d3a5c; }
  .x { border: none; background: none; font-size: 15px; color: #8a94a0; cursor: pointer; }
  .hist { list-style: none; margin: 0; padding: 0; }
  .hist li { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid #f3efe4; font-size: 12.5px; }
  .hist li:last-child { border-bottom: none; }
  .hist b { color: #0d3a5c; margin-right: 8px; }
  .hist span { color: #4a5a68; }
  .hist em { font-style: normal; color: #9aa5b1; font-size: 10.5px; white-space: nowrap; }
  .acciones { display: flex; gap: 8px; margin-top: 14px; }
  .btn-rojo { background: #c0392b; color: #fff; border: none; border-radius: 10px; padding: 10px 16px; font-weight: 700; cursor: pointer; }
  .btn-gris { background: #eee; color: #333; border: none; border-radius: 10px; padding: 10px 16px; font-weight: 600; cursor: pointer; }

  @media (max-width: 800px) {
    .filtros { margin-left: 0; width: 100%; }
    .filtros input { flex: 1; min-width: 0; }
    table { font-size: 12px; }
    th, td { padding: 10px 10px; }
  }
</style>
