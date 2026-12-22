<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/api.js';

  let { pacienteId, puedeEditar = false } = $props();

  let meds = $state([]);
  let cargando = $state(true);
  let error = $state('');
  let msg = $state('');
  let guardando = $state(false);
  let editId = $state(null);
  let filtro = $state('todos'); // todos | activos | inactivos
  let form = $state(vacio());

  function vacio() {
    return { nombre: '', dosis: '', frecuencia: '', via: '', horario: '', indicaciones: '', fecha_inicio: '', fecha_fin: '' };
  }

  const visibles = $derived(meds.filter((m) =>
    filtro === 'todos' ? true : filtro === 'activos' ? m.activo : !m.activo
  ));

  async function cargar() {
    cargando = true; error = '';
    try { meds = (await api.medicamentos(pacienteId)).medicamentos || []; }
    catch (e) { error = e.message; meds = []; }
    finally { cargando = false; }
  }

  function editar(m) {
    editId = m.id;
    form = {
      nombre: m.nombre || '', dosis: m.dosis || '', frecuencia: m.frecuencia || '',
      via: m.via || '', horario: m.horario || '', indicaciones: m.indicaciones || '',
      fecha_inicio: m.fecha_inicio || '', fecha_fin: m.fecha_fin || ''
    };
    msg = '';
  }

  function cancelar() { editId = null; form = vacio(); }

  async function guardar(e) {
    e.preventDefault();
    if (guardando || !form.nombre.trim()) return;
    guardando = true; error = ''; msg = '';
    try {
      const body = { ...form, nombre: form.nombre.trim() };
      if (editId) {
        await api.actualizarMedicamento(editId, body);
        msg = 'Medicamento actualizado';
      } else {
        await api.crearMedicamento(pacienteId, body);
        msg = 'Medicamento registrado';
      }
      cancelar();
      await cargar();
    } catch (err) { error = err.message; }
    finally { guardando = false; }
  }

  async function toggleActivo(m) {
    try { await api.actualizarMedicamento(m.id, { activo: !m.activo }); await cargar(); }
    catch (e) { error = e.message; }
  }

  async function eliminar(m) {
    if (!confirm(`¿Eliminar "${m.nombre}" del expediente?`)) return;
    try { await api.eliminarMedicamento(m.id); await cargar(); }
    catch (e) { error = e.message; }
  }

  const fmtF = (d) => d ? String(d).slice(0, 10) : '—';

  onMount(cargar);
</script>

