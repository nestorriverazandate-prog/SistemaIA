<script>
  import { api } from '$lib/api.js';
  import { ESTADOS_JORNADA, JORNADA_LABEL, claseEstado, nomPersona, hoyISO, horaTxt, minutosAtraso, estadoEfectivo, dinero } from './util.js';

  let { jornadas = [], onRecargar } = $props();

  let filtro = $state('hoy');   // hoy | activas | semana | todas
  let auto = $state(false);
  let timer = null;

  const ACTIVAS = ['programada', 'confirmada', 'en_atencion', 'retrasada', 'requiere_sustitucion'];
  const hoy = hoyISO();

  const filtradas = $derived(jornadas.filter((j) => {
    const act = ACTIVAS.includes(j.estado);
    if (filtro === 'hoy') return j.fecha === hoy;
    if (filtro === 'activas') return act && j.fecha >= hoy;
    if (filtro === 'semana') { const f = new Date(); f.setDate(f.getDate() + 7); return j.fecha >= hoy && j.fecha <= f.toISOString().slice(0, 10); }
    return true;
  }).sort((a, b) => (a.fecha + (a.hora_inicio || '')).localeCompare(b.fecha + (b.hora_inicio || ''))));

  const enServicio = $derived(filtradas.filter((j) => j.estado === 'en_atencion'));
  const porIniciar = $derived(filtradas.filter((j) => ['programada', 'confirmada', 'retrasada'].includes(j.estado) && j.fecha === hoy));
  const sinSalida = $derived(jornadas.filter((j) => j.estado === 'en_atencion' && j.fecha < hoy));
  const conIncidencia = $derived(jornadas.filter((j) => j.estado === 'finalizada' && j.reporte?.incidencias && String(j.reporte.incidencias).trim() && !j.reporte_revisado));

  function minutosTranscurridos(j) {
    if (!j.llegada_at) return null;
    const base = j.estado === 'finalizada' && j.salida_at ? new Date(j.salida_at) : new Date();
    return Math.round((base - new Date(j.llegada_at)) / 60000);
  }
  function estadoVisual(j) {
    const e = estadoEfectivo(j);
    if (e === 'retrasada') return 'Retrasada';
    return ESTADOS_JORNADA[e] || e;
  }
  $effect(() => {
    if (!auto) { if (timer) clearInterval(timer); timer = null; return; }
    timer = setInterval(() => onRecargar?.(), 60000);
    return () => timer && clearInterval(timer);
  });
</script>

