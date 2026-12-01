<script>
  import { api } from '$lib/api.js';
  import {
    ESTADOS_JORNADA, ESTADOS_ACTIVOS, JORNADA_LABEL, JORNADA_CORTO, claseEstado, nomPersona,
    fechaCorta, fechaHoraTxt, horaTxt, minutosAtraso, estadoEfectivo, hoyISO, fmtISO, dinero
  } from './util.js';

  let { jornadas = [], cuidadores = [], focoJornada = null, onCambio, onNueva } = $props();

  let vista = $state('mes');           // mes | semana | dia
  let ref = $state(new Date());        // fecha de referencia
  let sel = $state(null);              // { tipo:'dia', fecha } | { tipo:'jornada', j }
  let error = $state('');
  let ocupado = $state(false);

  // Form reprogramar / facturar dentro del panel
  let edit = $state(null);             // { fecha, hora_inicio, hora_fin, ingreso, costo_cuidador, observaciones }
  let sug = $state(null);              // sugerencias de cuidadores
  let cargandoSug = $state(false);

  const DIAS_SEM = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

  function jornadasDe(fechaISO) {
    return jornadas.filter((j) => j.fecha === fechaISO).sort((a, b) => (a.jornada === 'diurna' ? -1 : 1));
  }
  function inicioSemana(d) { const x = new Date(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); x.setHours(0,0,0,0); return x; }
  function rangoVista() {
    if (vista === 'dia') return [fmtISO(ref), fmtISO(ref)];
    if (vista === 'semana') { const i = inicioSemana(ref); const f = new Date(i); f.setDate(f.getDate() + 6); return [fmtISO(i), fmtISO(f)]; }
    const i = inicioSemana(new Date(ref.getFullYear(), ref.getMonth(), 1));
    const f = new Date(i); f.setDate(f.getDate() + 41);
    return [fmtISO(i), fmtISO(f)];
  }
  const celdas = $derived.by(() => {
    if (vista !== 'mes') return [];
    const [a, b] = rangoVista();
    const out = [];
    const d = new Date(a + 'T12:00:00');
    while (fmtISO(d) <= b) { out.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return out;
  });
  const semanaDias = $derived.by(() => {
    if (vista !== 'semana') return [];
    const i = inicioSemana(ref); const out = [];
    for (let k = 0; k < 7; k++) { const d = new Date(i); d.setDate(d.getDate() + k); out.push(d); }
    return out;
  });
  const titulo = $derived(
    vista === 'mes' ? `${MESES[ref.getMonth()]} ${ref.getFullYear()}`
    : vista === 'semana' ? `Semana del ${fechaCorta(fmtISO(inicioSemana(ref)))}`
    : fechaCorta(fmtISO(ref))
  );
  function mover(dir) {
    const d = new Date(ref);
    if (vista === 'mes') d.setMonth(d.getMonth() + dir);
    else d.setDate(d.getDate() + dir * (vista === 'semana' ? 7 : 1));
    ref = d;
  }
  function irHoy() { ref = new Date(); sel = null; }
  function abrirJornada(j) { sel = { tipo: 'jornada', j }; edit = null; sug = null; }
  function abrirDia(f) { sel = { tipo: 'dia', fecha: f }; }

  // ---- Acciones ----
  async function accion(j, body, msgOk) {
    error = ''; ocupado = true;
    try { await api.actualizarJornadaCuidado(j.id, body); await onCambio?.(); if (sel?.tipo === 'jornada') sel = { tipo: 'jornada', j: { ...j, ...body } }; }
    catch (e) { error = e.message; }
    finally { ocupado = false; }
  }
  function cambiarEstado(j, estado) {
    if (estado === 'cancelada' && !confirm(`¿Cancelar la jornada del ${j.fecha} para ${nomPersona(j.pacientes)}?`)) return;
    if (estado === 'requiere_sustitucion' && !confirm('¿Marcar como requiere sustitución? Se liberará el cuidador asignado.')) return;
    accion(j, { estado });
  }
  function abrirEdit(j) {
    edit = { fecha: j.fecha, hora_inicio: j.hora_inicio || '', hora_fin: j.hora_fin || '', ingreso: j.ingreso ?? '', costo_cuidador: j.costo_cuidador ?? '', observaciones: j.observaciones || '' };
  }
  async function guardarEdit(j) {
    await accion(j, { ...edit, ingreso: edit.ingreso === '' ? null : Number(edit.ingreso), costo_cuidador: edit.costo_cuidador === '' ? null : Number(edit.costo_cuidador) });
    edit = null;
  }
  async function cargarSugerencias(j) {
    cargandoSug = true; sug = null; error = '';
    try {
      const r = await api.cuidadoresDisponibles(`?fecha=${j.fecha}&jornada=${j.jornada}&paciente_id=${j.paciente_id}`);
      sug = r.sugerencias || [];
    } catch (e) { error = e.message; }
    finally { cargandoSug = false; }
  }
  async function asignar(j, cuidadorId) {
    await accion(j, { cuidador_id: cuidadorId });
    sug = null;
  }
  const selJ = $derived(sel?.tipo === 'jornada' ? jornadas.find((x) => x.id === sel.j.id) || sel.j : null);
  const atraso = $derived(selJ ? minutosAtraso(selJ) : null);

  // El panel de alertas puede pedir abrir una jornada concreta
  $effect(() => {
    if (!focoJornada) return;
    const j = jornadas.find((x) => x.id === focoJornada);
    if (j) { abrirJornada(j); vista = 'mes'; }
  });
</script>

<div class="cal-card">
  <div class="cal-head">
    <div class="cal-nav">
      <button class="mini ghost" onclick={() => mover(-1)}>‹</button>
      <button class="mini ghost" onclick={irHoy}>Hoy</button>
      <button class="mini ghost" onclick={() => mover(1)}>›</button>
      <b class="cal-titulo">{titulo}</b>
    </div>
    <div class="cal-vistas">
      {#each [['mes', 'Mes'], ['semana', 'Semana'], ['dia', 'Día']] as [v, l]}
        <button class="vt {vista === v ? 'on' : ''}" onclick={() => { vista = v; }} class:on={vista === v}>{l}</button>
      {/each}
      <button class="btn-sec sm" onclick={() => onNueva?.()}>+ Programar servicio</button>
    </div>
  </div>
  {#if error}<div class="err">{error}</div>{/if}

  <div class="cal-body">
    <div class="cal-main">
      {#if vista === 'mes'}
        <div class="grid-mes">
          {#each DIAS_SEM as d}<div class="dow">{d}</div>{/each}
          {#each celdas as d (fmtISO(d))}
            {@const f = fmtISO(d)}
            {@const js = jornadasDe(f)}
            {@const fuera = d.getMonth() !== ref.getMonth()}
            <button class="celda {fuera ? 'fuera' : ''} {f === hoyISO() ? 'hoy' : ''} {sel?.tipo === 'dia' && sel.fecha === f ? 'sel' : ''}" onclick={() => abrirDia(f)}>
              <span class="num">{d.getDate()}</span>
              <span class="chips">
                {#each js.slice(0, 3) as j (j.id)}
                  <span class="chip {j.jornada} {j.estado === 'finalizada' ? 'fin' : j.estado === 'cancelada' ? 'can' : ''}" title={nomPersona(j.pacientes)}>{j.jornada === 'diurna' ? 'D' : 'N'}</span>
                {/each}
                {#if js.length > 3}<span class="chip mas">+{js.length - 3}</span>{/if}
              </span>
            </button>
          {/each}
        </div>
      {:else if vista === 'semana'}
        <div class="grid-sem">
          {#each semanaDias as d (fmtISO(d))}
            {@const f = fmtISO(d)}
            <div class="col-dia {f === hoyISO() ? 'hoy' : ''}">
              <button class="col-head" onclick={() => abrirDia(f)}><b>{DIAS_SEM[(d.getDay() + 6) % 7]}</b><span>{d.getDate()}</span></button>
              {#each jornadasDe(f) as j (j.id)}
                <button class="jcard {j.jornada} {j.estado}" onclick={() => abrirJornada(j)}>
                  <b>{nomPersona(j.pacientes)}</b>
                  <span>{JORNADA_CORTO[j.jornada]} · {ESTADOS_JORNADA[estadoEfectivo(j)]}</span>
                  <span class="jc-cui">{j.perfiles ? nomPersona(j.perfiles) : '⚠ sin asignar'}</span>
                </button>
              {:else}<p class="vacio">—</p>{/each}
            </div>
          {/each}
        </div>
      {:else}
        <div class="dia-lista">
          {#each jornadasDe(fmtISO(ref)) as j (j.id)}
            <button class="jcard big {j.jornada} {j.estado}" onclick={() => abrirJornada(j)}>
              <div class="jb-top"><b>{nomPersona(j.pacientes)}</b><span class="sem sem-{claseEstado(estadoEfectivo(j))}">{ESTADOS_JORNADA[estadoEfectivo(j)]} · {JORNADA_LABEL[j.jornada]}</span></div>
              <p>{j.perfiles ? nomPersona(j.perfiles) : '⚠ Sin cuidador asignado'} · {j.hora_inicio || '—'}–{j.hora_fin || '—'}</p>
            </button>
          {:else}<p class="vacio">Sin jornadas el {fechaCorta(fmtISO(ref))}</p>{/each}
        </div>
      {/if}
    </div>

    <!-- Panel lateral -->
    {#if sel}
      <aside class="panel">
        {#if sel.tipo === 'dia'}
          <div class="p-head"><b>{fechaCorta(sel.fecha)}</b><button class="mini ghost" onclick={() => (sel = null)}>✕</button></div>
          {#each jornadasDe(sel.fecha) as j (j.id)}
            <button class="jcard {j.jornada} {j.estado}" onclick={() => abrirJornada(j)}>
              <b>{nomPersona(j.pacientes)}</b>
              <span>{JORNADA_CORTO[j.jornada]} · {ESTADOS_JORNADA[estadoEfectivo(j)]}</span>
              <span class="jc-cui">{j.perfiles ? nomPersona(j.perfiles) : '⚠ sin asignar'}</span>
            </button>
          {:else}<p class="muted">Sin jornadas este día.</p>{/each}
        {:else if selJ}
          {@const j = selJ}
          <div class="p-head"><b>Detalle de jornada</b><button class="mini ghost" onclick={() => (sel = null)}>✕</button></div>
          <div class="d-seccion">
            <span class="sem sem-{j.jornada === 'diurna' ? 'ok' : 'info'}">{JORNADA_LABEL[j.jornada]}</span>
            <span class="sem sem-{claseEstado(estadoEfectivo(j))}">{ESTADOS_JORNADA[estadoEfectivo(j)]}</span>
          </div>
          <dl class="d-lista">
            <div><dt>Paciente</dt><dd><b>{nomPersona(j.pacientes)}</b>{#if j.pacientes?.zona}<br><span class="muted">Zona {j.pacientes.zona}</span>{/if}</dd></div>
            <div><dt>Dirección</dt><dd>{j.direccion || j.pacientes?.direccion || '—'}{#if j.direccion || j.pacientes?.direccion}<br><a class="link-maps" href="https://www.google.com/maps/search/?api=1&query={encodeURIComponent(j.direccion || j.pacientes?.direccion || '')}" target="_blank" rel="noopener">Cómo llegar ↗</a>{/if}</dd></div>
            <div><dt>Cuidador</dt><dd>{#if j.perfiles}<b>{nomPersona(j.perfiles)}</b>{:else}⚠ Sin asignar{/if}{#if j.perfiles?.profesion}<br><span class="muted">{j.perfiles.profesion}{j.perfiles.experiencia_anos ? ` · ${j.perfiles.experiencia_anos} años exp.` : ''}</span>{/if}</dd></div>
            <div><dt>Fecha y horario</dt><dd>{fechaCorta(j.fecha)} · {j.hora_inicio || '—'} – {j.hora_fin || '—'}</dd></div>
            <div><dt>Asistencia</dt><dd>Entrada: {j.llegada_at ? `${horaTxt(j.llegada_at)}${atraso != null && atraso > 15 ? ` ⚠ ${atraso} min tarde` : ''}` : 'sin registro'}<br>Salida: {j.salida_at ? horaTxt(j.salida_at) : '—'}</dd></div>
            {#if j.lat && j.lng}<div><dt>Ubicación</dt><dd><a class="link-maps" href="https://www.google.com/maps?q={j.lat},{j.lng}" target="_blank" rel="noopener">Ver en mapa ↗</a></dd></div>{/if}
            {#if j.actividades}<div><dt>Actividades</dt><dd>{j.actividades}</dd></div>{/if}
            {#if j.indicaciones}<div><dt>Indicaciones</dt><dd>{j.indicaciones}</dd></div>{/if}
            {#if j.observaciones}<div><dt>Observaciones</dt><dd>{j.observaciones}</dd></div>{/if}
            {#if j.ingreso != null || j.costo_cuidador != null}<div><dt>Financiero</dt><dd>Ingreso: {dinero(j.ingreso)} · Costo: {dinero(j.costo_cuidador)}</dd></div>{/if}
            {#if j.salida_at && j.llegada_at}<div><dt>Duración</dt><dd>{Math.round((new Date(j.salida_at) - new Date(j.llegada_at)) / 60000)} min</dd></div>{/if}
          </dl>

          {#if j.reporte && Object.values(j.reporte).some((v) => v && String(v).trim())}
            <details class="rep"><summary>📋 Reporte de atención {j.reporte_revisado ? '✓ revisado' : '(pendiente de revisión)'}</summary>
              {#each Object.entries(j.reporte) as [k, v]}{#if v}<p class="small"><b>{k}:</b> {v}</p>{/if}{/each}
              {#if !j.reporte_revisado}<button class="mini ok" onclick={() => accion(j, { revisar_reporte: true })}>Marcar reporte revisado</button>{/if}
            </details>
          {/if}

          {#if !['finalizada', 'cancelada'].includes(j.estado)}
            <div class="d-acc">
              {#if j.estado === 'programada' || j.estado === 'confirmada' || j.estado === 'retrasada'}
                <button class="mini ok" disabled={ocupado} onclick={() => cambiarEstado(j, 'confirmada')}>✓ Confirmar</button>
              {/if}
              <button class="mini" disabled={ocupado} onclick={abrirEdit}>✎ Reprogramar / datos</button>
              {#if !j.cuidador_id || j.estado === 'requiere_sustitucion'}
                <button class="mini warn" disabled={ocupado} onclick={() => cargarSugerencias(j)}>{cargandoSug ? 'Buscando…' : '🔍 Sugerir cuidador'}</button>
              {/if}
              <button class="mini ghost" disabled={ocupado} onclick={() => cambiarEstado(j, 'requiere_sustitucion')}>⚠ Sustitución</button>
              <button class="mini ghost" disabled={ocupado} onclick={() => cambiarEstado(j, 'cancelada')}>Cancelar</button>
            </div>
            {#if sug}
              <div class="sug">
                <p class="small"><b>Cuidadores sugeridos</b> (ordenados por compatibilidad):</p>
                {#each sug.slice(0, 6) as s (s.id)}
                  <div class="sug-item">
                    <div><b>{s.nombre}</b><span class="muted"> {s.profesion || ''}{s.zona ? ` · ${s.zona}` : ''}</span>
                      <div class="muted">{s.motivos.filter((m) => !m.startsWith('Ya tiene')).join(' · ') || 'Disponible'}</div></div>
                    <button class="mini ok" disabled={!s.disponible || ocupado} onclick={() => asignar(j, s.id)}>{s.disponible ? 'Asignar' : 'Ocupado'}</button>
                  </div>
                {:else}<p class="muted">Sin cuidadores registrados.</p>{/each}
              </div>
            {/if}
            {#if edit}
              <div class="edit-box">
                <label>Fecha <input type="date" bind:value={edit.fecha} /></label>
                <div class="frow2">
                  <label>Entrada <input type="time" bind:value={edit.hora_inicio} /></label>
                  <label>Salida <input type="time" bind:value={edit.hora_fin} /></label>
                </div>
                <div class="frow2">
                  <label>Ingreso facturado ($) <input type="number" min="0" step="0.01" bind:value={edit.ingreso} placeholder="auto: cotización/tarifa" /></label>
                  <label>Costo cuidador ($) <input type="number" min="0" step="0.01" bind:value={edit.costo_cuidador} placeholder="auto: tarifa" /></label>
                </div>
                <label>Observaciones <input bind:value={edit.observaciones} /></label>
                <div class="d-acc"><button class="mini ok" onclick={() => guardarEdit(j)}>Guardar</button><button class="mini ghost" onclick={() => (edit = null)}>Cancelar</button></div>
              </div>
            {/if}
          {/if}
        {/if}
      </aside>
    {/if}
  </div>
  <div class="leyenda">
    <span><i class="dot diurna"></i> Jornada diurna</span>
    <span><i class="dot nocturna"></i> Jornada nocturna</span>
    <span><i class="dot finalizada"></i> Finalizada</span>
    <span><i class="dot cancelada"></i> Cancelada</span>
  </div>
</div>

<style>
  .cal-card { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 18px; box-shadow: 0 2px 10px rgba(13,58,92,.05); }
  .cal-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .cal-nav { display: flex; align-items: center; gap: 6px; }
  .cal-titulo { font-size: 16px; color: #0d3a5c; margin-left: 6px; }
  .cal-vistas { display: flex; gap: 4px; align-items: center; }
  .vt { padding: 6px 12px; border: 1px solid #e3ddcd; background: #fff; border-radius: 8px; font-size: 12px; font-weight: 700; color: #4a5a68; cursor: pointer; }
  .vt.on { background: #0d3a5c; color: #fff; border-color: #0d3a5c; }
  .btn-sec.sm { padding: 7px 12px; font-size: 12px; }
  .err { background: #fdecea; color: #c0392b; padding: 8px 12px; border-radius: 8px; font-size: 12.5px; margin-bottom: 10px; }
  .cal-body { display: flex; gap: 14px; align-items: flex-start; }
  .cal-main { flex: 1; min-width: 0; }
  .grid-mes { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
  .dow { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #8a94a0; text-align: center; padding: 4px 0; }
  .celda { border: 1px solid #eee8d8; border-radius: 8px; background: #fff; min-height: 64px; padding: 5px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 3px; }
  .celda:hover { border-color: #b8932f; }
  .celda.fuera { opacity: .4; }
  .celda.hoy { border-color: #d4af37; box-shadow: inset 0 0 0 1px #d4af37; }
  .celda.sel { background: #fdf8ec; }
  .num { font-size: 12px; font-weight: 700; color: #0d3a5c; }
  .chips { display: flex; gap: 3px; flex-wrap: wrap; }
  .chip { width: 18px; height: 18px; border-radius: 5px; font-size: 9px; font-weight: 800; display: flex; align-items: center; justify-content: center; color: #fff; }
  .chip.diurna { background: #d4af37; color: #3a2c05; }
  .chip.nocturna { background: #2e5f8a; }
  .chip.fin { opacity: .55; }
  .chip.can { background: #c9c2b0; }
  .chip.mas { width: auto; padding: 0 4px; background: #eef5fb; color: #0d5c8a; }
  .grid-sem { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
  .col-dia { border: 1px solid #eee8d8; border-radius: 10px; min-height: 200px; padding: 6px; background: #fbfaf6; }
  .col-dia.hoy { border-color: #d4af37; }
  .col-head { width: 100%; display: flex; justify-content: space-between; background: none; border: none; cursor: pointer; padding: 4px 2px; font-size: 12px; color: #0d3a5c; }
  .jcard { display: block; width: 100%; text-align: left; border: 1px solid #e3ddcd; border-radius: 8px; background: #fff; padding: 7px 9px; margin-bottom: 6px; cursor: pointer; font-size: 11.5px; color: #24303d; overflow-wrap: break-word; }
  .jcard:hover { border-color: #b8932f; }
  .jcard b { display: block; font-size: 12px; color: #0d3a5c; }
  .jcard span { display: block; font-size: 10.5px; color: #6b7a89; margin-top: 2px; }
  .jcard.diurna { border-left: 3px solid #d4af37; }
  .jcard.nocturna { border-left: 3px solid #2e5f8a; }
  .jcard.finalizada { opacity: .6; }
  .jcard.cancelada { opacity: .45; text-decoration: line-through; }
  .jcard.big { padding: 12px 14px; font-size: 13px; }
  .jb-top { display: flex; justify-content: space-between; gap: 8px; align-items: center; margin-bottom: 6px; }
  .dia-lista { display: flex; flex-direction: column; gap: 8px; max-width: 560px; }
  .jc-cui { color: #8a7a4e !important; font-weight: 600; }
  .vacio { color: #9aa5b1; font-size: 12px; padding: 8px 4px; }
  .panel { width: 340px; flex-shrink: 0; border: 1px solid #e9e4d8; border-radius: 14px; padding: 14px; background: #fbfaf6; max-height: 640px; overflow-y: auto; position: sticky; top: 70px; }
  .p-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .d-seccion { display: flex; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
  .d-lista { margin: 0 0 12px; display: flex; flex-direction: column; gap: 7px; }
  .d-lista div { display: flex; gap: 8px; font-size: 12.5px; }
  .d-lista dt { color: #8a94a0; font-weight: 700; font-size: 10.5px; text-transform: uppercase; min-width: 86px; padding-top: 2px; }
  .d-lista dd { margin: 0; color: #24303d; flex: 1; min-width: 0; overflow-wrap: break-word; }
  .link-maps { color: #0d5c8a; font-weight: 700; text-decoration: none; font-size: 11.5px; }
  .d-acc { display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0; }
  .mini { padding: 5px 10px; border: none; border-radius: 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: #eef5fb; color: #0d5c8a; }
  .mini.ok { background: #e5f5ec; color: #14663f; }
  .mini.warn { background: #fdf3e0; color: #8a5a10; }
  .mini.ghost { background: #fff; border: 1px solid #ddd6c4; color: #4a5a68; }
  .mini:disabled { opacity: .5; cursor: default; }
  .sem { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 20px; }
  .sem-ok { background: #e5f5ec; color: #14663f; }
  .sem-warn { background: #fdf3e0; color: #8a5a10; }
  .sem-bad { background: #fdecea; color: #96281b; }
  .sem-info { background: #eef5fb; color: #0d5c8a; }
  .rep { margin: 8px 0; padding: 10px; background: #fff; border: 1px solid #eee8d8; border-radius: 10px; font-size: 12px; }
  .rep summary { cursor: pointer; font-weight: 700; color: #0d3a5c; }
  .small { font-size: 12px; color: #4a5a68; margin: 4px 0; }
  .muted { color: #8a94a0; font-size: 11.5px; }
  .sug { margin-top: 10px; padding: 10px; background: #fff; border: 1px solid #d4c9a8; border-radius: 10px; }
  .sug-item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px solid #f3efe4; }
  .sug-item:last-child { border-bottom: none; }
  .edit-box { margin-top: 10px; padding: 12px; background: #fff; border: 1px solid #e9e4d8; border-radius: 10px; display: flex; flex-direction: column; gap: 8px; }
  .edit-box label { display: flex; flex-direction: column; gap: 3px; font-size: 10.5px; font-weight: 700; color: #4a5a68; text-transform: uppercase; }
  .edit-box input { padding: 7px 9px; border: 1px solid #ddd6c4; border-radius: 8px; font-size: 12.5px; }
  .frow2 { display: flex; gap: 8px; }
  .frow2 label { flex: 1; }
  .leyenda { display: flex; gap: 16px; margin-top: 12px; font-size: 11px; color: #6b7a89; flex-wrap: wrap; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; }
  .dot.diurna { background: #d4af37; }
  .dot.nocturna { background: #2e5f8a; }
  .dot.finalizada { background: #9db8a4; }
  .dot.cancelada { background: #c9c2b0; }
  @media (max-width: 1000px) { .grid-sem { grid-template-columns: repeat(4, 1fr); } .panel { width: 100%; position: static; } .cal-body { flex-direction: column; } }
  @media (max-width: 640px) { .grid-mes { grid-template-columns: repeat(7, 1fr); } .celda { min-height: 48px; } }
</style>
