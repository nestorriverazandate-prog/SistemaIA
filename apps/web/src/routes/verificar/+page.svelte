<script>
 import { onMount } from 'svelte';
 import { api } from '$lib/api.js';

 let folio = $state('');
 let resultado = $state(null);
 let error = $state('');
 let buscando = $state(false);

 const TIPO_LABEL = {
  constancia_capacitacion: 'Constancia de capacitación',
  credencial_paciente: 'Credencial de paciente',
  credencial_trabajador: 'Credencial de trabajador',
  credencial_directivo: 'Credencial de directivo'
 };
 const ESTADO_LABEL = { vigente: 'Vigente', vencida: 'Vencida', suspendida: 'Suspendida', cancelado: 'Cancelada' };

 async function verificar(f) {
  const target = f || folio.trim();
  if (!target) return;
  buscando = true; error = ''; resultado = null;
  try { resultado = await api.verificarDocumentoPublico(target); }
  catch (e) { error = e.error || e.message || 'Documento no encontrado'; }
  finally { buscando = false; }
 }

 onMount(() => {
  folio = new URLSearchParams(location.search).get('f') || '';
  if (folio) verificar();
 });
</script>

<svelte:head><title>Verificación de documento — AGI</title></svelte:head>

<main class="wrap">
 <div class="card">
  <div class="head">
   <img src="/logo.png" alt="AGI" />
   <div><h1>Verificación de documentos</h1><p class="muted">Agencia Gerontológica Integral</p></div>
  </div>

  <form onsubmit={(e) => { e.preventDefault(); verificar(); }} class="buscar">
   <input placeholder="Ingresa el folio (ej. CON-2026-0001)" bind:value={folio} />
   <button type="submit" disabled={buscando}>{buscando ? 'Verificando…' : 'Verificar'}</button>
  </form>

  {#if error}<p class="error">{error}</p>{/if}

  {#if resultado}
   <div class="resultado" class:valido={resultado.valido} class:invalido={!resultado.valido}>
    <div class="sello">{resultado.valido ? '✓ DOCUMENTO VÁLIDO' : '✕ DOCUMENTO NO VÁLIDO'}</div>
    <table><tbody>
     <tr><td>Tipo</td><td><b>{TIPO_LABEL[resultado.tipo] || resultado.tipo}</b></td></tr>
     <tr><td>Folio</td><td class="mono">{resultado.folio}</td></tr>
     {#if resultado.titular}<tr><td>Titular</td><td>{resultado.titular}</td></tr>{/if}
     {#if resultado.detalle}<tr><td>{resultado.tipo === 'constancia_capacitacion' ? 'Curso' : 'Cargo'}</td><td>{resultado.detalle}</td></tr>{/if}
     {#if resultado.vigencia}<tr><td>Vigencia</td><td>{resultado.vigencia ? (resultado.tipo === 'credencial_directivo' ? new Date(resultado.vigencia + 'T12:00:00').toLocaleDateString('es-MX') : resultado.vigencia + ' año(s)') : '—'}</td></tr>{/if}
     <tr><td>Fecha de emisión</td><td>{resultado.fecha ? new Date(resultado.fecha).toLocaleDateString('es-MX') : '—'}</td></tr>
     <tr><td>Emisor</td><td>{resultado.emisor}</td></tr>
     {#if resultado.contacto?.telefono}<tr><td>Contacto</td><td>{resultado.contacto.telefono}{resultado.contacto.correo ? ' · ' + resultado.contacto.correo : ''}</td></tr>{/if}
     <tr><td>Estado</td><td><b class:bad={!resultado.valido}>{ESTADO_LABEL[resultado.estado] || resultado.estado}</b></td></tr>
    </tbody></table>
   </div>
  {/if}

  <p class="nota">Esta página muestra únicamente los datos necesarios para validar la autenticidad del documento. No contiene información clínica ni datos personales sensibles.</p>
 </div>
</main>

<style>
 .wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 2rem 1rem; background: oklch(0.96 0.01 220); }
 .card { background: #fff; border-radius: 16px; padding: 2rem; max-width: 520px; width: 100%; box-shadow: 0 10px 40px rgba(0,0,0,.1); }
 .head { display: flex; align-items: center; gap: 1rem; border-bottom: 2px solid oklch(0.9 0.02 220); padding-bottom: 1rem; margin-bottom: 1.2rem; }
 .head img { width: 56px; height: 56px; border-radius: 10px; }
 .head h1 { font-size: 1.15rem; margin: 0; color: oklch(0.3 0.05 222); }
 .buscar { display: flex; gap: .5rem; margin-bottom: 1rem; }
 .buscar input { flex: 1; padding: .6rem .8rem; border: 1px solid oklch(0.85 0.03 220); border-radius: 8px; font: inherit; }
 .buscar button { padding: .6rem 1.2rem; background: oklch(0.42 0.068 218); color: #f2eee2; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; }
 .resultado { border: 2px solid; border-radius: 12px; padding: 1rem; }
 .resultado.valido { border-color: #15803d; }
 .resultado.invalido { border-color: #b91c1c; }
 .sello { font-weight: 800; letter-spacing: .05em; margin-bottom: .8rem; }
 .valido .sello { color: #15803d; } .invalido .sello { color: #b91c1c; }
 .bad { color: #b91c1c; }
 table { width: 100%; border-collapse: collapse; font-size: .88rem; }
 td { padding: .4rem .2rem; border-bottom: 1px solid oklch(0.95 0.01 220); }
 td:first-child { color: #777; width: 40%; }
 .mono { font-family: monospace; }
 .error { color: #b91c1c; }
 .nota { font-size: .75rem; color: #999; margin-top: 1rem; font-style: italic; }
 .muted { color: #777; }
</style>