<div class="mon-card">
  <div class="mon-head">
    <div class="mon-tabs">
      {#each [['hoy', 'Hoy'], ['activas', 'Activas'], ['semana', 'Próx. 7 días'], ['todas', 'Historial']] as [v, l]}
        <button class="vt {filtro === v ? 'on' : ''}" onclick={() => (filtro = v)}>{l}</button>
      {/each}
    </div>
    <label class="auto"><input type="checkbox" bind:checked={auto} /> Auto 60s</label>
    <button class="btn-sec sm" onclick={() => onRecargar?.()}>↻ Actualizar</button>
  </div>

  {#if enServicio.length}
    <h3 class="sec-t en">● En atención ahora ({enServicio.length})</h3>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Cuidador</th><th>Paciente</th><th>Jornada</th><th>Entrada real</th><th>Transcurrido</th><th>Estado</th><th>Ubicación</th></tr></thead>
      <tbody>
        {#each enServicio as j (j.id)}
          <tr>
            <td><b>{nomPersona(j.perfiles)}</b></td>
            <td>{nomPersona(j.pacientes)}</td>
            <td>{JORNADA_LABEL[j.jornada]}</td>
            <td>{j.llegada_at ? horaTxt(j.llegada_at) : '—'}</td>
            <td>{minutosTranscurridos(j) != null ? minutosTranscurridos(j) + ' min' : '—'}</td>
            <td><span class="sem sem-warn">{estadoVisual(j)}</span></td>
            <td>{#if j.lat && j.lng}<a class="lk" href="https://www.google.com/maps?q={j.lat},{j.lng}" target="_blank" rel="noopener">Mapa</a>{:else}<span class="muted">—</span>{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table></div>
  {/if}

  {#if porIniciar.length}
    <h3 class="sec-t pen">⏱ Por iniciar hoy ({porIniciar.length})</h3>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Hora prog.</th><th>Cuidador</th><th>Paciente</th><th>Jornada</th><th>Entrada</th><th>Estado</th></tr></thead>
      <tbody>
        {#each porIniciar as j (j.id)}
          {@const at = minutosAtraso(j)}
          <tr class:alerta={at != null && at > 30}>
            <td><b>{j.hora_inicio || '—'}</b>{#if at != null && at > 30}<br><span class="sem sem-bad">+{at} min</span>{/if}</td>
            <td>{j.perfiles ? nomPersona(j.perfiles) : '⚠ sin asignar'}</td>
            <td>{nomPersona(j.pacientes)}</td>
            <td>{JORNADA_LABEL[j.jornada]}</td>
            <td>{#if j.llegada_at}{horaTxt(j.llegada_at)}{:else}<span class="sem sem-bad">sin registro</span>{/if}</td>
            <td><span class="sem sem-{claseEstado(estadoEfectivo(j))}">{estadoVisual(j)}</span></td>
          </tr>
        {/each}
      </tbody>
    </table></div>
  {/if}

  {#if sinSalida.length}
    <h3 class="sec-t mal">⚠ Jornadas sin salida registrada ({sinSalida.length})</h3>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Fecha</th><th>Cuidador</th><th>Paciente</th><th>Entrada</th></tr></thead>
      <tbody>
        {#each sinSalida.slice(0, 10) as j (j.id)}
          <tr><td>{j.fecha}</td><td>{nomPersona(j.perfiles)}</td><td>{nomPersona(j.pacientes)}</td><td>{j.llegada_at ? horaTxt(j.llegada_at) : '—'}</td></tr>
        {/each}
      </tbody>
    </table></div>
  {/if}

  {#if conIncidencia.length}
    <h3 class="sec-t mal">📋 Incidencias sin revisar ({conIncidencia.length})</h3>
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>Fecha</th><th>Cuidador</th><th>Paciente</th><th>Incidencia</th></tr></thead>
      <tbody>
        {#each conIncidencia.slice(0, 10) as j (j.id)}
          <tr><td>{j.fecha}</td><td>{nomPersona(j.perfiles)}</td><td>{nomPersona(j.pacientes)}</td><td class="inc">{String(j.reporte.incidencias).slice(0, 120)}</td></tr>
        {/each}
      </tbody>
    </table></div>
  {/if}

  {#if !enServicio.length && !porIniciar.length && !sinSalida.length && !conIncidencia.length}
    <p class="muted">Sin servicios que supervisar en este filtro.</p>
  {/if}
</div>

<style>
  .mon-card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 18px; box-shadow: 0 2px 10px rgba(13,58,92,.05); }
  .mon-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .mon-tabs { display: flex; gap: 4px; }
  .vt { padding: 6px 12px; border: 1px solid #e3ddcd; background: #fff; border-radius: 8px; font-size: 12px; font-weight: 700; color: #4a5a68; cursor: pointer; }
  .vt.on { background: #0d3a5c; color: #fff; border-color: #0d3a5c; }
  .auto { display: flex; align-items: center; gap: 5px; font-size: 12px; color: #4a5a68; }
  .btn-sec.sm { padding: 7px 12px; font-size: 12px; }
  .sec-t { font-size: 13px; margin: 16px 0 8px; }
  .sec-t.en { color: #14663f; }
  .sec-t.pen { color: #8a5a10; }
  .sec-t.mal { color: #96281b; }
  .tabla-wrap { overflow-x: auto; }
  .tabla { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .tabla th { text-align: left; font-size: 10.5px; text-transform: uppercase; color: #8a94a0; padding: 6px 8px; border-bottom: 1px solid #eee8d8; }
  .tabla td { padding: 8px; border-bottom: 1px solid #f3efe4; color: #24303d; vertical-align: top; }
  .tabla tr.alerta td { background: #fdf6f5; }
  .sem { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 3px 8px; border-radius: 10px; white-space: nowrap; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .sem-info { background: #eef5fb; color: #0d5c8a; }
  .lk { color: #0d5c8a; font-weight: 700; text-decoration: none; }
  .inc { max-width: 280px; }
  .muted { color: #8a94a0; font-size: 12px; }
</style>
