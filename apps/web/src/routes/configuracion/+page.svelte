<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/api.js';
  import { sesion } from '$lib/sesion.svelte.js';
  import Icon from '$lib/Icon.svelte';

  const esAdmin = $derived(sesion.user?.perfil?.rol === 'admin');

  let loading = $state(true);
  let error = $state('');
  let aviso = $state('');

  // Configuración institucional
  let cfg = $state({});
  let guardandoCfg = $state(false);

  // Departamentos
  let departamentos = $state([]);
  let nuevoDepto = $state({ nombre: '', descripcion: '' });
  let editDepto = $state(null);
  let mostrarInactivos = $state(false);

  // Auditoría de accesos
  let auditoria = $state([]);
  let filtroAuditoria = $state('');

  const CAMPOS_CFG = [
    ['nombre_agencia', 'Nombre de la agencia'],
    ['razon_social', 'Razón social'],
    ['rfc', 'RFC'],
    ['direccion', 'Dirección fiscal'],
    ['telefono', 'Teléfono'],
    ['email', 'Correo institucional'],
    ['sitio_web', 'Sitio web'],
    ['horario_atencion', 'Horario de atención']
  ];

  async function cargar() {
    loading = true; error = '';
    try {
      const [c, d, a] = await Promise.all([
        api.configuracion().catch(() => ({ configuracion: null })),
        api.departamentos().catch(() => ({ departamentos: [] })),
        api.auditoria('?limite=100').catch(() => ({ auditoria: [] }))
      ]);
      cfg = c.configuracion || {};
      departamentos = d.departamentos || [];
      auditoria = a.auditoria || [];
    } catch (e) { error = e.message || 'Error al cargar'; }
    loading = false;
  }

  async function guardarCfg(e) {
    e.preventDefault();
    guardandoCfg = true; error = ''; aviso = '';
    try {
      const r = await api.actualizarConfiguracion(cfg);
      cfg = r.configuracion;
      aviso = 'Configuración guardada';
      setTimeout(() => (aviso = ''), 3000);
    } catch (err) { error = err.message || 'No se pudo guardar'; }
    guardandoCfg = false;
  }

  let guardandoDepto = $state(false);
  async function crearDepto(e) {
    e.preventDefault(); error = ''; aviso = '';
    if (guardandoDepto) return;
    guardandoDepto = true;
    try {
      const r = await api.crearDepartamento(nuevoDepto);
      departamentos = [...departamentos, r.departamento].sort((a, b) => a.nombre.localeCompare(b.nombre));
      nuevoDepto = { nombre: '', descripcion: '' };
      aviso = 'Departamento creado';
      setTimeout(() => (aviso = ''), 3000);
    } catch (err) { error = err.message || 'No se pudo crear'; }
    finally { guardandoDepto = false; }
  }

  async function toggleDepto(d) {
    try {
      const r = await api.actualizarDepartamento(d.id, { activo: !d.activo });
      const i = departamentos.findIndex((x) => x.id === d.id);
      if (i >= 0) departamentos[i] = r.departamento;
    } catch (err) { error = err.message || 'No se pudo actualizar'; }
  }

  async function guardarDepto(e, d) {
    e.preventDefault(); error = '';
    if (guardandoDepto) return;
    guardandoDepto = true;
    try {
      const r = await api.actualizarDepartamento(d.id, { nombre: d.nombre, descripcion: d.descripcion });
      const i = departamentos.findIndex((x) => x.id === d.id);
      if (i >= 0) departamentos[i] = r.departamento;
      editDepto = null;
      aviso = 'Departamento actualizado';
      setTimeout(() => (aviso = ''), 3000);
    } catch (err) { error = err.message || 'No se pudo guardar'; }
    finally { guardandoDepto = false; }
  }

  const deptosVisibles = $derived(mostrarInactivos ? departamentos : departamentos.filter((d) => d.activo));
  const auditoriaFiltrada = $derived(
    filtroAuditoria ? auditoria.filter((a) => a.accion === filtroAuditoria) : auditoria
  );
  const accionesAuditoria = $derived([...new Set(auditoria.map((a) => a.accion))].sort());
  const accionTxt = (a) => a.replace(/_/g, ' ');

  onMount(() => { if (sesion.user) cargar(); else loading = false; });
</script>

<svelte:head><title>Configuración — AGI</title></svelte:head>

