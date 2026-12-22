<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/api.js';

  let { pacienteId, pacienteNombre = '', paciente = null, planes = [], perfil = null, onGuardado = null } = $props();

  const puedeEditar = $derived(perfil?.rol === 'admin' || perfil?.rol === 'staff' || perfil?.rol === 'coordinador');
  const esAdmin = $derived(perfil?.rol === 'admin');

  const AREAS = [
    'Área física y funcional', 'Área cognitiva', 'Área psicológica y emocional',
    'Área social y familiar', 'Área nutricional', 'Área de autocuidado y AVD',
    'Área preventiva y seguridad', 'Área de rehabilitación y movilidad',
    'Área de participación y recreación', 'Área de acompañamiento gerontológico'
  ];

  const FRECUENCIAS = ['Diario', '2 veces por semana', '3 veces por semana', 'Semanal', 'Quincenal', 'Mensual', 'Según necesidad', 'Personalizado'];
  const ESTADOS_INV = ['pendiente', 'programada', 'en_proceso', 'realizada', 'requiere_seguimiento', 'suspendida', 'finalizada'];
  const PRIORIDADES = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
  const RESPONSABLES_FIJOS = ['Gerontólogo', 'Médico general', 'Enfermero', 'Psicólogo', 'Licenciado en Terapia Física', 'Nutriólogo', 'Trabajador social', 'Cuidador', 'Otro profesional autorizado'];

  const OPCIONES_VALORACION = {
    independencia: [['independiente', 'Independiente'], ['parcial', 'Parcialmente dependiente'], ['dependiente', 'Dependiente']],
    movilidad: [['buena', 'Buena'], ['limitada', 'Limitada'], ['muy_limitada', 'Muy limitada'], ['postracion', 'Postración'], ['silla_ruedas', 'Usa silla de ruedas']],
    cognitivo: [['intacto', 'Intacto'], ['deterioro_leve', 'Deterioro leve'], ['deterioro_moderado', 'Deterioro moderado'], ['deterioro_severo', 'Deterioro severo']],
    emocional: [['estable', 'Estable'], ['alterado', 'Alterado'], ['depresion', 'Depresión'], ['ansiedad', 'Ansiedad']],
    nutricional: [['adecuado', 'Adecuado'], ['riesgo', 'En riesgo'], ['deficit', 'Déficit'], ['obesidad', 'Obesidad']],
    social: [['red_fuerte', 'Red de apoyo fuerte'], ['aislamiento_parcial', 'Aislamiento parcial'], ['aislamiento', 'Aislamiento social']]
  };
  const ETIQUETAS_VALORACION = {
    independencia: 'Nivel de independencia funcional', movilidad: 'Movilidad y equilibrio',
    cognitivo: 'Estado cognitivo', emocional: 'Estado emocional',
    nutricional: 'Estado nutricional', social: 'Condiciones sociales y familiares'
  };

  // Sugerencias regla-based según la valoración inicial (nunca se agregan solas)
  const SUGERENCIAS = {
    independencia: { parcial: ['Entrenamiento en vestido', 'Entrenamiento en higiene personal', 'Entrenamiento en alimentación', 'Entrenamiento en uso del sanitario', 'Fomento de independencia'], dependiente: ['Entrenamiento en vestido', 'Entrenamiento en higiene personal', 'Entrenamiento en alimentación', 'Entrenamiento en uso del sanitario', 'Adaptación de actividades cotidianas'] },
    movilidad: { limitada: ['Prevención de caídas', 'Entrenamiento de equilibrio', 'Entrenamiento de marcha', 'Entrenamiento de transferencias'], muy_limitada: ['Prevención de caídas', 'Entrenamiento de equilibrio', 'Reeducación postural', 'Entrenamiento con ayudas técnicas'], postracion: ['Prevención de caídas', 'Prevención de lesiones por presión', 'Entrenamiento de transferencias', 'Orientación sobre uso seguro de ayudas técnicas'], silla_ruedas: ['Prevención de caídas', 'Prevención de lesiones por presión', 'Entrenamiento de transferencias'] },
    cognitivo: { deterioro_leve: ['Estimulación de memoria', 'Atención y concentración', 'Orientación temporal y espacial', 'Actividades de reminiscencia'], deterioro_moderado: ['Estimulación de memoria', 'Orientación temporal y espacial', 'Actividades de reminiscencia', 'Juegos de estimulación cognitiva'], deterioro_severo: ['Actividades de reminiscencia', 'Juegos de estimulación cognitiva', 'Actividades de expresión emocional', 'Supervisión general'] },
    emocional: { alterado: ['Acompañamiento emocional', 'Actividades de relajación', 'Promoción de autonomía'], depresion: ['Acompañamiento emocional', 'Actividades de expresión emocional', 'Detección de señales de aislamiento o malestar'], ansiedad: ['Actividades de relajación', 'Acompañamiento emocional', 'Actividades de autoestima'] },
    nutricional: { riesgo: ['Supervisión de hábitos alimentarios', 'Seguimiento de hidratación', 'Identificación de dificultades durante la alimentación'], deficit: ['Supervisión de hábitos alimentarios', 'Registro de consumo de alimentos', 'Seguimiento de recomendaciones nutricionales'], obesidad: ['Educación alimentaria', 'Registro de consumo de alimentos', 'Supervisión de hábitos alimentarios'] },
    social: { aislamiento_parcial: ['Prevención del aislamiento social', 'Fortalecimiento de redes de apoyo', 'Actividades de convivencia'], aislamiento: ['Prevención del aislamiento social', 'Fortalecimiento de redes de apoyo', 'Actividades de convivencia', 'Actividades intergeneracionales', 'Orientación a familiares'] }
  };

  let catalogo = $state([]);       // [{id, area, nombre}]
  let equipo = $state([]);         // trabajadores
  let cargandoCat = $state(true);
  let error = $state('');
  let msg = $state('');
  let guardando = $state(false);

  // Estado del editor
  let planSel = $state(null);      // plan vigente/editándose (copia de trabajo)
  let trabajando = $state(false);  // true = hay cambios sin guardar
  let busqueda = $state('');
  let areaAbierta = $state(new Set(AREAS.slice(0, 3)));
  let sugerencias = $state([]);    // [{area, nombre}]
  let catAdmin = $state(false);
  let nuevoCat = $state({ area: AREAS[0], nombre: '' });

  // Programación en agenda
  let progModal = $state(null);       // intervención seleccionada
  let progForm = $state(null);
  let progEnviando = $state(false);
  let progResultado = $state('');
  let familiaresPac = $state([]);

  const FRECUENCIAS_AGENDA = [['unica', 'Única'], ['diaria', 'Diaria'], ['semanal', 'Semanal'], ['quincenal', 'Quincenal'], ['mensual', 'Mensual']];
  const MODALIDADES = [['domicilio', 'Domicilio'], ['agencia', 'Agencia'], ['virtual', 'Virtual']];
  const DIAS_SEMANA = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']];

  function abrirProgramacion(inv) {
    progModal = inv;
    progResultado = '';
    progForm = {
      fecha: new Date().toISOString().slice(0, 10),
      hora_inicio: '10:00', hora_fin: '',
      modalidad: 'domicilio',
      trabajador_id: inv.responsable_id || '',
      frecuencia: 'unica', dias: [], hasta: '',
      duracion_min: inv.duracion_min || 45,
      observaciones: inv.observaciones || ''
    };
    if (!familiaresPac.length) {
      api.vinculos().then(async (r) => {
        const vs = (r.vinculos || []).filter((v) => v.paciente_id === pacienteId && v.activo);
        if (!vs.length) return;
        const ps = await api.perfiles().catch(() => ({ perfiles: [] }));
        familiaresPac = vs.map((v) => (ps.perfiles || []).find((p) => p.id === v.familiar_id)).filter(Boolean);
      }).catch(() => {});
    }
  }

  function toggleDiaProg(d) {
    const s = new Set(progForm.dias);
    s.has(d) ? s.delete(d) : s.add(d);
    progForm.dias = [...s];
  }

  async function confirmarProgramacion() {
    if (!progForm || progEnviando) return;
    progEnviando = true; progResultado = '';
    try {
      const planVig = planSel?.id ? planSel : (planVigente || null);
      const r = await api.programarIntervencion({
        paciente_id: pacienteId,
        plan_id: planVig?.id || null,
        intervencion_key: progModal.key || progModal.catalogo_id || null,
        intervencion: progModal,
        programacion: { ...progForm, serie_id: progModal.programacion?.serie_id || undefined }
      });
      progResultado = `Programado: ${r.creadas} visita(s) creada(s)${r.omitidas?.length ? `, ${r.omitidas.length} omitida(s) (${[...new Set(r.omitidas.map((o) => o.motivo))].join(', ')})` : ''}`;
      progModal.estado = 'programada';
      progModal.programacion = { serie_id: r.serie_id, proxima: r.visitas?.[0]?.fecha, total: r.creadas };
      trabajando = true;
      setTimeout(() => { progModal = null; progResultado = ''; }, 1800);
    } catch (e) { progResultado = 'Error: ' + e.message; }
    finally { progEnviando = false; }
  }

  const planVigente = $derived((planes || []).find((p) => p.estado === 'vigente') || (planes || [])[0] || null);

  const areasConItems = $derived.by(() => {
    const q = busqueda.trim().toLowerCase();
    const map = new Map();
    for (const it of catalogo) {
      if (q && !it.nombre.toLowerCase().includes(q) && !it.area.toLowerCase().includes(q)) continue;
      if (!map.has(it.area)) map.set(it.area, []);
      map.get(it.area).push(it);
    }
    return map;
  });

  const seleccionadas = $derived(planSel?.intervenciones || []);

  function intervencionVacia(catItem) {
    return {
      key: crypto.randomUUID(),
      catalogo_id: catItem?.id || null,
      area: catItem?.area || AREAS[0],
      accion: catItem?.nombre || '',
      personalizada: !catItem,
      prioridad: 'media',
      frecuencia: 'Según necesidad',
      duracion_min: 30,
      responsable_id: '',
      responsable: '',
      disciplina: catItem?.area || '',
      estado: 'pendiente',
      fecha_inicio: '', fecha_revision: '',
      actividad: '', resultado_esperado: '', indicador_cumplimiento: '',
      objetivos: { general: '', especificos: '', actividad: '', resultado_esperado: '', indicador: '' },
      observaciones: '',
      seguimiento: []
    };
  }

  function nombreDeCatalogo(nombre) {
    const it = catalogo.find((c) => c.nombre === nombre);
    return it ? it.area : '';
  }

  function alternarIntervencion(item) {
    if (!puedeEditar || !planSel) return;
    const existe = seleccionadas.find((i) => (i.catalogo_id && i.catalogo_id === item.id) || (!i.catalogo_id && i.accion === item.nombre));
    if (existe) {
      planSel.intervenciones = seleccionadas.filter((i) => i !== existe);
    } else {
      planSel.intervenciones = [...seleccionadas, intervencionVacia(item)];
      trabajando = true;
    }
  }
  const estaSeleccionada = (item) => seleccionadas.some((i) => (i.catalogo_id && i.catalogo_id === item.id) || (!i.catalogo_id && i.accion === item.nombre));

  function agregarPersonalizada(area) {
    const nombre = prompt('Nombre de la intervención personalizada:');
    if (!nombre?.trim()) return;
    if (seleccionadas.some((i) => i.accion.toLowerCase() === nombre.trim().toLowerCase())) { error = 'Esa intervención ya está en el plan'; return; }
    const inv = intervencionVacia(null);
    inv.area = area; inv.accion = nombre.trim();
    planSel.intervenciones = [...seleccionadas, inv];
    trabajando = true;
  }

  function quitarIntervencion(inv) {
    planSel.intervenciones = seleccionadas.filter((i) => i !== inv);
    trabajando = true;
  }

  function recalcularSugerencias() {
    const v = planSel?.valoracion || {};
    const set = new Map();
    for (const [campo, mapa] of Object.entries(SUGERENCIAS)) {
      const val = v[campo];
      for (const nom of (mapa[val] || [])) {
        const area = nombreDeCatalogo(nom);
        if (area && !estaSeleccionada({ id: null, nombre: nom }) && !set.has(nom)) set.set(nom, { area, nombre: nom });
      }
    }
    sugerencias = [...set.values()];
  }

  function agregarSugerencia(s) {
    const item = catalogo.find((c) => c.nombre === s.nombre && c.area === s.area);
    if (!item || estaSeleccionada(item)) { sugerencias = sugerencias.filter((x) => x !== s); return; }
    planSel.intervenciones = [...seleccionadas, intervencionVacia(item)];
    sugerencias = sugerencias.filter((x) => x !== s);
    trabajando = true;
  }

  function nuevoPlan() {
    planSel = {
      titulo: 'Plan individualizado de atención',
      estado: 'vigente', version: 1,
      valoracion: {}, objetivos: [], intervenciones: [], evaluacion: {}, historial: []
    };
    trabajando = true; sugerencias = []; busqueda = '';
  }

  function editarPlan(p) {
    planSel = JSON.parse(JSON.stringify({
      ...p,
      valoracion: p.valoracion || {}, evaluacion: p.evaluacion || {},
      objetivos: Array.isArray(p.objetivos) ? p.objetivos : [],
      intervenciones: (p.intervenciones || []).map((i) => ({ ...i, key: i.key || crypto.randomUUID(), seguimiento: i.seguimiento || [], objetivos: i.objetivos || {} }))
    }));
    trabajando = false; sugerencias = []; busqueda = '';
  }

  function cerrarEditor() {
    if (trabajando && !confirm('¿Descartar los cambios sin guardar?')) return;
    planSel = null; trabajando = false;
  }

  function toggleArea(area) {
    const s = new Set(areaAbierta);
    s.has(area) ? s.delete(area) : s.add(area);
    areaAbierta = s;
  }

  // ---- Objetivos generales del plan ----
  function addObjetivo() { planSel.objetivos = [...(planSel.objetivos || []), { descripcion: '', indicador: '', fecha_objetivo: '' }]; trabajando = true; }
  function quitarObjetivo(i) { planSel.objetivos = planSel.objetivos.filter((_, x) => x !== i); trabajando = true; }

  // ---- Seguimiento por intervención ----
  function addSeguimiento(inv) {
    inv.seguimiento = [...(inv.seguimiento || []), { fecha: new Date().toISOString().slice(0, 10), actividad: '', observaciones: '', evolucion: '', cumplimiento: '', recomendaciones: '' }];
    trabajando = true;
  }
  function quitarSeguimiento(inv, i) { inv.seguimiento = inv.seguimiento.filter((_, x) => x !== i); trabajando = true; }

  async function guardar() {
    if (!planSel || guardando) return;
    if (!seleccionadas.length && !(planSel.objetivos || []).length) { error = 'Agrega al menos una intervención u objetivo'; return; }
    guardando = true; error = ''; msg = '';
    try {
      const body = {
        paciente_id: pacienteId,
        titulo: planSel.titulo || 'Plan individualizado de atención',
        estado: planSel.estado || 'vigente',
        objetivos: (planSel.objetivos || []).filter((o) => o.descripcion?.trim()),
        intervenciones: seleccionadas,
        valoracion: planSel.valoracion || {},
        evaluacion: planSel.evaluacion || {}
      };
      if (planSel.id) await api.eceEditarPlan(planSel.id, body);
      else await api.eceCrearPlan(body);
      msg = planSel.id ? 'Plan actualizado (nueva versión)' : 'Plan guardado';
      trabajando = false;
      await onGuardado?.();
    } catch (e) { error = e.message; }
    finally { guardando = false; }
  }

  // ---- Catálogo admin ----
  async function cargarCatalogoAdmin() {
    try { const r = await api.planCatalogoAdmin(); catalogo = r.catalogo || []; } catch (e) { error = e.message; }
  }
  async function agregarAlCatalogo() {
    if (!nuevoCat.nombre.trim()) return;
    try {
      const r = await api.crearPlanCatalogoItem(nuevoCat);
      catalogo = [...catalogo, r.item].sort((a, b) => a.area.localeCompare(b.area) || a.orden - b.orden);
      nuevoCat = { area: AREAS[0], nombre: '' };
      msg = 'Intervención agregada al catálogo';
    } catch (e) { error = e.message; }
  }
  async function toggleCatalogo(item) {
    try {
      const r = await api.actualizarPlanCatalogoItem(item.id, { activo: !item.activo });
      catalogo = catalogo.map((c) => (c.id === item.id ? r.item : c));
    } catch (e) { error = e.message; }
  }

  function nombreResponsable(inv) {
    const t = equipo.find((e) => e.id === inv.responsable_id);
    return t ? (t.nombre || t.email) : (inv.responsable || '');
  }
  function resumenIntervencion(inv) {
    const partes = [inv.area];
    if (inv.frecuencia) partes.push(inv.frecuencia);
    const resp = nombreResponsable(inv);
    if (resp) partes.push(resp);
    if (inv.prioridad === 'alta') partes.push('Prioritaria');
    return partes.join(' · ');
  }

  // ---- Impresión ----
  function imprimir() {
    const p = planVigente || planSel;
    if (!p) { error = 'No hay plan para imprimir'; return; }
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const invs = (p.intervenciones || []).map((i) => `<li><b>${esc(i.accion)}</b> <small>(${esc(resumenIntervencion(i))})</small>
      ${i.objetivos?.general ? `<br>Objetivo: ${esc(i.objetivos.general)}` : ''}
      ${i.seguimiento?.length ? `<br>Seguimientos: ${i.seguimiento.length}` : ''}</li>`).join('');
    const objs = (p.objetivos || []).map((o) => `<li>${esc(o.descripcion)}${o.indicador ? ' — indicador: ' + esc(o.indicador) : ''}</li>`).join('');
    const val = Object.entries(p.valoracion || {}).filter(([, v]) => v).map(([k, v]) => `<li>${esc(ETIQUETAS_VALORACION[k] || k)}: ${esc(v)}</li>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Plan de atención</title>
      <style>body{font-family:system-ui,sans-serif;max-width:800px;margin:2rem auto;color:#222}h1{color:#0d3a5c}h2{font-size:1rem;margin-top:1.4rem;border-bottom:1px solid #ccc;padding-bottom:.2rem}ul{padding-left:1.2rem}small{color:#666}</style></head><body>
      <h1>Plan individualizado de atención — Agencia Gerontológica Integral</h1>
      <p><b>Paciente:</b> ${esc(pacienteNombre)} · <b>Versión:</b> v${p.version} · <b>Estado:</b> ${esc(p.estado)} · <b>Elaboró:</b> ${esc(p.autor_nombre || '—')} · <b>Fecha:</b> ${p.updated_at ? new Date(p.updated_at).toLocaleDateString('es-MX') : ''}</p>
      ${val ? `<h2>Valoración inicial</h2><ul>${val}</ul>` : ''}
      ${objs ? `<h2>Objetivos generales</h2><ul>${objs}</ul>` : ''}
      <h2>Intervenciones (${(p.intervenciones || []).length})</h2><ul>${invs || '<li>Sin intervenciones</li>'}</ul>
      <p style="margin-top:2rem;font-size:.8rem;color:#666">Documento generado por AGI · ${new Date().toLocaleString('es-MX')}</p>
      </body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html); w.document.close(); w.focus();
    setTimeout(() => w.print(), 300);
  }

  onMount(async () => {
    try {
      const [c, t] = await Promise.all([api.planCatalogo().catch(() => ({ catalogo: [] })), api.trabajadores().catch(() => ({ trabajadores: [] }))]);
      catalogo = c.catalogo || [];
      equipo = (t.trabajadores || []).filter((x) => x.rol !== 'paciente');
    } catch {}
    cargandoCat = false;
    const vig = planVigente;
    if (vig && puedeEditar && !planSel) editarPlan(vig);
  });
</script>

<div class="plan-wrap">
  {#if error}<p class="error">{error}</p>{/if}
  {#if msg}<p class="ok">{msg}</p>{/if}

  {#if !planSel}
    <!-- Vista resumen / lista de planes -->
    {#if planes.length}
      {#each planes as p (p.id)}
        <div class="plan-card">
          <div class="plan-head">
            <div>
              <b>{p.titulo}</b>
              <span class="muted"> · v{p.version} · {p.estado} · {p.autor_nombre || '—'} · {p.updated_at ? new Date(p.updated_at).toLocaleDateString('es-MX') : ''}</span>
            </div>
            <div class="acciones">
              <button class="mini ghost" onclick={imprimir}>Imprimir</button>
              {#if puedeEditar && p.estado === 'vigente'}
                <button class="mini" onclick={() => editarPlan(p)}>Editar</button>
              {/if}
            </div>
          </div>
          <div class="resumen">
            <span>{(p.intervenciones || []).length} intervención(es)</span>
            <span>{(p.objetivos || []).length} objetivo(s)</span>
            {#if p.valoracion && Object.keys(p.valoracion).length}<span>Valoración registrada</span>{/if}
          </div>
          {#if (p.intervenciones || []).length}
            <details><summary class="muted small">Ver intervenciones</summary>
              <ul class="lista-resumen">{#each p.intervenciones as i}<li><b>{i.accion}</b> <small class="muted">({i.area}{i.frecuencia ? ' · ' + i.frecuencia : ''}{i.estado ? ' · ' + i.estado : ''})</small></li>{/each}</ul>
            </details>
          {/if}
        </div>
      {/each}
    {:else}
      <p class="muted">Sin plan de atención registrado.</p>
    {/if}
    {#if puedeEditar}
      <button class="mini" onclick={nuevoPlan}>+ Nuevo plan de atención</button>
    {/if}
  {:else}
    <!-- Editor del plan -->
    <div class="editor-bar">
      <input class="titulo-in" bind:value={planSel.titulo} disabled={!puedeEditar} />
      <select bind:value={planSel.estado} disabled={!puedeEditar}>
        <option value="vigente">Vigente</option><option value="suspendido">Suspendido</option><option value="cerrado">Cerrado</option>
      </select>
      <button class="mini ghost" onclick={imprimir}>Imprimir</button>
      <button class="mini ghost" onclick={cerrarEditor}>Cerrar</button>
    </div>

    {#if !puedeEditar}
      <p class="muted small">Vista de solo lectura — la edición corresponde a gerontología o medicina.</p>
    {/if}

    <!-- A. Valoración inicial -->
    <details class="seccion" open>
      <summary>A. Valoración inicial</summary>
      <div class="grid-val">
        {#each Object.entries(OPCIONES_VALORACION) as [campo, ops]}
          <label class="campo">
            <span>{ETIQUETAS_VALORACION[campo]}</span>
            <select value={planSel.valoracion?.[campo] || ''} disabled={!puedeEditar}
              onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, [campo]: e.target.value }; trabajando = true; recalcularSugerencias(); }}>
              <option value="">Seleccionar…</option>
              {#each ops as [v, t]}<option value={v}>{t}</option>{/each}
            </select>
          </label>
        {/each}
      </div>
      <div class="grid-val">
        <label class="campo"><span>Diagnóstico / situación gerontológica</span>
          <input value={planSel.valoracion?.diagnostico || ''} disabled={!puedeEditar} onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, diagnostico: e.target.value }; trabajando = true; }} /></label>
        <label class="campo"><span>Riesgos identificados</span>
          <input value={planSel.valoracion?.riesgos || ''} disabled={!puedeEditar} onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, riesgos: e.target.value }; trabajando = true; }} /></label>
        <label class="campo span2"><span>Redes de apoyo</span>
          <input value={planSel.valoracion?.redes_apoyo || ''} disabled={!puedeEditar} onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, redes_apoyo: e.target.value }; trabajando = true; }} /></label>
        <label class="campo span2"><span>Necesidades prioritarias</span>
          <textarea rows="2" value={planSel.valoracion?.necesidades || ''} disabled={!puedeEditar} onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, necesidades: e.target.value }; trabajando = true; }}></textarea></label>
        <label class="campo span2"><span>Observaciones de la valoración</span>
          <textarea rows="2" value={planSel.valoracion?.observaciones || ''} disabled={!puedeEditar} onchange={(e) => { planSel.valoracion = { ...planSel.valoracion, observaciones: e.target.value }; trabajando = true; }}></textarea></label>
      </div>
    </details>

    <!-- Objetivos generales -->
    <details class="seccion" open>
      <summary>Objetivos generales del plan</summary>
      {#each planSel.objetivos || [] as o, i}
        <div class="obj-row">
          <input placeholder="Objetivo…" bind:value={o.descripcion} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
          <input placeholder="Indicador" bind:value={o.indicador} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
          <input type="date" bind:value={o.fecha_objetivo} disabled={!puedeEditar} title="Fecha objetivo" />
          {#if puedeEditar}<button type="button" class="mini danger" onclick={() => quitarObjetivo(i)}>✕</button>{/if}
        </div>
      {:else}<p class="muted small">Sin objetivos generales — puedes trabajar solo con las intervenciones.</p>{/each}
      {#if puedeEditar}<button type="button" class="mini ghost" onclick={addObjetivo}>+ Objetivo</button>{/if}
    </details>

    <!-- B. Catálogo de intervenciones -->
    <details class="seccion" open>
      <summary>B. Intervenciones por área ({seleccionadas.length} seleccionada(s))</summary>
      {#if puedeEditar}
        <div class="buscador">
          <input type="search" placeholder="Buscar intervención…" bind:value={busqueda} />
          <button type="button" class="mini ghost" onclick={recalcularSugerencias}>Sugerir según valoración</button>
        </div>
        {#if sugerencias.length}
          <div class="sugerencias">
            <p class="muted small"><b>Sugerencias según la valoración</b> — revísalas y agrégalas solo si aplican:</p>
            {#each sugerencias as s}
              <span class="sug-chip">{s.nombre} <small>({s.area})</small>
                <button type="button" class="mini ok" onclick={() => agregarSugerencia(s)}>Agregar</button>
                <button type="button" class="mini ghost" onclick={() => (sugerencias = sugerencias.filter((x) => x !== s))}>Descartar</button>
              </span>
            {/each}
          </div>
        {/if}
      {/if}
      {#each AREAS as area}
        {@const items = areasConItems.get(area) || []}
        {#if !busqueda || items.length}
          <div class="area-card">
            <button type="button" class="area-head" onclick={() => toggleArea(area)}>
              <span>{area} <small class="muted">({items.length})</small></span>
              <span>{areaAbierta.has(area) ? '▾' : '▸'}</span>
            </button>
            {#if areaAbierta.has(area)}
              <div class="area-body">
                {#each items as item}
                  <label class="chk" class:sel={estaSeleccionada(item)}>
                    <input type="checkbox" checked={estaSeleccionada(item)} disabled={!puedeEditar} onchange={() => alternarIntervencion(item)} />
                    <span>{item.nombre}</span>
                  </label>
                {:else}<p class="muted small">Sin intervenciones{busqueda ? ' para esa búsqueda' : ''}.</p>{/each}
                {#if puedeEditar}
                  <button type="button" class="mini ghost" onclick={() => agregarPersonalizada(area)}>+ Personalizada</button>
                {/if}
              </div>
            {/if}
          </div>
        {/if}
      {/each}
    </details>

    <!-- Intervenciones seleccionadas: detalle -->
    {#if seleccionadas.length}
      <details class="seccion" open>
        <summary>C. Detalle de intervenciones seleccionadas</summary>
        {#each seleccionadas as inv (inv.key)}
          <div class="inv-card">
            <div class="inv-head">
              <b>{inv.accion}</b>
              {#if inv.personalizada}<span class="chip">personalizada</span>{/if}
              <span class="chip pri-{inv.prioridad}">{inv.prioridad}</span>
              <span class="chip estado-{inv.estado}">{inv.estado.replace(/_/g, ' ')}</span>
              {#if puedeEditar && inv.estado !== 'finalizada' && inv.estado !== 'suspendida'}
                <button type="button" class="mini ok" onclick={() => abrirProgramacion(inv)}>Programar en agenda</button>
              {/if}
              {#if puedeEditar}<button type="button" class="mini danger" onclick={() => quitarIntervencion(inv)}>Quitar</button>{/if}
            </div>
            <p class="muted small">{inv.area}</p>
            {#if inv.programacion?.total}
              <p class="muted small prog-line">Agenda: {inv.programacion.total} sesión(es) programada(s){inv.programacion.proxima ? ' · próxima: ' + inv.programacion.proxima : ''}</p>
            {/if}
            <div class="grid-det">
              <label class="campo"><span>Frecuencia</span>
                <select bind:value={inv.frecuencia} disabled={!puedeEditar} onchange={() => (trabajando = true)}>
                  {#each FRECUENCIAS as f}<option>{f}</option>{/each}
                </select></label>
              <label class="campo"><span>Duración sesión (min)</span>
                <input type="number" min="5" max="480" bind:value={inv.duracion_min} disabled={!puedeEditar} onchange={() => (trabajando = true)} /></label>
              <label class="campo"><span>Prioridad</span>
                <select bind:value={inv.prioridad} disabled={!puedeEditar} onchange={() => (trabajando = true)}>
                  {#each PRIORIDADES as [v, t]}<option value={v}>{t}</option>{/each}
                </select></label>
              <label class="campo"><span>Estado</span>
                <select bind:value={inv.estado} disabled={!puedeEditar} onchange={() => (trabajando = true)}>
                  {#each ESTADOS_INV as e}<option value={e}>{e.replace(/_/g, ' ')}</option>{/each}
                </select></label>
              <label class="campo"><span>Responsable</span>
                <select bind:value={inv.responsable_id} disabled={!puedeEditar} onchange={(e) => {
                  const t = equipo.find((x) => x.id === e.target.value);
                  inv.responsable = t ? (t.nombre || t.email) : '';
                  trabajando = true;
                }}>
                  <option value="">Seleccionar…</option>
                  {#each equipo as t (t.id)}<option value={t.id}>{t.nombre || t.email}{t.profesion ? ' — ' + t.profesion : ''}</option>{/each}
                </select></label>
              <label class="campo"><span>Disciplina / rol</span>
                <select bind:value={inv.disciplina} disabled={!puedeEditar} onchange={() => (trabajando = true)}>
                  {#each RESPONSABLES_FIJOS as r}<option>{r}</option>{/each}
                </select></label>
              <label class="campo"><span>Fecha inicio</span>
                <input type="date" bind:value={inv.fecha_inicio} disabled={!puedeEditar} onchange={() => (trabajando = true)} /></label>
              <label class="campo"><span>Fecha revisión</span>
                <input type="date" bind:value={inv.fecha_revision} disabled={!puedeEditar} onchange={() => (trabajando = true)} /></label>
            </div>

            <div class="grid-obj">
              <label class="campo"><span>Objetivo general</span>
                <input bind:value={inv.objetivos.general} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
              <label class="campo"><span>Objetivos específicos</span>
                <textarea rows="2" bind:value={inv.objetivos.especificos} disabled={!puedeEditar} oninput={() => (trabajando = true)} placeholder="Uno por línea"></textarea></label>
              <label class="campo"><span>Actividad que se realizará</span>
                <textarea rows="2" bind:value={inv.objetivos.actividad} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
              <label class="campo"><span>Resultado esperado</span>
                <input bind:value={inv.objetivos.resultado_esperado} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
              <label class="campo"><span>Indicador de cumplimiento</span>
                <input bind:value={inv.objetivos.indicador} disabled={!puedeEditar} oninput={() => (trabajando = true)} placeholder="Ej: 4/5 sesiones, escala X"></label>
              <label class="campo"><span>Observaciones</span>
                <textarea rows="2" bind:value={inv.observaciones} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
            </div>

            <!-- Seguimiento -->
            <div class="seg">
              <p class="seg-tit">Seguimiento ({(inv.seguimiento || []).length})</p>
              {#each inv.seguimiento || [] as s, si}
                <div class="seg-row">
                  <input type="date" bind:value={s.fecha} disabled={!puedeEditar} />
                  <input placeholder="Actividad ejecutada" bind:value={s.actividad} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
                  <input placeholder="Observaciones" bind:value={s.observaciones} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
                  <input placeholder="Evolución del paciente" bind:value={s.evolucion} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
                  <input placeholder="Cumplimiento" bind:value={s.cumplimiento} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
                  <input placeholder="Recomendaciones" bind:value={s.recomendaciones} disabled={!puedeEditar} oninput={() => (trabajando = true)} />
                  {#if puedeEditar}<button type="button" class="mini danger" onclick={() => quitarSeguimiento(inv, si)}>✕</button>{/if}
                </div>
              {/each}
              {#if puedeEditar}<button type="button" class="mini ghost" onclick={() => addSeguimiento(inv)}>+ Registro de seguimiento</button>{/if}
            </div>
          </div>
        {/each}
      </details>
    {/if}

    <!-- D. Evaluación de resultados -->
    <details class="seccion">
      <summary>D. Evaluación de resultados</summary>
      <div class="grid-eval">
        <label class="campo"><span>Objetivos alcanzados</span><textarea rows="2" bind:value={planSel.evaluacion.objetivos_alcanzados} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
        <label class="campo"><span>Objetivos parcialmente alcanzados</span><textarea rows="2" bind:value={planSel.evaluacion.objetivos_parciales} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
        <label class="campo"><span>Objetivos no alcanzados</span><textarea rows="2" bind:value={planSel.evaluacion.objetivos_no_alcanzados} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
        <label class="campo"><span>Cambios en funcionalidad</span><input bind:value={planSel.evaluacion.cambios_funcionalidad} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
        <label class="campo"><span>Cambios en movilidad</span><input bind:value={planSel.evaluacion.cambios_movilidad} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
        <label class="campo"><span>Cambios cognitivos observados</span><input bind:value={planSel.evaluacion.cambios_cognitivos} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
        <label class="campo"><span>Participación social</span><input bind:value={planSel.evaluacion.participacion_social} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
        <label class="campo"><span>Nivel de autonomía</span><input bind:value={planSel.evaluacion.autonomia} disabled={!puedeEditar} oninput={() => (trabajando = true)} /></label>
        <label class="campo span2"><span>Observaciones interdisciplinarias</span><textarea rows="3" bind:value={planSel.evaluacion.observaciones} disabled={!puedeEditar} oninput={() => (trabajando = true)}></textarea></label>
      </div>
    </details>

    <!-- Historial de versiones -->
    {#if (planSel.historial || []).length}
      <details class="seccion">
        <summary>Historial de versiones ({planSel.historial.length})</summary>
        {#each [...planSel.historial].reverse() as h}
          <p class="muted small">v{h.version} · {h.updated_at ? new Date(h.updated_at).toLocaleString('es-MX') : ''} · {(h.intervenciones || []).length} intervenciones · estado: {h.estado}</p>
        {/each}
      </details>
    {/if}

    {#if puedeEditar}
      <div class="acciones-finales">
        <button class="mini" disabled={guardando || !trabajando} onclick={guardar}>{guardando ? 'Guardando…' : planSel.id ? 'Guardar nueva versión' : 'Guardar plan'}</button>
        {#if trabajando}<span class="muted small">Cambios sin guardar</span>{/if}
      </div>
    {/if}
  {/if}
</div>

<!-- Modal: programar intervención en agenda -->
{#if progModal && progForm}
  <div class="overlay" onclick={() => (progModal = null)}></div>
  <div class="modal">
    <div class="m-head"><b>Programar en agenda</b><button class="x" onclick={() => (progModal = null)}>✕</button></div>

    <div class="prog-grid">
      <section class="prog-col">
        <h4>Paciente</h4>
        <p class="small"><b>{pacienteNombre || '—'}</b></p>
        {#if paciente?.direccion}<p class="muted small">{paciente.direccion}</p>{/if}
        {#if paciente?.telefono}<p class="muted small">Tel: {paciente.telefono}</p>{/if}
        {#if paciente?.contacto_emergencia}<p class="muted small">Emergencia: {paciente.contacto_emergencia}</p>{/if}
        {#if familiaresPac.length}
          <p class="muted small">Familiar: {familiaresPac.map((f) => f.nombre || f.email).join(', ')}</p>
        {/if}
        {#if paciente?.foto_path}<img class="pac-foto" src={paciente.foto_path} alt="" />{/if}
      </section>
      <section class="prog-col">
        <h4>Intervención</h4>
        <p class="small"><b>{progModal.accion}</b></p>
        <p class="muted small">{progModal.area}</p>
        {#if progModal.objetivos?.general}<p class="muted small">Objetivo: {progModal.objetivos.general}</p>{/if}
        {#if progModal.objetivos?.actividad}<p class="muted small">Actividad: {progModal.objetivos.actividad}</p>{/if}
        <p class="muted small">Duración: {progModal.duracion_min || 45} min{progModal.prioridad === 'alta' ? ' · Prioritaria' : ''}</p>
      </section>
    </div>

    <h4>Programación</h4>
    <div class="grid-det">
      <label class="campo"><span>Fecha inicial *</span><input type="date" bind:value={progForm.fecha} min={new Date().toISOString().slice(0, 10)} /></label>
      <label class="campo"><span>Hora inicio *</span><input type="time" bind:value={progForm.hora_inicio} /></label>
      <label class="campo"><span>Hora fin</span><input type="time" bind:value={progForm.hora_fin} /></label>
      <label class="campo"><span>Modalidad</span>
        <select bind:value={progForm.modalidad}>{#each MODALIDADES as [v, t]}<option value={v}>{t}</option>{/each}</select></label>
      <label class="campo"><span>Profesional responsable</span>
        <select bind:value={progForm.trabajador_id}>
          <option value="">Sin asignar</option>
          {#each equipo as t (t.id)}<option value={t.id}>{t.nombre || t.email}{t.profesion ? ' — ' + t.profesion : ''}</option>{/each}
        </select></label>
      <label class="campo"><span>Frecuencia</span>
        <select bind:value={progForm.frecuencia} onchange={() => { if (progForm.frecuencia !== 'semanal') progForm.dias = []; }}>{#each FRECUENCIAS_AGENDA as [v, t]}<option value={v}>{t}</option>{/each}</select></label>
      {#if progForm.frecuencia !== 'unica'}
        <label class="campo"><span>Hasta (fecha fin)</span><input type="date" bind:value={progForm.hasta} /></label>
      {/if}
      {#if progForm.frecuencia === 'semanal'}
        <div class="campo"><span>Días de la semana (vacío = mismo día semanal)</span>
          <div class="dias-chk">
            {#each DIAS_SEMANA as [d, lbl]}
              <button type="button" class="mini" class:activa={progForm.dias.includes(Number(d))} onclick={() => toggleDiaProg(Number(d))}>{lbl}</button>
            {/each}
          </div>
        </div>
      {/if}
      <label class="campo span2"><span>Observaciones / indicaciones</span><textarea rows="2" bind:value={progForm.observaciones}></textarea></label>
    </div>

    {#if progResultado}<p class="{progResultado.startsWith('Error') ? 'error' : 'ok'}">{progResultado}</p>{/if}
    <div class="acciones-finales">
      <button class="mini" disabled={progEnviando || !progForm.fecha || !progForm.hora_inicio} onclick={confirmarProgramacion}>
        {progEnviando ? 'Programando…' : progForm.frecuencia === 'unica' ? 'Programar visita' : 'Programar serie de visitas'}
      </button>
      <button class="mini ghost" onclick={() => (progModal = null)}>Cancelar</button>
    </div>
  </div>
{/if}

{#if esAdmin}
  <details class="seccion cat-admin">
    <summary>Administrar catálogo de intervenciones</summary>
    <div class="row-form">
      <select bind:value={nuevoCat.area}>{#each AREAS as a}<option>{a}</option>{/each}</select>
      <input placeholder="Nombre de la intervención" bind:value={nuevoCat.nombre} />
      <button type="button" class="mini" onclick={agregarAlCatalogo}>Agregar</button>
    </div>
    <ul class="cat-lista">
      {#each catalogo as c (c.id)}
        <li class:inactivo={!c.activo}>
          <span>{c.area} — {c.nombre}</span>
          <button type="button" class="mini ghost" onclick={() => toggleCatalogo(c)}>{c.activo ? 'Desactivar' : 'Activar'}</button>
        </li>
      {/each}
    </ul>
  </details>
{/if}

<style>
  .plan-wrap { display: flex; flex-direction: column; gap: .8rem; }
  .muted { color: oklch(0.45 0.03 225); font-size: .82rem; }
  .small { font-size: .78rem; }
  .error { color: oklch(0.55 0.2 27); font-size: .85rem; }
  .ok { color: oklch(0.45 0.08 160); font-size: .85rem; }
  .mini { padding: .3rem .7rem; font-size: .78rem; border-radius: 8px; border: 1px solid oklch(0.86 0.02 85); background: #fff; cursor: pointer; }
  .mini.ok { background: #e8f7ef; border-color: #a9dcc0; color: #14663f; }
  .mini.danger { background: #fdecea; border-color: #e8b4b0; color: #c0392b; }
  .mini.ghost { background: transparent; }
  .mini:disabled { opacity: .55; cursor: default; }
  .plan-card { background: #fff; border: 1px solid oklch(0.93 0.02 85); border-radius: 10px; padding: .8rem 1rem; }
  .plan-head { display: flex; justify-content: space-between; align-items: flex-start; gap: .6rem; flex-wrap: wrap; }
  .acciones { display: flex; gap: .4rem; }
  .resumen { display: flex; gap: 1rem; margin: .4rem 0; font-size: .82rem; color: oklch(0.4 0.04 225); }
  .lista-resumen { margin: .4rem 0 0; padding-left: 1.2rem; font-size: .85rem; }
  .editor-bar { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; background: #fff; border: 1px solid oklch(0.93 0.02 85); border-radius: 10px; padding: .7rem .9rem; }
  .titulo-in { flex: 1; min-width: 200px; font-weight: 700; font-size: 1rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; padding: .4rem .6rem; }
  .seccion { background: #fff; border: 1px solid oklch(0.93 0.02 85); border-radius: 10px; padding: .6rem .9rem; }
  .seccion summary { cursor: pointer; font-weight: 700; font-size: .92rem; padding: .2rem 0; }
  .grid-val, .grid-det, .grid-eval { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: .6rem; margin-top: .7rem; }
  .span2 { grid-column: span 2; }
  .campo { display: flex; flex-direction: column; gap: .25rem; font-size: .8rem; }
  .campo span { font-weight: 600; color: oklch(0.35 0.04 225); }
  .campo input, .campo select, .campo textarea { padding: .4rem .55rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; font-size: .85rem; background: #fff; }
  .campo input:disabled, .campo select:disabled, .campo textarea:disabled { background: oklch(0.97 0.01 85); color: oklch(0.5 0.03 225); }
  .buscador { display: flex; gap: .5rem; margin: .6rem 0 .4rem; }
  .buscador input { flex: 1; padding: .45rem .7rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; }
  .sugerencias { background: oklch(0.97 0.02 90); border: 1px solid oklch(0.88 0.05 85); border-radius: 8px; padding: .6rem .8rem; margin-bottom: .6rem; }
  .sug-chip { display: inline-flex; align-items: center; gap: .4rem; background: #fff; border: 1px solid oklch(0.88 0.05 85); border-radius: 999px; padding: .2rem .5rem; margin: .2rem .3rem .2rem 0; font-size: .82rem; }
  .area-card { border: 1px solid oklch(0.94 0.02 85); border-radius: 8px; margin-top: .5rem; overflow: hidden; }
  .area-head { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: .55rem .8rem; background: oklch(0.975 0.01 220); border: none; cursor: pointer; font-weight: 700; font-size: .85rem; color: oklch(0.3 0.05 225); text-align: left; }
  .area-body { padding: .5rem .8rem; display: flex; flex-direction: column; gap: .2rem; }
  .chk { display: flex; align-items: center; gap: .5rem; padding: .3rem .2rem; font-size: .86rem; border-radius: 6px; cursor: pointer; }
  .chk:hover { background: oklch(0.97 0.01 85); }
  .chk.sel { background: oklch(0.95 0.03 90); font-weight: 600; }
  .chk input { accent-color: oklch(0.55 0.1 160); }
  .inv-card { border: 1px solid oklch(0.93 0.02 85); border-radius: 10px; padding: .8rem 1rem; margin-top: .7rem; background: oklch(0.995 0.004 90); }
  .inv-head { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
  .chip { font-size: .68rem; background: oklch(0.94 0.02 85); border-radius: 999px; padding: .12rem .55rem; text-transform: capitalize; }
  .chip.pri-alta { background: #fdecea; color: #c0392b; }
  .chip.pri-media { background: #fff3cd; color: #664d03; }
  .chip.pri-baja { background: #e8f7ef; color: #14663f; }
  .chip.estado-realizada, .chip.estado-finalizada { background: #e8f7ef; color: #14663f; }
  .chip.estado-en_proceso, .chip.estado-programada { background: #e3f0fb; color: #155a8a; }
  .chip.estado-suspendida, .chip.estado-requiere_seguimiento { background: #fff3cd; color: #664d03; }
  .grid-obj { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: .6rem; margin-top: .7rem; }
  .seg { margin-top: .8rem; border-top: 1px dashed oklch(0.9 0.02 85); padding-top: .6rem; }
  .seg-tit { font-weight: 700; font-size: .82rem; margin: 0 0 .4rem; }
  .seg-row { display: grid; grid-template-columns: 130px 1fr 1fr 1fr 1fr 1fr auto; gap: .35rem; margin-bottom: .35rem; }
  .seg-row input { padding: .3rem .45rem; border: 1px solid oklch(0.88 0.02 85); border-radius: 7px; font: inherit; font-size: .78rem; min-width: 0; }
  .acciones-finales { display: flex; align-items: center; gap: .8rem; padding: .4rem 0; }
  .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.5); z-index: 90; }
  .modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(720px, 94vw); max-height: 88vh; overflow-y: auto; background: #fff; border-radius: 14px; padding: 1.2rem 1.4rem; z-index: 95; box-shadow: 0 20px 60px rgba(0,0,0,.3); }
  .m-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .8rem; }
  .m-head b { font-size: 1.05rem; }
  .x { border: none; background: none; font-size: 1.1rem; cursor: pointer; color: #666; }
  .prog-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; margin-bottom: .8rem; }
  .prog-col { background: oklch(0.98 0.008 85); border-radius: 10px; padding: .7rem .9rem; }
  .prog-col h4, .modal h4 { margin: 0 0 .4rem; font-size: .85rem; text-transform: uppercase; letter-spacing: .05em; color: oklch(0.4 0.05 225); }
  .pac-foto { width: 100%; max-width: 140px; border-radius: 10px; margin-top: .5rem; display: block; }
  .dias-chk { display: flex; gap: .3rem; flex-wrap: wrap; }
  .mini.activa { background: oklch(0.42 0.068 218); color: #f2eee2; border-color: transparent; }
  .prog-line { color: oklch(0.42 0.068 218); }
  .cat-admin { margin-top: .8rem; }
  .row-form { display: flex; gap: .5rem; margin: .6rem 0; flex-wrap: wrap; }
  .row-form select, .row-form input { padding: .4rem .6rem; border: 1px solid oklch(0.86 0.02 85); border-radius: 8px; font: inherit; }
  .cat-lista { list-style: none; padding: 0; margin: .5rem 0 0; max-height: 300px; overflow-y: auto; }
  .cat-lista li { display: flex; justify-content: space-between; align-items: center; padding: .3rem .2rem; border-bottom: 1px solid oklch(0.95 0.01 85); font-size: .82rem; }
  .cat-lista li.inactivo { opacity: .45; text-decoration: line-through; }
  @media (max-width: 700px) {
    .seg-row { grid-template-columns: 1fr 1fr; }
    .span2 { grid-column: span 1; }
  }
</style>
