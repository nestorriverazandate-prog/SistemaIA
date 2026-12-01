<script>
  import { ESTADOS_JORNADA, claseEstado, nomPersona, fechaCorta, horaTxt, dinero } from './util.js';

  let { dash, alertas, historial, cargando, onSync, onAlerta, onVerJornada, onVerSolicitud, onIrTab } = $props();

  const SEV = { critica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja' };
  const sevClase = (s) => ({ critica: 'bad', alta: 'bad', media: 'warn', baja: 'info' }[s] || 'warn');
  const TIPO = {
    retraso: 'Retraso', sin_entrada: 'Sin entrada', sin_salida: 'Sin salida',
    sin_asignacion: 'Sin asignar', sustitucion: 'Sustitución',
    reporte_pendiente: 'Reporte', solicitud_antigua: 'Solicitud', cotizacion_pendiente: 'Cotización', por_finalizar: 'Por finalizar'
  };

  const kpis = $derived(dash?.kpis || {});
  const cards = $derived([
    { label: 'Cuidadores', valor: kpis.cuidadores_total ?? '—', sub: `${kpis.cuidadores_disponibles ?? 0} disponibles hoy`, tab: 'cuidadores', cls: '' },
    { label: 'En servicio ahora', valor: kpis.en_servicio ?? '—', sub: `${kpis.cuidadores_activos ?? 0} con jornada activa`, tab: 'monitoreo', cls: 'warn' },
    { label: 'Jornadas hoy', valor: kpis.jornadas_hoy ?? '—', sub: `${kpis.jornadas_hoy_completadas ?? 0} completadas`, tab: 'programacion', cls: '' },
    { label: 'Sin asignar', valor: kpis.jornadas_pendientes ?? '—', sub: 'jornadas futuras sin cuidador', tab: 'programacion', cls: 'bad' },
    { label: 'Completadas del mes', valor: kpis.completadas_mes ?? '—', sub: `mes anterior: ${kpis.completadas_mes_anterior ?? 0}`, tab: 'reportes', cls: '' },
    { label: 'Incidencias del mes', valor: kpis.incidencias_mes ?? '—', sub: 'en reportes de atención', tab: 'reportes', cls: 'bad' },
    { label: 'Solicitudes pendientes', valor: kpis.solicitudes_pendientes ?? '—', sub: 'por revisar o cotizar', tab: 'solicitudes', cls: 'warn' },
    { label: 'Alertas abiertas', valor: alertas?.length ?? '—', sub: 'requieren atención', tab: null, cls: 'bad' }
  ]);
</script>

<div class="kpis">
  {#each cards as c (c.label)}
    <button class="kpi {c.cls}" onclick={() => c.tab && onIrTab?.(c.tab)}>
      <span class="k-v">{c.valor}</span>
      <span class="k-l">{c.label}</span>
      <span class="k-s">{c.sub}</span>
    </button>
  {/each}
</div>

<section class="card">
  <div class="card-head">
    <h2>Centro de alertas <span class="cnt">{alertas?.length || 0} abiertas</span></h2>
    <button class="btn-sec sm" onclick={onSync} disabled={cargando}>↻ Actualizar alertas</button>
  </div>
  {#each alertas || [] as a (a.id)}
    <div class="alerta sev-{a.severidad}">
      <div class="a-main">
        <span class="sem sem-{sevClase(a.severidad)}">{SEV[a.severidad]}</span>
        <span class="a-tipo">{TIPO[a.tipo] || a.tipo}</span>
        <p class="a-msg">{a.mensaje}</p>
        <span class="a-fecha">{new Date(a.created_at).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div class="a-acc">
        {#if a.jornada_id}<button class="mini" onclick={() => onVerJornada?.(a.jornada_id)}>Ver jornada</button>{/if}
        {#if a.solicitud_id}<button class="mini" onclick={() => onVerSolicitud?.(a.solicitud_id)}>Ver solicitud</button>{/if}
        <button class="mini ok" onclick={() => onAlerta?.(a.id, 'atender')}>Atender</button>
        <button class="mini ghost" onclick={() => onAlerta?.(a.id, 'descartar')}>Descartar</button>
      </div>
    </div>
  {:else}
    <p class="muted">Sin alertas abiertas. Todo bajo control.</p>
  {/each}
  {#if historial?.length}
    <details class="hist">
      <summary>Historial reciente ({historial.length})</summary>
      {#each historial as a (a.id)}
        <div class="alerta done">
          <span class="sem sem-ok">{a.estado === 'atendida' ? 'Atendida' : 'Descartada'}</span>
          <p class="a-msg">{a.mensaje}</p>
          <span class="a-fecha">{a.atendida_por ? `por ${a.atendida_por} · ` : ''}{fechaCorta((a.atendida_at || a.created_at || '').slice(0, 10))}</span>
        </div>
      {/each}
    </details>
  {/if}
</section>

<style>
  .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; margin-bottom: 18px; }
  .kpi { background: #fff; border: 1px solid #e9e4d8; border-radius: 14px; padding: 14px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 2px; transition: box-shadow .15s, border-color .15s; }
  .kpi:hover { border-color: #b8932f; box-shadow: 0 4px 14px rgba(13,58,92,.08); }
  .k-v { font-size: 24px; font-weight: 800; color: #0d3a5c; }
  .k-l { font-size: 12px; font-weight: 700; color: #4a5a68; }
  .k-s { font-size: 10.5px; color: #8a94a0; }
  .kpi.warn .k-v { color: #8a5a10; }
  .kpi.bad .k-v { color: #96281b; }
  .card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 20px; box-shadow: 0 2px 10px rgba(13,58,92,.05); margin-bottom: 18px; }
  .card h2 { margin: 0; font-size: 15px; color: #0d3a5c; }
  .cnt { font-size: 11px; background: #fdecea; color: #96281b; padding: 2px 8px; border-radius: 10px; margin-left: 6px; }
  .card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .btn-sec.sm { padding: 6px 12px; font-size: 12px; }
  .alerta { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; border: 1px solid #eee8d8; border-left: 4px solid #d4af37; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; }
  .alerta.sev-critica, .alerta.sev-alta { border-left-color: #c0392b; background: #fdf6f5; }
  .alerta.sev-media { border-left-color: #d4af37; }
  .alerta.sev-baja { border-left-color: #7fa8c9; }
  .alerta.done { opacity: .6; border-left-color: #9db8a4; }
  .a-main { flex: 1; min-width: 0; }
  .a-tipo { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: #8a7a4e; margin-left: 6px; }
  .a-msg { margin: 4px 0; font-size: 13px; color: #24303d; overflow-wrap: break-word; }
  .a-fecha { font-size: 10.5px; color: #9aa5b1; }
  .a-acc { display: flex; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
  .sem { font-size: 9.5px; font-weight: 800; text-transform: uppercase; padding: 2px 7px; border-radius: 8px; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .sem-info { background: #eef5fb; color: #0d5c8a; }
  .mini { padding: 5px 10px; border: none; border-radius: 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; white-space: nowrap; }
  .mini.ok { background: #e5f5ec; color: #14663f; }
  .mini.ghost { background: #fff; border: 1px solid #ddd6c4; color: #4a5a68; }
  .hist { margin-top: 12px; }
  .hist summary { cursor: pointer; font-size: 12px; font-weight: 700; color: #0d5c8a; }
  .muted { color: #8a94a0; font-size: 12.5px; margin: 8px 0; }
</style>