<div class="wrap">
  <header class="dir-head">
    <div>
      <h1>Configuración institucional</h1>
      <p class="sub">Datos de la agencia, departamentos y parámetros del sistema</p>
    </div>
  </header>

  {#if !esAdmin}
    <div class="card center"><h2>Acceso restringido</h2><p class="muted">Esta sección es exclusiva del directivo.</p><a class="btn-sec" href="/">Volver al inicio</a></div>
  {:else if loading}
    <div class="card center"><p>Cargando…</p></div>
  {:else}
    {#if error}<div class="alerta-error">{error}</div>{/if}
    {#if aviso}<div class="alerta-ok">{aviso}</div>{/if}

    <div class="grid2">
      <!-- Datos institucionales -->
      <section class="card">
        <div class="card-head"><h2>Datos de la agencia</h2></div>
        <form onsubmit={guardarCfg} class="form">
          {#each CAMPOS_CFG as [f, label]}
            <label>{label}
              <input bind:value={cfg[f]} />
            </label>
          {/each}
          <button class="btn-sec" disabled={guardandoCfg}>{guardandoCfg ? 'Guardando…' : 'Guardar configuración'}</button>
        </form>
        <p class="muted nota">Estos datos se usan en documentos, credenciales y comunicaciones oficiales.</p>
      </section>

      <!-- Departamentos -->
      <section class="card">
        <div class="card-head">
          <h2>Departamentos</h2>
          <label class="check"><input type="checkbox" bind:checked={mostrarInactivos} /> Ver inactivos</label>
        </div>
        <form onsubmit={crearDepto} class="row-form">
          <input placeholder="Nombre del departamento" bind:value={nuevoDepto.nombre} required />
          <input placeholder="Descripción (opcional)" bind:value={nuevoDepto.descripcion} />
          <button class="btn-sec" disabled={guardandoDepto}>{guardandoDepto ? 'Guardando…' : 'Agregar'}</button>
        </form>
        <ul class="lista">
          {#each deptosVisibles as d (d.id)}
            <li>
              {#if editDepto?.id === d.id}
                <form class="edit" onsubmit={(e) => guardarDepto(e, d)}>
                  <input bind:value={d.nombre} required />
                  <input bind:value={d.descripcion} placeholder="Descripción" />
                  <button class="mini ok" disabled={guardandoDepto}>{guardandoDepto ? 'Guardando…' : 'Guardar'}</button>
                  <button type="button" class="mini" onclick={() => (editDepto = null)}>Cancelar</button>
                </form>
              {:else}
                <div class="li-main">
                  <b>{d.nombre}</b>
                  {#if d.descripcion}<span>{d.descripcion}</span>{/if}
                </div>
                <div class="acc">
                  {#if !d.activo}<span class="chip off">Inactivo</span>{/if}
                  <button class="mini" onclick={() => (editDepto = { ...d })}>Editar</button>
                  <button class="mini" class:danger={!d.activo} onclick={() => toggleDepto(d)}>{d.activo ? 'Desactivar' : 'Activar'}</button>
                </div>
              {/if}
            </li>
          {:else}
            <li class="vacio">Sin departamentos{mostrarInactivos ? '' : ' activos'} — crea el primero arriba</li>
          {/each}
        </ul>
      </section>
    </div>

    <!-- Auditoría de accesos -->
    <section class="card">
      <div class="card-head">
        <h2>Auditoría de accesos y acciones sensibles</h2>
        <select class="filtro-aud" bind:value={filtroAuditoria}>
          <option value="">Todas las acciones</option>
          {#each accionesAuditoria as a}<option value={a}>{accionTxt(a)}</option>{/each}
        </select>
      </div>
      {#if !auditoriaFiltrada.length}
        <p class="muted">Sin registros de auditoría{auditoria.length ? ' con ese filtro' : ' todavía'}.</p>
      {:else}
        <div class="tabla-wrap">
          <table class="aud">
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th><th>IP</th></tr></thead>
            <tbody>
              {#each auditoriaFiltrada as a (a.id)}
                <tr>
                  <td class="fecha">{new Date(a.created_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td>{a.email || '—'}</td>
                  <td><span class="chip acc">{accionTxt(a.accion)}</span></td>
                  <td class="detalle">{a.detalle ? JSON.stringify(a.detalle).slice(0, 140) : '—'}</td>
                  <td class="ip">{a.ip || '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
      <p class="muted nota">Registra inicios de sesión, registros, cambios de perfil, pacientes, pagos y emergencias. La auditoría clínica detallada está en el módulo ECE.</p>
    </section>

    <!-- Asignación departamental -->
    <section class="card">
      <div class="card-head">
        <h2>Personal por departamento</h2>
        <a class="ver" href="/personal">Gestionar en Personal</a>
      </div>
      <p class="muted">La asignación de departamento se realiza en el expediente de cada trabajador desde <a href="/personal">Personal</a>.</p>
      <div class="deptos-grid">
        {#each departamentos.filter((d) => d.activo) as d}
          <div class="depto-chip"><Icon name="folder" size={14} /> {d.nombre}</div>
        {/each}
      </div>
    </section>
  {/if}
</div>

<style>
  .wrap { max-width: 1180px; margin: 0 auto; padding: 26px 24px 60px; }
  .dir-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 22px; }
  .dir-head h1 { margin: 0; font-size: 24px; color: #0d3a5c; }
  .sub { margin: 4px 0 0; color: #7a8694; font-size: 13px; }
  .btn-sec {
    padding: 9px 16px; border-radius: 10px; background: #0d3a5c; color: #fff;
    font-size: 13px; font-weight: 700; border: none; cursor: pointer; text-decoration: none;
    display: inline-block; font-family: inherit;
  }
  .btn-sec:hover { background: #14507c; }
  .btn-sec:disabled { opacity: .6; cursor: default; }
  .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13, 58, 92, .05); }
  .center { text-align: center; padding: 60px 20px; color: #4a5a68; }
  .muted { font-size: 12px; color: #8a94a0; }
  .muted a { color: #0d5c8a; }
  .alerta-error { background: #fdecea; border: 1px solid #e8b4b0; color: #96281b; padding: 11px 16px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; font-weight: 600; }
  .alerta-ok { background: #e8f7ef; border: 1px solid #a9dcc0; color: #14663f; padding: 11px 16px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; font-weight: 600; }

  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 18px; }
  .card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  .card-head h2 { margin: 0; font-size: 15px; color: #0d3a5c; }
  .check { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #4a5a68; cursor: pointer; }
  .ver { font-size: 12px; font-weight: 700; color: #0d5c8a; text-decoration: none; }
  .nota { margin-top: 12px; }

  .form { display: flex; flex-direction: column; gap: 11px; }
  .form label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 700; color: #4a5a68; }
  .form input, .row-form input, .edit input {
    padding: 9px 11px; border: 1px solid #e0dac8; border-radius: 9px; font-size: 13px;
    font-family: inherit; color: #24303d; background: #fff;
  }
  .form input:focus, .row-form input:focus, .edit input:focus { outline: none; border-color: #0d5c8a; }

  .row-form { display: flex; gap: 8px; margin-bottom: 14px; }
  .row-form input { flex: 1; min-width: 0; }
  .row-form button { flex-shrink: 0; }

  .lista { list-style: none; margin: 0; padding: 0; }
  .lista li { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 0; border-bottom: 1px solid #f3efe4; }
  .lista li:last-child { border-bottom: none; }
  .lista li.vacio { color: #9aa5b1; font-size: 13px; justify-content: center; padding: 26px 0; }
  .li-main { min-width: 0; }
  .li-main b { display: block; font-size: 13px; color: #0d3a5c; }
  .li-main span { font-size: 11.5px; color: #8a94a0; }
  .acc { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .chip { padding: 4px 10px; border-radius: 20px; font-size: 10.5px; font-weight: 800; background: #f0ece0; color: #6b7a89; }
  .chip.off { background: #e2e3e5; color: #495057; }
  .mini {
    padding: 5px 10px; border-radius: 8px; font-size: 11px; font-weight: 700;
    border: 1px solid #e0dac8; background: #fff; color: #4a5a68; cursor: pointer; font-family: inherit;
  }
  .mini.ok { background: #e8f7ef; border-color: #a9dcc0; color: #14663f; }
  .mini.danger { background: #fdecea; border-color: #e8b4b0; color: #c0392b; }
  .edit { display: flex; gap: 6px; flex: 1; }
  .edit input { flex: 1; min-width: 0; padding: 6px 9px; font-size: 12.5px; }

  .deptos-grid { display: flex; flex-wrap: wrap; gap: 8px; }
  .depto-chip {
    display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px;
    background: #f5f2ea; border: 1px solid #e4ddcc; border-radius: 20px;
    font-size: 12.5px; font-weight: 700; color: #0d3a5c;
  }

  .filtro-aud { padding: 7px 10px; border: 1px solid #e0dac8; border-radius: 9px; font-size: 12.5px; font-family: inherit; background: #fff; color: #24303d; }
  .tabla-wrap { overflow-x: auto; }
  table.aud { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  table.aud th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .07em; color: #8a7a4e; padding: 9px 10px; border-bottom: 1px solid #eee8d8; }
  table.aud td { padding: 9px 10px; border-bottom: 1px solid #f3efe4; vertical-align: top; }
  table.aud tr:last-child td { border-bottom: none; }
  .fecha { white-space: nowrap; color: #6b7a89; font-size: 11.5px; }
  .detalle { color: #4a5a68; font-size: 11.5px; max-width: 380px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ip { color: #9aa5b1; font-size: 11px; white-space: nowrap; }
  .chip.acc { background: #eef3f8; color: #0d5c8a; }

  @media (max-width: 900px) { .grid2 { grid-template-columns: 1fr; } }
  @media (max-width: 600px) { .row-form { flex-direction: column; } }
</style>
