<script>
  import { api } from '$lib/api.js';
  import { nomPersona, fechaCorta, dinero, JORNADA_CORTO } from './util.js';

  let datos = $state(null);
  let cargando = $state(true);
  let error = $state('');
  let desde = $state(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10));
  let hasta = $state(new Date().toISOString().slice(0, 10));
  let fCui = $state('');
  let fPac = $state('');
  let fTipo = $state('');
  let cuidadores = $state([]);
  let pacientes = $state([]);

  async function cargar() {
    cargando = true; error = '';
    try {
      const p = new URLSearchParams({ desde, hasta });
      if (fCui) p.set('cuidador_id', fCui);
      if (fPac) p.set('paciente_id', fPac);
      if (fTipo) p.set('jornada', fTipo);
      datos = await api.cuidadoresFinanzas('?' + p.toString());
    } catch (e) { error = e.message; }
    finally { cargando = false; }
  }
  $effect(() => { cargar(); });
  $effect(() => {
    api.cuidadoresDirectorio().then((r) => (cuidadores = r.cuidadores || [])).catch(() => {});
    api.pacientes().then((r) => (pacientes = r.pacientes || [])).catch(() => {});
  });
</script>

<div class="fin-card">
  <div class="fin-head">
    <h2>Control financiero · cuidadores</h2>
    <div class="filtros">
      <label>Desde <input type="date" bind:value={desde} /></label>
      <label>Hasta <input type="date" bind:value={hasta} /></label>
      <label>Cuidador <select bind:value={fCui}><option value="">Todos</option>{#each cuidadores as c}<option value={c.id}>{c.nombre}</option>{/each}</select></label>
      <label>Paciente <select bind:value={fPac}><option value="">Todos</option>{#each pacientes as p}<option value={p.id}>{p.nombre} {p.apellido}</option>{/each}</select></label>
      <label>Turno <select bind:value={fTipo}><option value="">Todos</option><option value="diurna">Diurna</option><option value="nocturna">Nocturna</option></select></label>
      <button class="btn-sec sm" onclick={cargar}>Aplicar</button>
    </div>
  </div>
  {#if error}<div class="err">{error}</div>{/if}
  {#if cargando}<p class="muted">Cargando…</p>{/if}

  {#if datos}
    <div class="fin-kpis">
      <div class="fk"><b>{dinero(datos.totales.ingreso)}</b><span>Ingresos</span></div>
      <div class="fk"><b>{dinero(datos.totales.costo)}</b><span>Costos cuidadores</span></div>
      <div class="fk"><b class:margen-pos={datos.totales.margen >= 0} class:margen-neg={datos.totales.margen < 0}>{dinero(datos.totales.margen)}</b><span>Margen bruto</span></div>
      <div class="fk"><b>{datos.totales.jornadas}</b><span>Jornadas</span></div>
      <div class="fk"><b>{datos.totales.pendientes}</b><span>Por facturar</span></div>
      <div class="fk"><b>{datos.totales.ingreso ? Math.round((datos.totales.margen / datos.totales.ingreso) * 100) + '%' : '—'}</b><span>Rentabilidad</span></div>
    </div>

    {#if datos.por_cuidador.length}
      <h3 class="sec-t">Por cuidador</h3>
      <div class="tabla-wrap"><table class="tabla">
        <thead><tr><th>Cuidador</th><th>Jornadas</th><th>Ingresos</th><th>Costos</th><th>Margen</th></tr></thead>
        <tbody>
          {#each datos.por_cuidador as c (c.cuidador)}
            <tr><td><b>{c.cuidador}</b></td><td>{c.jornadas}</td><td>{dinero(c.ingreso)}</td><td>{dinero(c.costo)}</td><td class={c.margen < 0 ? 'neg' : ''}><b>{dinero(c.margen)}</b></td></tr>
          {/each}
        </tbody>
      </table></div>
    {/if}

    <h3 class="sec-t">Detalle por jornada</h3>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Fecha</th><th>Paciente</th><th>Cuidador</th><th>Turno</th><th>Estado</th><th>Ingreso</th><th>Costo</th><th>Margen</th><th>Origen</th></tr></thead>
      <tbody>
        {#each datos.filas as f (f.id)}
          <tr>
            <td>{fechaCorta(f.fecha)}</td>
            <td>{f.paciente}</td>
            <td>{f.cuidador}</td>
            <td>{JORNADA_CORTO[f.jornada] || f.jornada}</td>
            <td><span class="sem sem-{f.estado === 'finalizada' ? 'ok' : f.estado === 'cancelada' ? 'bad' : 'warn'}">{f.estado}</span></td>
            <td>{dinero(f.ingreso)}</td>
            <td>{dinero(f.costo)}</td>
            <td class={f.margen < 0 ? 'neg' : ''}>{dinero(f.margen)}</td>
            <td class="muted">{f.origen}</td>
          </tr>
        {:else}<tr><td colspan="9" class="muted">Sin jornadas en el periodo.</td></tr>{/each}
      </tbody>
    </table></div>
    <p class="nota">El ingreso se toma del monto capturado en la jornada, la cotización de la solicitud o la tarifa configurada (en ese orden). El costo usa el pago al cuidador capturado o el costo estimado de la tarifa. Configura ambos en Tarifas / detalle de jornada.</p>
  {/if}
</div>

<style>
  .fin-card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 18px; box-shadow: 0 2px 10px rgba(13,58,92,.05); }
  .fin-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
  .fin-head h2 { margin: 0; font-size: 16px; color: #0d3a5c; }
  .filtros { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; }
  .filtros label { display: flex; flex-direction: column; gap: 3px; font-size: 10px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
  .filtros input, .filtros select { padding: 7px 9px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 12px; background: #fff; max-width: 160px; }
  .btn-sec.sm { padding: 8px 14px; font-size: 12px; }
  .err { background: #fdecea; color: #c0392b; padding: 8px 12px; border-radius: 8px; font-size: 12.5px; margin-bottom: 10px; }
  .fin-kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin-bottom: 16px; }
  .fk { background: #f8f6f0; border-radius: 12px; padding: 12px; text-align: center; }
  .fk b { display: block; font-size: 17px; color: #0d3a5c; }
  .fk span { font-size: 10px; color: #8a94a0; text-transform: uppercase; font-weight: 700; }
  .margen-pos { color: #14663f !important; }
  .margen-neg { color: #96281b !important; }
  .sec-t { font-size: 13.5px; color: #0d3a5c; margin: 18px 0 8px; }
  .tabla-wrap { overflow-x: auto; }
  .tabla { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .tabla th { text-align: left; font-size: 10.5px; text-transform: uppercase; color: #8a94a0; padding: 6px 8px; border-bottom: 1px solid #eee8d8; }
  .tabla td { padding: 8px; border-bottom: 1px solid #f3efe4; color: #24303d; }
  .neg { color: #96281b; }
  .sem { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 3px 8px; border-radius: 10px; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .muted { color: #8a94a0; font-size: 11.5px; }
  .nota { font-size: 11.5px; color: #8a94a0; margin-top: 14px; line-height: 1.5; }
</style>
