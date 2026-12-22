<script>
 import { onMount } from 'svelte';
 import { api, getToken, setToken } from '$lib/api.js';
 import QRCode from 'qrcode';

 let perfil = $state(null);
 let docs = $state([]);
 let pacientes = $state([]);
 let trabajadores = $state([]);
 let directivos = $state([]);
 let departamentos = $state([]);
 let cfg = $state(null);
 let loading = $state(true);
 let error = $state('');
 let msg = $state('');
 let filtroTipo = $state('');
 let filtroQ = $state('');
 let disenando = $state(false);
 let formSaving = $state(false);
 let ultimoDoc = $state(null);

 const esAdmin = $derived(perfil?.rol === 'admin');
 const puedeDoc = $derived(['admin', 'staff', 'coordinador'].includes(perfil?.rol));
 const nombreAgencia = $derived(cfg?.nombre_agencia || 'Agencia Gerontológica Integral');

 let form = $state(null);
 function abrirDiseno(tipo) {
  form = {
   tipo,
   // constancia
   participante: '', curso: '', horas: '', fecha: '', instructor: '', modalidad: 'presencial',
   tipo_doc: 'constancia', plantilla: 'acreditacion', firmante1: 'Director Institucional', firmante2: 'Responsable Académico',
   // credenciales
   paciente_id: '', trabajador_id: '', vigencia_anios: 1,
   // credencial directivo
   directivo_id: '', nombre: '', cargo: 'Director General', id_institucional: '', area: 'Dirección General',
   correo: '', telefono: '', fecha_emision: '', fecha_vencimiento: '', editar_id: null,
   // foto de identificación (las 3 credenciales)
   foto_data: null, foto_preview: ''
  };
  disenando = true; error = ''; msg = '';
 }

 async function cargar() {
  try {
   const params = new URLSearchParams();
   if (filtroTipo) params.set('tipo', filtroTipo);
   if (filtroQ.trim()) params.set('q', filtroQ.trim());
   const r = await api.documentos('?' + params.toString());
   docs = r.documentos || [];
  } catch (e) { error = e.message; }
 }
 async function cargarCatalogos() {
  try {
   const [p, t, d, c] = await Promise.all([
    api.pacientes().catch(() => ({ pacientes: [] })),
    api.trabajadores().catch(() => ({ trabajadores: [] })),
    api.departamentos().catch(() => ({ departamentos: [] })),
    api.configuracion().catch(() => ({ configuracion: null }))
   ]);
   pacientes = p.pacientes || p || [];
   trabajadores = (t.trabajadores || []).filter((x) => ['staff', 'cuidador', 'coordinador'].includes(x.rol));
   const dirs = await api.directivosDocumentos().catch(() => ({ directivos: [] }));
   directivos = dirs.directivos || [];
   departamentos = d.departamentos || [];
   cfg = c.configuracion;
  } catch {}
 }

 // Convierte la foto a proporción de credencial (3:4) y la reduce para no inflar el JSON
