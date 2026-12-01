<script>
  import { api } from '$lib/api.js';
  import { nomPersona, dinero, fechaCorta, horaTxt, ESTADOS_JORNADA, JORNADA_CORTO, estadoEfectivo } from './util.js';

  let { cuidadores = [], onCambio } = $props();

  let q = $state('');
  let fDisp = $state('todos');       // todos | disponible | ocupado
  let fTurno = $state('todos');      // todos | diurna | nocturna
  let fEstado = $state('todos');
  let fZona = $state('');
  let exp = $state(null);            // expediente abierto
  let cargandoExp = $state(false);

  const zonas = $derived([...new Set(cuidadores.map((c) => c.zona).filter(Boolean))].sort());
  const filtrados = $derived(cuidadores.filter((c) => {
    if (q && !`${c.nombre || ''} ${c.email || ''} ${c.profesion || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (fDisp === 'disponible' && c.jornada_hoy) return false;
    if (fDisp === 'ocupado' && !c.jornada_hoy) return false;
    if (fEstado !== 'todos') {
      const est = (c.estado_laboral || '').toLowerCase();
      if (fEstado === 'activo' && !['activo', 'activo'].includes(est)) return false;
      if (fEstado === 'inactivo' && est === 'activo') return false;
    }
    if (fZona && c.zona !== fZona) return false;
    if (fTurno !== 'todos') {
      const pref = (c.horario || c.dias_disponibles || '').toLowerCase();
      if (fTurno === 'diurna' && pref.includes('nocturna') && !pref.includes('diurna')) return false;
      if (fTurno === 'nocturna' && pref.includes('diurna') && !pref.includes('nocturna')) return false;
    }
    return true;
  }));

  async function abrirExpediente(c) {
    cargandoExp = true; exp = { cuidador: c, cargando: true };
    try { exp = await api.cuidadorExpediente(c.id); }
    catch (e) { exp = { cuidador: c, error: e.message }; }
    finally { cargandoExp = false; }
  }
  const fotoUrl = (c) => `/api/perfiles/${c.id}/foto?t=${Date.now()}`;
  const desempenoClase = (d) => d == null ? '' : d >= 80 ? 'ok' : d >= 60 ? 'warn' : 'bad';
</script>

<div class="dir-card">
  <div class="dir-filtros">
    <input class="f-q" placeholder="🔍 Buscar por nombre, profesión…" bind:value={q} />
    <select bind:value={fDisp}>
      <option value="todos">Disponibilidad: todas</option>
      <option value="disponible">Disponibles hoy</option>
      <option value="ocupado">Con servicio hoy</option>
    </select>
    <select bind:value={fTurno}>
      <option value="todos">Turno: todos</option>
      <option value="diurna">Jornada diurna</option>
      <option value="nocturna">Jornada nocturna</option>
    </select>
    <select bind:value={fEstado}>
      <option value="todos">Estado: todos</option>
      <option value="activo">Activo</option>
      <option value="inactivo">Inactivo/baja</option>
    </select>
    <select bind:value={fZona}>
      <option value="">Zona: todas</option>
      {#each zonas as z}<option value={z}>{z}</option>{/each}
    </select>
  </div>

  <div class="grid-cui">
    {#each filtrados as c (c.id)}
      <button class="cui-card" onclick={() => abrirExpediente(c)}>
        <div class="cui-foto">
          <img src={fotoUrl(c)} alt="" onerror={(e) => (e.target.style.display = 'none')} />
          <span class="cui-iniciales">{(c.nombre || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
          {#if c.jornada_hoy}<span class="cui-badge">En servicio</span>{/if}
        </div>
        <div class="cui-info">
          <b>{c.nombre || c.email}</b>
          <span class="muted">{c.id_laboral ? `#${c.id_laboral} · ` : ''}{c.profesion || c.especialidad || 'Cuidador'}</span>
          <span class="muted">{c.zona ? `📍 ${c.zona}` : ''}{c.experiencia_anos ? ` · ${c.experiencia_anos} años exp.` : ''}</span>
          <div class="cui-stats">
            <span title="Jornadas">{c.stats?.total || 0} jornadas</span>
            <span title="Puntualidad">{c.stats?.puntualidad_pct != null ? c.stats.puntualidad_pct + '% puntual' : '—'}</span>
            <span class="sem sem-{c.jornada_hoy ? 'warn' : 'ok'}">{c.jornada_hoy ? 'Ocupado' : 'Disponible'}</span>
          </div>
        </div>
      </button>
    {:else}
      <p class="muted" style="grid-column:1/-1">Sin cuidadores que coincidan con los filtros.</p>
    {/each}
  </div>
</div>

<!-- Expediente -->
{#if exp}
  <div class="overlay" onclick={() => (exp = null)} role="button" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (exp = null)} aria-label="Cerrar expediente"></div>
  <aside class="exp-panel">
    <div class="exp-head">
      <div class="exp-foto">
        <img src={fotoUrl(exp.cuidador)} alt="" onerror={(e) => (e.target.style.display = 'none')} />
        <span class="cui-iniciales">{(exp.cuidador?.nombre || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
      </div>
      <div>
        <h3>{exp.cuidador?.nombre || exp.cuidador?.email}</h3>
        <p class="muted">{exp.cuidador?.profesion || 'Cuidador'}{exp.cuidador?.id_laboral ? ` · #${exp.cuidador.id_laboral}` : ''}</p>
        {#if exp.desempeno != null}
          <span class="sem sem-{desempenoClase(exp.desempeno)}">Desempeño {exp.desempeno}/100</span>
        {/if}
      </div>
      <button class="mini ghost" onclick={() => (exp = null)}>✕</button>
    </div>
    {#if exp.error}<p class="err">{exp.error}</p>{/if}
    {#if exp.cargando || cargandoExp}<p class="muted">Cargando expediente…</p>{/if}
    {#if exp.metricas}
      <div class="exp-metricas">
        <div><b>{exp.metricas.total_jornadas}</b><span>Jornadas</span></div>
        <div><b>{exp.metricas.finalizadas}</b><span>Finalizadas</span></div>
        <div><b>{exp.metricas.pacientes_atendidos}</b><span>Pacientes</span></div>
        <div><b>{exp.metricas.puntualidad_pct != null ? exp.metricas.puntualidad_pct + '%' : '—'}</b><span>Puntualidad</span></div>
        <div><b>{exp.metricas.reportes_completos_pct != null ? exp.metricas.reportes_completos_pct + '%' : '—'}</b><span>Reportes</span></div>
        <div><b>{exp.metricas.incidencias}</b><span>Incidencias</span></div>
      </div>
      <dl class="exp-datos">
        <div><dt>Teléfono</dt><dd>{exp.cuidador.telefono || '—'}</dd></div>
        <div><dt>Correo</dt><dd>{exp.cuidador.email || '—'}</dd></div>
        <div><dt>Zona</dt><dd>{exp.cuidador.zona || '—'}</dd></div>
        <div><dt>Experiencia</dt><dd>{exp.cuidador.experiencia_anos ? exp.cuidador.experiencia_anos + ' años' : '—'}{exp.cuidador.experiencia_previa ? ` · ${exp.cuidador.experiencia_previa}` : ''}</dd></div>
        <div><dt>Especialidad</dt><dd>{exp.cuidador.especialidad || exp.cuidador.profesion || '—'}</dd></div>
        <div><dt>Cursos</dt><dd>{exp.cuidador.cursos || '—'}</dd></div>
        <div><dt>Disponibilidad</dt><dd>{exp.cuidador.disponibilidad || exp.cuidador.dias_disponibles || '—'}</dd></div>
        <div><dt>Horario</dt><dd>{exp.cuidador.horario || '—'}</dd></div>
        <div><dt>Estado laboral</dt><dd>{exp.cuidador.estado_laboral || '—'}</dd></div>
        <div><dt>Último servicio</dt><dd>{fechaCorta(exp.metricas.ultimo_servicio)}</dd></div>
      </dl>
      <h4 class="exp-h">Historial de jornadas</h4>
      <div class="exp-hist">
        {#each exp.historial as j (j.id)}
          <div class="h-item">
            <div><b>{fechaCorta(j.fecha)}</b> <span class="muted">· {JORNADA_CORTO[j.jornada] || j.jornada}</span></div>
            <div class="muted">{nomPersona(j.pacientes)} · {ESTADOS_JORNADA[j.estado]}</div>
            <div class="muted">{j.hora_inicio || '—'}–{j.hora_fin || '—'}{j.llegada_at ? ` · llegó ${horaTxt(j.llegada_at)}` : ''}</div>
          </div>
        {:else}<p class="muted">Sin jornadas registradas.</p>{/each}
      </div>
    {/if}
  </aside>
{/if}

<style>
  .dir-card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 18px; box-shadow: 0 2px 10px rgba(13,58,92,.05); }
  .dir-filtros { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
  .f-q { flex: 1; min-width: 200px; padding: 9px 12px; border: 1px solid #ddd6c4; border-radius: 10px; font-size: 13px; }
  .dir-filtros select { padding: 9px 10px; border: 1px solid #ddd6c4; border-radius: 10px; font-size: 12.5px; background: #fff; }
  .grid-cui { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .cui-card { display: flex; gap: 12px; text-align: left; background: #fbfaf6; border: 1px solid #e9e4d8; border-radius: 14px; padding: 12px; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
  .cui-card:hover { border-color: #b8932f; box-shadow: 0 4px 14px rgba(13,58,92,.08); }
  .cui-foto { position: relative; width: 58px; height: 58px; flex-shrink: 0; }
  .cui-foto img { position: absolute; inset: 0; width: 58px; height: 58px; border-radius: 12px; object-fit: cover; border: 2px solid #d4af37; z-index: 1; background: #fff; }
  .cui-iniciales { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: #0d3a5c; color: #d4af37; font-weight: 800; font-size: 16px; border-radius: 12px; z-index: 0; }
  .cui-badge { position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); background: #8a5a10; color: #fff; font-size: 8.5px; font-weight: 800; padding: 2px 7px; border-radius: 8px; white-space: nowrap; }
  .cui-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .cui-info b { font-size: 13.5px; color: #0d3a5c; }
  .cui-stats { display: flex; gap: 8px; margin-top: 6px; font-size: 10.5px; color: #6b7a89; flex-wrap: wrap; align-items: center; }
  .muted { color: #8a94a0; font-size: 11.5px; }
  .sem { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.45); z-index: 80; }
  .exp-panel { position: fixed; top: 0; right: 0; bottom: 0; width: min(460px, 100vw); background: #fff; z-index: 90; padding: 20px; overflow-y: auto; box-shadow: -8px 0 30px rgba(0,0,0,.18); }
  .exp-head { display: flex; gap: 12px; align-items: center; margin-bottom: 14px; }
  .exp-foto { position: relative; width: 64px; height: 64px; flex-shrink: 0; }
  .exp-foto img { position: absolute; inset: 0; width: 64px; height: 64px; border-radius: 14px; object-fit: cover; border: 2px solid #d4af37; z-index: 1; background: #fff; }
  .exp-head h3 { margin: 0; font-size: 17px; color: #0d3a5c; }
  .exp-head .mini { margin-left: auto; }
  .exp-metricas { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .exp-metricas div { background: #f8f6f0; border-radius: 10px; padding: 9px; text-align: center; }
  .exp-metricas b { display: block; font-size: 17px; color: #0d3a5c; }
  .exp-metricas span { font-size: 10px; color: #8a94a0; text-transform: uppercase; font-weight: 700; }
  .exp-datos { margin: 0 0 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .exp-datos div { font-size: 12px; }
  .exp-datos dt { color: #8a94a0; font-size: 10px; font-weight: 700; text-transform: uppercase; }
  .exp-datos dd { margin: 0; color: #24303d; }
  .exp-h { font-size: 13px; color: #0d3a5c; margin: 14px 0 8px; }
  .h-item { border-bottom: 1px solid #f3efe4; padding: 8px 0; font-size: 12px; }
  .err { background: #fdecea; color: #c0392b; padding: 8px 12px; border-radius: 8px; font-size: 12.5px; }
</style>