<div class="meds">
  {#if error}<p class="error">{error}</p>{/if}
  {#if msg}<p class="ok">{msg}</p>{/if}

  {#if puedeEditar}
    <form class="med-form" onsubmit={guardar}>
      <div class="grid">
        <label class="campo req"><span>Medicamento</span><input bind:value={form.nombre} required maxlength="200" placeholder="Ej: Donepezilo" /></label>
        <label class="campo"><span>Dosis</span><input bind:value={form.dosis} maxlength="120" placeholder="Ej: 10 mg" /></label>
        <label class="campo"><span>Frecuencia</span><input bind:value={form.frecuencia} maxlength="120" placeholder="Ej: cada 12 h" /></label>
        <label class="campo"><span>Vía</span>
          <select bind:value={form.via}>
            <option value="">—</option><option>Oral</option><option>Sublingual</option><option>Inyectable</option>
            <option>Tópica</option><option>Inhalada</option><option>Oftálmica</option><option>Ótica</option><option>Otro</option>
          </select></label>
        <label class="campo"><span>Horario</span><input bind:value={form.horario} maxlength="200" placeholder="Ej: 8:00 y 20:00" /></label>
        <label class="campo"><span>Inicio</span><input type="date" bind:value={form.fecha_inicio} /></label>
        <label class="campo"><span>Fin (opcional)</span><input type="date" bind:value={form.fecha_fin} /></label>
        <label class="campo span2"><span>Indicaciones / notas</span><input bind:value={form.indicaciones} maxlength="1000" placeholder="Con alimentos,Precauciones…" /></label>
      </div>
      <div class="acciones-form">
        <button disabled={guardando || !form.nombre.trim()}>{guardando ? 'Guardando…' : editId ? 'Actualizar medicamento' : 'Agregar medicamento'}</button>
        {#if editId}<button type="button" class="ghost" onclick={cancelar}>Cancelar</button>{/if}
      </div>
    </form>
  {/if}

  <div class="filtros">
    <button class="mini" class:activa={filtro === 'todos'} onclick={() => (filtro = 'todos')}>Todos ({meds.length})</button>
    <button class="mini" class:activa={filtro === 'activos'} onclick={() => (filtro = 'activos')}>Activos ({meds.filter((m) => m.activo).length})</button>
    <button class="mini" class:activa={filtro === 'inactivos'} onclick={() => (filtro = 'inactivos')}>Suspendidos ({meds.filter((m) => !m.activo).length})</button>
  </div>

  {#if cargando}
    <p class="muted">Cargando medicamentos…</p>
  {:else if !visibles.length}
    <p class="muted">{meds.length ? 'Sin medicamentos en este filtro.' : 'Sin medicamentos registrados.'}</p>
  {:else}
    <table>
      <thead><tr><th>Medicamento</th><th>Dosis</th><th>Frecuencia</th><th>Vía</th><th>Horario</th><th>Estado</th><th></th></tr></thead>
      <tbody>
        {#each visibles as m (m.id)}
          <tr class:inactivo={!m.activo}>
            <td><b>{m.nombre}</b>{#if m.indicaciones}<br /><small class="muted">{m.indicaciones}</small>{/if}
              {#if m.fecha_inicio || m.fecha_fin}<br /><small class="muted">{fmtF(m.fecha_inicio)} → {m.fecha_fin ? fmtF(m.fecha_fin) : 'indefinido'}</small>{/if}
              {#if m.registrado_por_nombre}<br /><small class="muted">Registró: {m.registrado_por_nombre}</small>{/if}
            </td>
            <td>{m.dosis || '—'}</td>
            <td>{m.frecuencia || '—'}</td>
            <td>{m.via || '—'}</td>
            <td>{m.horario || '—'}</td>
            <td><span class="chip" class:off={!m.activo}>{m.activo ? 'Activo' : 'Suspendido'}</span></td>
            <td class="acciones">
              {#if puedeEditar}
                <button class="mini ghost" onclick={() => editar(m)}>Editar</button>
                <button class="mini ghost" onclick={() => toggleActivo(m)}>{m.activo ? 'Suspender' : 'Reactivar'}</button>
                <button class="mini danger" onclick={() => eliminar(m)}>Eliminar</button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

<style>
  .meds { display: flex; flex-direction: column; gap: .8rem; }
  .muted { color: oklch(0.45 0.03 225); font-size: .85rem; }
  .error { color: oklch(0.55 0.2 27); font-size: .85rem; }
  .ok { color: oklch(0.45 0.08 160); font-size: .85rem; }
  .med-form { background: #fff; border: 1px solid oklch(0.93 0.02 85); border-radius: 10px; padding: .9rem 1rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: .55rem; }
  .span2 { grid-column: span 2; }
  .campo { display: flex; flex-direction: column; gap: .2rem; font-size: .78rem; }
  .campo span { font-weight: 600; color: oklch(0.35 0.04 225); }
  .campo.req span::after { content: ' *'; color: #c0392b; }
  .campo input, .campo select { padding: .42rem .55rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; font-size: .85rem; }
  .acciones-form { display: flex; gap: .5rem; margin-top: .7rem; }
  button { padding: .45rem .85rem; border: 0; border-radius: 8px; background: oklch(0.42 0.068 218); color: #f2eee2; font-weight: 600; cursor: pointer; font-size: .85rem; }
  button:disabled { opacity: .55; cursor: default; }
  button.ghost { background: transparent; color: inherit; border: 1px solid oklch(0.45 0.03 225); }
  .mini { padding: .28rem .65rem; font-size: .78rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; background: #fff; cursor: pointer; }
  .mini.activa { background: oklch(0.42 0.068 218); color: #f2eee2; border-color: transparent; }
  .mini.danger { background: #fdecea; border-color: #e8b4b0; color: #c0392b; }
  .filtros { display: flex; gap: .4rem; }
  table { width: 100%; border-collapse: collapse; font-size: .85rem; background: #fff; border-radius: 10px; overflow: hidden; }
  th, td { text-align: left; padding: .55rem .6rem; border-bottom: 1px solid oklch(0.93 0.02 85); vertical-align: top; }
  th { background: oklch(0.97 0.01 85); font-size: .78rem; }
  tr.inactivo td { opacity: .55; }
  .chip { font-size: .72rem; background: #e8f7ef; color: #14663f; border-radius: 999px; padding: .15rem .6rem; }
  .chip.off { background: #eee; color: #666; }
  .acciones { display: flex; gap: .3rem; flex-wrap: wrap; }
  @media (max-width: 700px) { .span2 { grid-column: span 1; } table { font-size: .78rem; } }
</style>