function procesarFoto(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 300; canvas.height = 400; // proporción tipo foto de identificación
    const ctx = canvas.getContext('2d');
    // cover: recorta centrado
    const s = Math.max(canvas.width / img.width, canvas.height / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    form.foto_data = canvas.toDataURL('image/jpeg', 0.85);
    form.foto_preview = form.foto_data;
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(file);
}
function quitarFoto() { form.foto_data = null; form.foto_preview = ''; }

async function generar() {
  if (formSaving || !form) return;
  formSaving = true; error = ''; msg = '';
  try {
   let body;
   if (form.tipo === 'constancia_capacitacion') {
    body = { tipo: form.tipo, titular: form.participante, datos: {
     participante: form.participante, curso: form.curso, horas: form.horas || null,
     fecha: form.fecha || null, instructor: form.instructor || null, modalidad: form.modalidad,
     tipo_doc: form.tipo_doc, plantilla: form.plantilla,
     firmante1: form.firmante1, firmante2: form.firmante2
    }};
   } else if (form.tipo === 'credencial_paciente') {
    const p = pacientes.find((x) => x.id === form.paciente_id);
    if (!p) throw new Error('Selecciona un paciente');
    body = { tipo: form.tipo, titular: `${p.nombre || ''} ${p.apellido || ''}`.trim(), referencia_tipo: 'paciente', referencia_id: p.id,
     datos: { paciente_id: p.id, vigencia_anios: Number(form.vigencia_anios) || 1 } };
   } else if (form.tipo === 'credencial_directivo') {
    if (!form.nombre.trim()) throw new Error('El nombre es requerido');
    const dir = directivos.find((x) => x.id === form.directivo_id);
    body = { tipo: form.tipo, titular: form.nombre.trim(), referencia_tipo: 'perfil', referencia_id: dir?.id || null,
     datos: {
      nombre: form.nombre.trim(), cargo: form.cargo || 'Director General',
      id_institucional: form.id_institucional || null, area: form.area || null,
      correo: form.correo || null, telefono: form.telefono || null,
      fecha_emision: form.fecha_emision || null, fecha_vencimiento: form.fecha_vencimiento || null,
      vigencia_anios: Number(form.vigencia_anios) || 1,
      trabajador_id: dir?.id || null
     }};
    if (form.editar_id) body.editar = true;
   } else {
    const t = trabajadores.find((x) => x.id === form.trabajador_id);
    if (!t) throw new Error('Selecciona un trabajador');
    body = { tipo: form.tipo, titular: t.nombre || t.email, referencia_tipo: 'perfil', referencia_id: t.id,
     datos: { trabajador_id: t.id, vigencia_anios: Number(form.vigencia_anios) || 1 } };
   }
   if (form.tipo !== 'constancia_capacitacion' && form.foto_data) body.datos.foto_data = form.foto_data;
   if (form.editar_id) {
    const { foto_data, ...datosSinFoto } = body.datos;
    const r = await api.actualizarDocumento(form.editar_id, { datos: datosSinFoto, titular: body.titular, foto_data: foto_data || undefined });
    ultimoDoc = r.documento;
   } else {
    const r = await api.crearDocumento(body);
    ultimoDoc = r.documento;
   }
   disenando = false;
   msg = `Documento generado: ${r.documento.folio}`;
   await cargar();
  } catch (e) { error = e.message; }
  finally { formSaving = false; }
 }

 async function cambiarEstado(d, estado) {
  const motivos = { suspendida: 'Motivo de suspensión:', vencida: 'Marcar como vencida (nota opcional):', vigente: 'Motivo (opcional):' };
  const motivo = estado === 'cancelado' ? prompt(`Motivo de cancelación de ${d.folio}:`) : (motivos[estado] ? prompt(motivos[estado]) : '');
  if (motivo === null) return;
  try { await api.actualizarDocumento(d.id, { estado, motivo_cancelacion: motivo || null }); await cargar(); }
  catch (e) { error = e.message; }
 }
 function editarDoc(d) {
  if (d.tipo !== 'credencial_directivo') return;
  const x = d.datos || {};
  abrirDiseno('credencial_directivo');
  Object.assign(form, {
   editar_id: d.id, directivo_id: x.trabajador_id || '', nombre: x.nombre || d.titular || '',
   cargo: x.cargo || 'Director General', id_institucional: x.id_institucional || '', area: x.area || '',
   correo: x.correo || '', telefono: x.telefono || '', fecha_emision: x.fecha_emision || '',
   fecha_vencimiento: x.fecha_vencimiento || '', vigencia_anios: x.vigencia_anios || 1
  });
 }
 async function eliminarDoc(d) {
  if (!confirm(`¿Eliminar definitivamente ${d.folio} (${d.titular || 'sin titular'})? Esta acción no se puede deshacer.`)) return;
  try { await api.eliminarDocumento(d.id); msg = `Documento ${d.folio} eliminado`; await cargar(); }
  catch (e) { error = e.message; }
 }
 function verDoc(d) { window.open(`/documentos/vista?f=${d.folio}`, '_blank'); }
 async function renovarDoc(d) {
  if (!confirm(`¿Generar un documento nuevo (renovación) para ${d.titular || d.folio}?`)) return;
  try { const r = await api.actualizarDocumento(d.id, { accion: 'renovar' }); msg = `Renovado: ${r.documento.folio}`; await cargar(); }
  catch (e) { error = e.message; }
 }

 const conteos = $derived({
  constancia_capacitacion: docs.filter((d) => d.tipo === 'constancia_capacitacion').length,
  credencial_paciente: docs.filter((d) => d.tipo === 'credencial_paciente').length,
  credencial_trabajador: docs.filter((d) => d.tipo === 'credencial_trabajador').length,
  credencial_directivo: docs.filter((d) => d.tipo === 'credencial_directivo').length
 });
 const TARJETAS = [
  { tipo: 'constancia_capacitacion', titulo: 'Constancias de capacitación', desc: 'Cursos, talleres y diplomados — formato carta horizontal con QR de verificación.' },
  { tipo: 'credencial_paciente', titulo: 'Credenciales de pacientes', desc: 'Credencial CR80 con foto, expediente y contacto de emergencia — frente y reverso.' },
  { tipo: 'credencial_trabajador', titulo: 'Credenciales de trabajadores', desc: 'Credencial profesional CR80 con foto, puesto, departamento y vigencia.' },
  { tipo: 'credencial_directivo', titulo: 'Credencial del directivo', desc: 'Credencial ejecutiva CR80 con diseño institucional, cargo, QR y firma — nivel directivo.' }
 ];
 const TIPO_LABEL = { constancia_capacitacion: 'Constancia', credencial_paciente: 'Cred. paciente', credencial_trabajador: 'Cred. trabajador', credencial_directivo: 'Cred. directivo' };

 onMount(async () => {
  if (!getToken()) { loading = false; return; }
  try {
   const me = await api.me();
   perfil = me.user?.perfil;
   if (!perfil) { setToken(null); return; }
   await Promise.all([cargar(), cargarCatalogos()]);
  } catch { setToken(null); }
  finally { loading = false; }
 });
</script>

<svelte:head><title>Documentos institucionales — AGI</title></svelte:head>

{#if loading}
 <main class="card center"><p>Cargando…</p></main>
{:else if !perfil}
 <main class="card center"><p>Inicia sesión.</p><a href="/">Ir al inicio</a></main>
{:else}
<header>
 <a class="brand" href="/"><img src="/logo.png" alt="AGI" /><div><span class="agency">{nombreAgencia}</span><h1>Documentos institucionales</h1></div></a>
 <div><a class="ghost link" href={esAdmin ? '/' : '/mis-pacientes'}>Volver</a><button class="ghost" onclick={() => setToken(null)}>Salir</button></div>
</header>

<main class="layout">
 {#if error}<p class="error">{error}</p>{/if}
 {#if msg}<p class="ok">{msg}</p>{/if}

 <section class="cards">
  {#each TARJETAS as t (t.tipo)}
   <article class="doc-card">
    <h3>{t.titulo}</h3>
    <p class="muted small">{t.desc}</p>
    <p class="count"><b>{conteos[t.tipo] ?? 0}</b> documento(s) generados</p>
    <div class="doc-btns">
     {#if puedeDoc}<button class="mini ok" onclick={() => abrirDiseno(t.tipo)}>Diseñar</button>{/if}
     <button class="mini ghost" onclick={() => { filtroTipo = filtroTipo === t.tipo ? '' : t.tipo; cargar(); }}>Ver documentos</button>
    </div>
   </article>
  {/each}
 </section>

 {#if puedeDoc}
 <button class="btn-principal" onclick={() => abrirDiseno('constancia_capacitacion')}> Diseñar nuevo documento</button>
 {/if}

 <!-- Historial -->
 <section class="card">
  <div class="hist-head">
   <h3>Historial de documentos</h3>
   <div class="filtros">
    <input placeholder="Buscar por nombre o folio…" bind:value={filtroQ} onkeydown={(e) => e.key === 'Enter' && cargar()} />
    <select bind:value={filtroTipo} onchange={cargar}>
     <option value="">Todos los tipos</option>
     <option value="constancia_capacitacion">Constancias</option>
     <option value="credencial_paciente">Credenciales de pacientes</option>
     <option value="credencial_trabajador">Credenciales de trabajadores</option>
     <option value="credencial_directivo">Credencial del directivo</option>
    </select>
    <button class="mini ghost" onclick={cargar}>Filtrar</button>
   </div>
  </div>
  {#if docs.length === 0}<p class="muted">Sin documentos generados todavía.</p>{/if}
  <table>
   <thead><tr><th>Folio</th><th>Tipo</th><th>Titular</th><th>Generado</th><th>Estado</th><th></th></tr></thead>
   <tbody>
    {#each docs as d (d.id)}
     <tr>
      <td class="folio">{d.folio}</td>
      <td>{TIPO_LABEL[d.tipo] || d.tipo}</td>
      <td>{d.titular || '—'}</td>
      <td class="muted small">{new Date(d.created_at).toLocaleDateString('es-MX')}<br />{d.generado_por_nombre || ''}</td>
      <td><span class="chip estado-{d.estado}">{d.estado}</span></td>
      <td class="acciones">
       <button class="mini" onclick={() => verDoc(d)}>Ver / Imprimir</button>
       {#if esAdmin && d.tipo === 'credencial_directivo'}<button class="mini ghost" onclick={() => editarDoc(d)}>Editar</button>{/if}
       {#if puedeDoc && d.estado === 'vigente'}<button class="mini ghost" onclick={() => renovarDoc(d)}>Renovar</button>{/if}
       {#if esAdmin && d.estado === 'vigente'}<button class="mini warn" onclick={() => cambiarEstado(d, 'suspendida')}>Suspender</button><button class="mini warn" onclick={() => cambiarEstado(d, 'cancelado')}>Cancelar</button>{/if}
       {#if esAdmin && (d.estado === 'suspendida' || d.estado === 'vencida' || d.estado === 'cancelado')}<button class="mini ok" onclick={() => cambiarEstado(d, 'vigente')}>Reactivar</button>{/if}
       {#if esAdmin}<button class="mini btn-danger" onclick={() => eliminarDoc(d)}>Eliminar</button>{/if}
      </td>
     </tr>
    {/each}
   </tbody>
  </table>
 </section>
</main>

<!-- Modal diseñador -->
{#if disenando && form}
 <div class="overlay" onclick={() => (disenando = false)}></div>
 <div class="modal">
  <div class="m-head"><b>{form.tipo === 'constancia_capacitacion' ? 'Constancia de capacitación' : form.tipo === 'credencial_paciente' ? 'Credencial de paciente' : form.tipo === 'credencial_trabajador' ? 'Credencial de trabajador' : form.editar_id ? 'Editar credencial de directivo' : 'Credencial del directivo'}</b><button class="x" onclick={() => (disenando = false)}>×</button></div>

  {#if form.tipo === 'constancia_capacitacion'}
   <div class="grid2">
    <label>Tipo de documento<select bind:value={form.tipo_doc}><option value="constancia">Constancia</option><option value="diploma">Diploma</option><option value="asistencia">Constancia de asistencia</option></select></label>
    <label>Plantilla<select bind:value={form.plantilla}><option value="acreditacion">Acreditación</option><option value="participacion">Participación</option><option value="asistencia">Asistencia</option></select></label>
    <label class="span2">Nombre del participante *<input bind:value={form.participante} placeholder="Nombre completo" /></label>
    <label class="span2">Curso / taller / diplomado *<input bind:value={form.curso} /></label>
    <label>Horas<input type="number" min="1" bind:value={form.horas} /></label>
    <label>Fecha de realización<input type="date" bind:value={form.fecha} /></label>
    <label>Modalidad<select bind:value={form.modalidad}><option value="presencial">Presencial</option><option value="virtual">Virtual</option><option value="hibrida">Híbrida</option></select></label>
    <label>Instructor<input bind:value={form.instructor} /></label>
    <label>Firmante 1<input bind:value={form.firmante1} /></label>
    <label>Firmante 2<input bind:value={form.firmante2} /></label>
   </div>
  {:else if form.tipo === 'credencial_paciente'}
   <label>Paciente *
    <select bind:value={form.paciente_id}>
     <option value="">— Seleccionar —</option>
     {#each pacientes as p (p.id)}<option value={p.id}>{p.nombre} {p.apellido}</option>{/each}
    </select>
   </label>
   <label>Vigencia (años)<input type="number" min="1" max="10" bind:value={form.vigencia_anios} /></label>
   <p class="muted small">Se recuperarán automáticamente nombre, foto, número de expediente y contacto de emergencia del expediente.</p>
   <div class="foto-upload">
    {#if form.foto_preview}<img class="foto-previa" src={form.foto_preview} alt="Foto" />{:else}<div class="foto-previa vacia">Sin foto</div>{/if}
    <div>
     <label class="file-btn">Subir foto de identificación<input type="file" accept="image/*" onchange={procesarFoto} hidden /></label>
     {#if form.foto_preview}<button type="button" class="mini ghost" onclick={quitarFoto}>Quitar</button>{/if}
     <p class="muted small">Se recorta a proporción de credencial (3:4). Si no subes foto se usa la del expediente.</p>
    </div>
   </div>
  {:else if form.tipo === 'credencial_trabajador'}
   <label>Trabajador *
    <select bind:value={form.trabajador_id}>
     <option value="">— Seleccionar —</option>
     {#each trabajadores as t (t.id)}<option value={t.id}>{t.nombre || t.email}{t.puesto ? ' — ' + t.puesto : ''}{t.id_laboral ? ' (#' + t.id_laboral + ')' : ''}</option>{/each}
    </select>
   </label>
   <label>Vigencia (años)<input type="number" min="1" max="10" bind:value={form.vigencia_anios} /></label>
   <p class="muted small">Se recuperarán foto, profesión, puesto, departamento y número de empleado del expediente del trabajador.</p>
   <div class="foto-upload">
    {#if form.foto_preview}<img class="foto-previa" src={form.foto_preview} alt="Foto" />{:else}<div class="foto-previa vacia">Sin foto</div>{/if}
    <div>
     <label class="file-btn">Subir foto de identificación<input type="file" accept="image/*" onchange={procesarFoto} hidden /></label>
     {#if form.foto_preview}<button type="button" class="mini ghost" onclick={quitarFoto}>Quitar</button>{/if}
     <p class="muted small">Se recorta a proporción de credencial (3:4). Si no subes foto se usa la del perfil.</p>
    </div>
   </div>
  {:else}
   <label>Perfil institucional (opcional — autocompleta nombre y foto)
    <select bind:value={form.directivo_id} onchange={() => {
     const d = directivos.find((x) => x.id === form.directivo_id);
     if (d && !form.nombre) form.nombre = d.nombre || '';
    }}>
     <option value="">— Captura manual —</option>
     {#each directivos as d (d.id)}<option value={d.id}>{d.nombre || d.email}{d.puesto ? ' — ' + d.puesto : ''}</option>{/each}
    </select>
   </label>
   <div class="grid2">
    <label class="span2">Nombre completo *<input bind:value={form.nombre} placeholder="Nombre del directivo" /></label>
    <label>Cargo institucional<input bind:value={form.cargo} placeholder="Director General" /></label>
    <label>N° de identificación<input bind:value={form.id_institucional} placeholder="ID institucional" /></label>
    <label>Área / departamento<input bind:value={form.area} placeholder="Dirección General" /></label>
    <label>Vigencia (años)<input type="number" min="1" max="10" bind:value={form.vigencia_anios} /></label>
    <label>Correo institucional<input type="email" bind:value={form.correo} /></label>
    <label>Teléfono institucional<input bind:value={form.telefono} /></label>
    <label>Fecha de expedición<input type="date" bind:value={form.fecha_emision} /></label>
    <label>Fecha de vencimiento<input type="date" bind:value={form.fecha_vencimiento} /></label>
   </div>
   <p class="muted small">La fotografía se toma del perfil institucional vinculado (si existe). El diseño incluye franja ejecutiva con detalles dorados, firma del titular y QR de verificación.</p>
   <div class="foto-upload">
    {#if form.foto_preview}<img class="foto-previa" src={form.foto_preview} alt="Foto" />{:else}<div class="foto-previa vacia">Sin foto</div>{/if}
    <div>
     <label class="file-btn">Subir foto institucional<input type="file" accept="image/*" onchange={procesarFoto} hidden /></label>
     {#if form.foto_preview}<button type="button" class="mini ghost" onclick={quitarFoto}>Quitar</button>{/if}
     <p class="muted small">Se recorta a proporción de credencial (3:4). Si no subes foto se usa la del perfil vinculado.</p>
    </div>
   </div>
  {/if}

  {#if error}<p class="error">{error}</p>{/if}
  <div class="acciones-finales">
   <button class="btn-principal" disabled={formSaving} onclick={generar}>{formSaving ? 'Generando…' : 'Generar documento'}</button>
   <button class="ghost" onclick={() => (disenando = false)}>Cancelar</button>
  </div>
 </div>
{/if}

{#if ultimoDoc}
 <div class="overlay" onclick={() => (ultimoDoc = null)}></div>
 <div class="modal">
  <div class="m-head"><b>Documento generado</b><button class="x" onclick={() => (ultimoDoc = null)}>×</button></div>
  <p><strong>{ultimoDoc.folio}</strong></p>
  <div class="acciones-finales">
   <button onclick={() => verDoc(ultimoDoc)}>Ver / Imprimir</button>
   <button class="ghost" onclick={() => (ultimoDoc = null)}>Cerrar</button>
  </div>
 </div>
{/if}
{/if}

<style>
 header { display: flex; justify-content: space-between; align-items: center; padding: .8rem 2rem; background: oklch(0.3 0.05 222); color: #f2eee2; border-bottom: 3px solid oklch(0.7 0.1 78); flex-wrap: wrap; gap: .5rem; }
 .brand { display: flex; align-items: center; gap: .8rem; text-decoration: none; color: inherit; }
 .brand img { width: 44px; height: 44px; border-radius: 8px; }
 .brand h1 { font-size: 1.1rem; margin: 0; }
 .agency { font-size: .72rem; opacity: .8; }
 header div { display: flex; gap: .5rem; align-items: center; }
 .layout { padding: 1.2rem 2rem; max-width: 1100px; margin: 0 auto; }
 .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
 .doc-card { background: #fff; border: 1px solid oklch(0.9 0.02 220); border-radius: 14px; padding: 1.1rem 1.2rem; }
 .doc-card h3 { margin: .4rem 0 .2rem; font-size: 1rem; }
 .count { font-size: .85rem; color: oklch(0.4 0.05 225); }
 .count b { font-size: 1.1rem; }
 .doc-btns { display: flex; gap: .4rem; margin-top: .6rem; }
 .btn-principal { display: block; margin: .8rem auto 1.2rem; padding: .7rem 1.6rem; background: oklch(0.42 0.068 218); color: #f2eee2; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
 .hist-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .6rem; }
 .hist-head h3 { margin: 0; }
 .filtros { display: flex; gap: .4rem; flex-wrap: wrap; }
 .filtros input, .filtros select { padding: .4rem .6rem; border: 1px solid oklch(0.85 0.03 220); border-radius: 8px; font: inherit; font-size: .85rem; }
 table { width: 100%; border-collapse: collapse; margin-top: .8rem; font-size: .85rem; }
 th { text-align: left; font-size: .72rem; text-transform: uppercase; color: oklch(0.45 0.05 225); border-bottom: 2px solid oklch(0.9 0.02 220); padding: .4rem .3rem; }
 td { padding: .5rem .3rem; border-bottom: 1px solid oklch(0.95 0.01 220); vertical-align: top; }
 .folio { font-family: monospace; font-weight: 700; }
 .acciones { display: flex; gap: .3rem; flex-wrap: wrap; }
 .chip { font-size: .68rem; border-radius: 999px; padding: .1rem .5rem; background: oklch(0.93 0.03 150); }
 .chip.cancelado { background: #f8d7da; color: #842029; }
 .overlay { position: fixed; inset: 0; background: rgba(4,24,43,.5); z-index: 90; }
 .modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(680px, 94vw); max-height: 88vh; overflow-y: auto; background: #fff; border-radius: 14px; padding: 1.2rem 1.4rem; z-index: 95; box-shadow: 0 20px 60px rgba(0,0,0,.3); }
 .m-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .8rem; }
 .m-head b { font-size: 1.05rem; }
 .x { border: none; background: none; font-size: 1.1rem; cursor: pointer; color: #666; }
 .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
 .grid2 label, .modal > label { display: flex; flex-direction: column; gap: .2rem; font-size: .82rem; font-weight: 600; margin-bottom: .6rem; }
 .grid2 label.span2 { grid-column: 1 / -1; }
 .modal input, .modal select { padding: .45rem .6rem; border: 1px solid oklch(0.85 0.03 220); border-radius: 8px; font: inherit; font-weight: 400; }
 .foto-upload { display: flex; gap: .8rem; align-items: center; margin-top: .8rem; }
 .foto-previa { width: 54px; height: 72px; object-fit: cover; border-radius: 6px; border: 2px solid oklch(0.85 0.03 220); background: oklch(0.95 0.01 220); flex-shrink: 0; }
 .foto-previa.vacia { display: flex; align-items: center; justify-content: center; font-size: .68rem; color: #999; }
 .file-btn { display: inline-block; padding: .45rem .9rem; background: oklch(0.42 0.068 218); color: #fff; border-radius: 8px; font-size: .82rem; font-weight: 600; cursor: pointer; }
 .acciones-finales { display: flex; gap: .5rem; margin-top: 1rem; }
 button { padding: .5rem .9rem; border: 0; border-radius: 8px; background: oklch(0.42 0.068 218); color: #f2eee2; font-weight: 600; cursor: pointer; font-family: inherit; }
 button.ghost, a.ghost { background: transparent; color: inherit; border: 1px solid oklch(0.55 0.05 222); text-decoration: none; display: inline-block; }
 button.mini { padding: .3rem .7rem; font-size: .78rem; }
 button.warn { background: #b91c1c; }
 button.btn-danger { background: #7f1d1d; }
 button.ok { background: #15803d; }
 .doc-btns .mini.ok, .btn-principal, .acciones-finales button:not(.ghost) { color: #fff; }
 a.link { color: inherit; }
 .error { color: oklch(0.55 0.2 27); }
 .ok { color: #15803d; }
 .muted { color: #777; }
 .small { font-size: .82rem; }
 .center { text-align: center; padding: 4rem; }
 @media (max-width: 700px) { .layout { padding: .8rem; } .grid2 { grid-template-columns: 1fr; } }
</style>
