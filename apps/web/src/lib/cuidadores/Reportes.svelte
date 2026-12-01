<script>
  import { api } from '$lib/api.js';
  import { ESTADOS_JORNADA, JORNADA_LABEL, nomPersona, fechaCorta, horaTxt, hoyISO } from './util.js';

  let reportes = $state([]);
  let cargando = $state(true);
  let error = $state('');
  let desde = $state('');
  let hasta = $state('');
  let soloPendientes = $state(true);
  let abierto = $state(null);

  const CAMPOS_REPORTE = [
    ['estado_general', 'Estado general'], ['actividades', 'Actividades realizadas'],
    ['alimentacion', 'Alimentación e hidratación'], ['movilidad', 'Movilidad'],
    ['higiene', 'Higiene y cuidados'], ['estado_emocional', 'Estado emocional'],
    ['incidencias', 'Incidencias'], ['observaciones', 'Observaciones'], ['recomendaciones', 'Recomendaciones']
  ];

  async function cargar() {
    cargando = true; error = '';
    try {
      const p = new URLSearchParams();
      if (desde) p.set('desde', desde);
      if (hasta) p.set('hasta', hasta);
      if (soloPendientes) p.set('solo_pendientes', '1');
      const r = await api.cuidadoresReportes('?' + p.toString());
      reportes = r.reportes || [];
    } catch (e) { error = e.message; }
    finally { cargando = false; }
  }
  async function revisar(j) {
    try { await api.actualizarJornadaCuidado(j.id, { revisar_reporte: true }); await cargar(); }
    catch (e) { error = e.message; }
  }
  $effect(() => { cargar(); });
</script>

<div class="rep-card">
  <div class="rep-head">
    <div class="filtros">
      <label>Desde <input type="date" bind:value={desde} /></label>
      <label>Hasta <input type="date" bind:value={hasta} /></label>
      <label class="chk"><input type="checkbox" bind:checked={soloPendientes} /> Solo pendientes de revisión</label>
      <button class="btn-sec sm" onclick={cargar}>Filtrar</button>
    </div>
  </div>
  {#if error}<div class="err">{error}</div>{/if}
  {#if cargando}<p class="muted">Cargando reportes…</p>{/if}

  {#each reportes as j (j.id)}
    <div class="rep-item">
      <div class="ri-head">
        <div>
          <b>{nomPersona(j.pacientes)}</b>
          <span class="muted"> · {nomPersona(j.perfiles)} · {fechaCorta(j.fecha)} · {JORNADA_LABEL[j.jornada]}</span>
        </div>
        <div class="ri-acc">
          {#if j.reporte_revisado}<span class="sem sem-ok">Revisado{j.reporte_revisado_por ? ' · ' + j.reporte_revisado_por : ''}</span>
          {:else}<button class="mini ok" onclick={() => revisar(j)}>✓ Marcar revisado</button>{/if}
          <button class="mini ghost" onclick={() => (abierto = abierto === j.id ? null : j.id)}>{abierto === j.id ? 'Ocultar' : 'Ver reporte'}</button>
        </div>
      </div>
      {#if abierto === j.id}
        <div class="rep-det">
          {#each CAMPOS_REPORTE as [k, label]}
            {#if j.reporte?.[k]}<p class="small"><b>{label}:</b> {j.reporte[k]}</p>{/if}
          {/each}
          <p class="small muted">Entrada {j.llegada_at ? horaTxt(j.llegada_at) : '—'} · Salida {j.salida_at ? horaTxt(j.salida_at) : '—'}</p>
        </div>
      {/if}
    </div>
  {:else}
    {#if !cargando}<p class="muted">Sin reportes{soloPendientes ? ' pendientes de revisión' : ''} en el periodo.</p>{/if}
  {/each}
</div>

<style>
  .rep-card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 18px; box-shadow: 0 2px 10px rgba(13,58,92,.05); }
  .rep-head { margin-bottom: 14px; }
  .filtros { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; }
  .filtros label { display: flex; flex-direction: column; gap: 3px; font-size: 10.5px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
  .filtros input[type='date'] { padding: 7px 9px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 12.5px; }
  .chk { flex-direction: row !important; align-items: center; gap: 6px !important; text-transform: none !important; font-size: 12px !important; }
  .btn-sec.sm { padding: 8px 14px; font-size: 12px; }
  .err { background: #fdecea; color: #c0392b; padding: 8px 12px; border-radius: 8px; font-size: 12.5px; margin-bottom: 10px; }
  .rep-item { border: 1px solid #eee8d8; border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; }
  .ri-head { display: flex; justify-content: space-between; gap: 10px; align-items: center; flex-wrap: wrap; }
  .ri-head b { color: #0d3a5c; font-size: 13.5px; }
  .ri-acc { display: flex; gap: 6px; align-items: center; }
  .rep-det { margin-top: 10px; padding: 12px; background: #f8f6f0; border-radius: 10px; }
  .small { font-size: 12px; color: #4a5a68; margin: 4px 0; overflow-wrap: break-word; }
  .muted { color: #8a94a0; font-size: 11.5px; }
  .sem { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .mini { padding: 5px 10px; border: none; border-radius: 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; }
  .mini.ok { background: #e5f5ec; color: #14663f; }
  .mini.ghost { background: #fff; border: 1px solid #ddd6c4; color: #4a5a68; }
</style>
