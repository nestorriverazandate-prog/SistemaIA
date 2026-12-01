<script>
  // Landing institucional pública — Agencia Gerontológica Integral
  // Se muestra en / cuando no hay sesión iniciada.
  let { onAcceso } = $props();

  // Contacto WhatsApp: número del directivo configurado en el sistema
  const WA_NUM = '526563955499';
  const waLink = (texto) => `https://wa.me/${WA_NUM}?text=${encodeURIComponent(texto)}`;

  const PROGRAMAS = [
    {
      nombre: 'Programa Esencial',
      perfil: 'Para adultos mayores con buen nivel de autonomía que buscan acompañamiento y estimulación.',
      objetivo: 'Mantener la autonomía, la rutina y el bienestar general con visitas y actividades programadas.',
      servicios: ['Valoración gerontológica inicial', 'Acompañamiento en actividades cotidianas', 'Estimulación cognitiva y social', 'Seguimiento periódico y reporte a la familia']
    },
    {
      nombre: 'Programa Integral',
      perfil: 'Para adultos mayores con dependencia leve o moderada que requieren apoyo diario.',
      objetivo: 'Brindar atención continua y coordinada que cubra las principales dimensiones del envejecimiento.',
      servicios: ['Todo lo del Programa Esencial', 'Cuidado personal y apoyo en higiene', 'Supervisión de medicación y alimentación', 'Coordinación con enfermería, fisioterapia y psicología', 'Comunicación constante con la familia']
    },
    {
      nombre: 'Programa Especializado',
      perfil: 'Para adultos mayores con necesidades específicas: dependencia avanzada, movilidad reducida o condiciones de salud complejas.',
      objetivo: 'Atención integral e interdisciplinaria con plan individualizado y supervisión constante.',
      servicios: ['Todo lo del Programa Integral', 'Jornadas diurnas y nocturnas de cuidadores', 'Plan de atención individualizado', 'Coordinación médica y de especialistas', 'Atención de urgencias y botón de pánico 24/7', 'Seguimiento y evaluación continua del plan']
    }
  ];

  const PILARES = [
    { icono: 'eval', titulo: 'Atención gerontológica', texto: 'Valoración, seguimiento y planes de atención individualizados para cada persona.' },
    { icono: 'cuidado', titulo: 'Cuidado y acompañamiento', texto: 'Cuidadores geriátricos por jornadas diurnas y nocturnas, en el hogar.' },
    { icono: 'prevencion', titulo: 'Prevención y funcionalidad', texto: 'Trabajo sobre movilidad, autonomía y prevención de riesgos en el hogar.' },
    { icono: 'equipo', titulo: 'Atención interdisciplinaria', texto: 'Coordinación de profesionales para atender las distintas dimensiones del envejecimiento.' },
    { icono: 'familia', titulo: 'Orientación familiar', texto: 'Acompañamiento, educación y apoyo a quienes cuidan a sus adultos mayores.' }
  ];

  const AREAS = [
    { icono: 'geronto', nombre: 'Gerontología', texto: 'Valoración integral y planes de atención centrados en la persona.' },
    { icono: 'enfer', nombre: 'Enfermería', texto: 'Cuidados de salud, control y seguimiento de condiciones crónicas.' },
    { icono: 'fisio', nombre: 'Fisioterapia', texto: 'Rehabilitación, movilidad y prevención de caídas.' },
    { icono: 'psico', nombre: 'Psicología', texto: 'Bienestar emocional, cognición y acompañamiento afectivo.' },
    { icono: 'nutri', nombre: 'Nutrición', texto: 'Alimentación adecuada a la edad y a cada condición de salud.' },
    { icono: 'medico', nombre: 'Medicina geriátrica', texto: 'Atención médica especializada en el adulto mayor.' },
    { icono: 'mas', nombre: 'Especialistas', texto: 'Profesionales adicionales según las necesidades de cada caso.' }
  ];

  const PASOS = [
    'Solicitud de información',
    'Valoración gerontológica',
    'Identificación de necesidades',
    'Propuesta de atención',
    'Asignación de profesionales',
    'Seguimiento y comunicación familiar'
  ];

  let form = $state({ nombre: '', telefono: '', interes: 'Programa Integral', mensaje: '' });
  let menuAbierto = $state(false);
  function enviarContacto(e) {
    e.preventDefault();
    const texto = `Hola, soy ${form.nombre || 'una persona interesada'}${form.telefono ? ` (${form.telefono})` : ''}. Me interesa: ${form.interes}.${form.mensaje ? ' ' + form.mensaje : ''}`;
    window.open(waLink(texto), '_blank', 'noopener');
  }

  function scrollA(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }
</script>

<svelte:head>
  <title>Agencia Gerontológica Integral — Atención a personas adultas mayores en Ciudad Juárez</title>
  <meta name="description" content="Atención gerontológica integral, cuidadores geriátricos por jornadas diurnas y nocturnas, programas de acompañamiento y academia para el cuidado del adulto mayor en Ciudad Juárez." />
</svelte:head>

<div class="landing">
  <!-- ===== Encabezado ===== -->
  <header class="nav">
    <a class="nav-brand" href="#inicio">
      <img src="/logo.png" alt="Agencia Gerontológica Integral" />
      <span class="nav-nombre">Agencia<br /><b>Gerontológica Integral</b></span>
    </a>
    <nav class="nav-links" class:open={menuAbierto}>
      <a href="#servicios" onclick={(e) => { e.preventDefault(); scrollA('servicios'); menuAbierto = false; }}>Servicios</a>
      <a href="#programas" onclick={(e) => { e.preventDefault(); scrollA('programas'); menuAbierto = false; }}>Programas</a>
      <a href="#cuidadores" onclick={(e) => { e.preventDefault(); scrollA('cuidadores'); menuAbierto = false; }}>Cuidadores</a>
      <a href="#academia" onclick={(e) => { e.preventDefault(); scrollA('academia'); menuAbierto = false; }}>Academia</a>
      <a href="#contacto" onclick={(e) => { e.preventDefault(); scrollA('contacto'); menuAbierto = false; }}>Contacto</a>
    </nav>
    <div class="nav-acc">
      <a class="wa-btn" href={waLink('Hola, me gustaría información sobre sus servicios de atención al adulto mayor.')} target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.6.4 0 .1 0 .7-.3 1.3z"/></svg>
        WhatsApp
      </a>
      <button class="btn-acceso" onclick={onAcceso}>Acceso</button>
    </div>
    <button class="nav-burger" aria-label="Abrir menú" onclick={() => (menuAbierto = !menuAbierto)}>☰</button>
  </header>

  <!-- ===== Hero ===== -->
  <section class="hero" id="inicio">
    <div class="hero-fondo" aria-hidden="true"></div>
    <div class="hero-inner">
      <div class="hero-txt">
        <span class="hero-kicker">Atención gerontológica integral · Ciudad Juárez</span>
        <h1>Envejecer con dignidad,<br />vivir con bienestar.</h1>
        <p class="hero-sub">Atención gerontológica integral, acompañamiento profesional y soluciones especializadas para mejorar la calidad de vida de las personas adultas mayores y brindar tranquilidad a sus familias.</p>
        <div class="hero-btns">
          <a class="btn-hero prim" href="#programas" onclick={(e) => { e.preventDefault(); scrollA('programas'); }}>Conoce nuestros programas</a>
          <a class="btn-hero sec" href={waLink('Hola, quiero solicitar una valoración gerontológica para un adulto mayor.')} target="_blank" rel="noopener">Solicita una valoración</a>
        </div>
        <ul class="hero-puntos">
          <li>✓ Valoración profesional</li>
          <li>✓ Cuidadores por jornadas</li>
          <li>✓ Atención en el hogar</li>
          <li>✓ Comunicación con la familia</li>
        </ul>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="hv-card hv-1"><span class="hv-ico">🩺</span><div><b>Valoración</b><span>Plan individualizado</span></div></div>
        <div class="hv-card hv-2"><span class="hv-ico">🤝</span><div><b>Acompañamiento</b><span>Cuidadores 12 h</span></div></div>
        <div class="hv-card hv-3"><span class="hv-ico">📋</span><div><b>Seguimiento</b><span>Reportes a familia</span></div></div>
        <div class="hv-anillo"></div>
        <img class="hv-logo" src="/logo.png" alt="" />
      </div>
    </div>
  </section>

  <!-- ===== Propuesta ===== -->
  <section class="sec" id="servicios">
    <div class="sec-head">
      <span class="kicker">Nuestra propuesta de atención</span>
      <h2>Cuidado integral en cada etapa del envejecimiento</h2>
      <p>Trabajamos desde la valoración hasta el acompañamiento diario, coordinando a los profesionales que cada persona necesita.</p>
    </div>
    <div class="grid-pilares">
      {#each PILARES as p}
        <article class="pilar">
          <span class="pilar-ico" data-ico={p.icono}></span>
          <h3>{p.titulo}</h3>
          <p>{p.texto}</p>
        </article>
      {/each}
    </div>
  </section>

  <!-- ===== Programas ===== -->
  <section class="sec alt" id="programas">
    <div class="sec-head">
      <span class="kicker">Nuestros programas</span>
      <h2>Programas de atención a la medida de cada familia</h2>
      <p>Cada plan se construye a partir de la valoración gerontológica. Para conocer precios y condiciones, solicite una cotización personalizada.</p>
    </div>
    <div class="grid-prog">
      {#each PROGRAMAS as p, i}
        <article class="prog">
          <span class="prog-num">0{i + 1}</span>
          <h3>{p.nombre}</h3>
          <p class="prog-perfil"><b>Dirigido a:</b> {p.perfil}</p>
          <p class="prog-obj"><b>Objetivo:</b> {p.objetivo}</p>
          <ul class="prog-serv">
            {#each p.servicios as s}<li>{s}</li>{/each}
          </ul>
          <a class="prog-btn" href={waLink(`Hola, me interesa conocer más sobre el ${p.nombre}.`)} target="_blank" rel="noopener">Conocer más →</a>
        </article>
      {/each}
    </div>
    <p class="nota-cot">💬 Las familias pueden solicitar una <b>cotización personalizada</b> directamente por WhatsApp.</p>
  </section>

  <!-- ===== Cuidadores ===== -->
  <section class="sec" id="cuidadores">
    <div class="sec-head">
      <span class="kicker">Cuidadores geriátricos</span>
      <h2>Compañía profesional, en el hogar y a cualquier hora</h2>
      <p>Nuestros cuidadores brindan acompañamiento, apoyo en las actividades cotidianas y supervisión según las necesidades de cada persona.</p>
    </div>
    <div class="grid-cuid">
      <article class="cuid">
        <div class="cuid-horario diurna"><span>☀</span><div><b>Atención diurna</b><small>7:00 a. m. — 7:00 p. m.</small></div><em>12 h</em></div>
        <p>Acompañamiento durante el día: actividades, alimentación, higiene, estimulación y compañía.</p>
      </article>
      <article class="cuid">
        <div class="cuid-horario nocturna"><span>☾</span><div><b>Atención nocturna</b><small>7:00 p. m. — 7:00 a. m.</small></div><em>12 h</em></div>
        <p>Supervisión y compañía durante la noche: seguridad, movilidad y tranquilidad para la familia.</p>
      </article>
    </div>
    <div class="cuid-cta">
      <a class="btn-hero prim" href={waLink('Hola, quiero solicitar un cuidador geriátrico por jornada diurna o nocturna.')} target="_blank" rel="noopener">Solicitar cuidador</a>
      <span class="cuid-nota">Jornadas de 12 horas · asignación según necesidades y zona</span>
    </div>
  </section>

  <!-- ===== Equipo ===== -->
  <section class="sec alt" id="equipo">
    <div class="sec-head">
      <span class="kicker">Nuestro equipo interdisciplinario</span>
      <h2>Profesionales que trabajan juntos por la persona mayor</h2>
      <p>Cada atención se apoya en un grupo de especialistas coordinados desde la agencia.</p>
    </div>
    <div class="grid-equipo">
      {#each AREAS as a}
        <article class="area">
          <span class="area-ico" data-ico={a.icono}></span>
          <b>{a.nombre}</b>
          <p>{a.texto}</p>
        </article>
      {/each}
    </div>
  </section>

  <!-- ===== Inteligencia gerontológica ===== -->
  <section class="sec intel" id="inteligencia">
    <div class="intel-inner">
      <div class="intel-txt">
        <span class="kicker claro">Inteligencia gerontológica</span>
        <h2>Comprender el envejecimiento para transformar la atención.</h2>
        <p>En Ciudad Juárez, el envejecimiento de la población demanda modelos de atención más precisos, preventivos y centrados en la persona. Por eso integramos el conocimiento del territorio con la práctica asistencial.</p>
        <div class="intel-lineas">
          <div><b>Observatorio Gerontológico</b><span>Estudio y seguimiento de las necesidades de la población adulta mayor en la ciudad.</span></div>
          <div><b>Prevención y detección de necesidades</b><span>Identificación temprana de riesgos y vacíos de atención para actuar antes de que se agraven.</span></div>
          <div><b>Innovación en modelos de atención</b><span>Mejora continua de los servicios, procesos y herramientas de cuidado gerontológico.</span></div>
        </div>
      </div>
      <div class="intel-visual" aria-hidden="true">
        <div class="iv-bloque"><b>Observatorio</b><span>Ciudad Juárez</span></div>
        <div class="iv-bloque"><b>Prevención</b><span>Detección oportuna</span></div>
        <div class="iv-bloque"><b>Innovación</b><span>Modelos de atención</span></div>
      </div>
    </div>
  </section>

  <!-- ===== Academia ===== -->
  <section class="sec" id="academia">
    <div class="sec-head">
      <span class="kicker">Academia Gerontológica</span>
      <h2>Formación para quienes cuidan</h2>
      <p>Capacitación y recursos para cuidadores, familiares, profesionales de la salud y cualquier persona interesada en el envejecimiento.</p>
    </div>
    <div class="grid-acad">
      <article class="acad-aud"><span>🧑‍⚕️</span><div><b>Cuidadores</b><p>Formación técnica y actualización continua en atención geriátrica.</p></div></article>
      <article class="acad-aud"><span>👨‍👩‍👧</span><div><b>Familias</b><p>Orientación y herramientas para el cuidado en casa.</p></div></article>
      <article class="acad-aud"><span>🎓</span><div><b>Profesionales de salud</b><p>Cursos y talleres especializados en gerontología.</p></div></article>
      <article class="acad-aud"><span>🌱</span><div><b>Personas interesadas</b><p>Recursos educativos sobre el envejecimiento y el bienestar.</p></div></article>
    </div>
    <div class="acad-cta">
      <a class="btn-hero sec" href="/academia">Conoce nuestra Academia</a>
      <span class="cuid-nota">Cursos, talleres y programas de formación</span>
    </div>
  </section>

  <!-- ===== Confianza ===== -->
  <section class="sec alt" id="confianza">
    <div class="sec-head">
      <span class="kicker">Confianza y transparencia</span>
      <h2>Así trabajamos con cada familia</h2>
      <p>Un proceso claro, humano y verificable, del primer contacto al seguimiento continuo.</p>
    </div>
    <ol class="pasos">
      {#each PASOS as p, i}
        <li><span class="paso-num">{i + 1}</span><b>{p}</b></li>
      {/each}
    </ol>
    <div class="valores">
      <span>🕊 Autonomía de la persona mayor</span>
      <span>🎖 Trato digno y humanizado</span>
      <span>🔒 Privacidad y confidencialidad</span>
      <span>📞 Comunicación abierta con la familia</span>
    </div>
  </section>

  <!-- ===== Testimonios ===== -->
  <section class="sec" id="testimonios">
    <div class="sec-head">
      <span class="kicker">Testimonios</span>
      <h2>Lo que dicen las familias</h2>
    </div>
    <div class="grid-test">
      {#each [1, 2, 3] as i}
        <article class="test">
          <span class="test-ico">“</span>
          <p class="test-txt">Testimonio de familia — próximamente.</p>
          <span class="test-fuente">Familia usuaria del programa</span>
        </article>
      {/each}
    </div>
    <p class="nota-cot">Publicamos únicamente testimonios reales y autorizados por quienes los comparten.</p>
  </section>

  <!-- ===== Contacto ===== -->
  <section class="sec contacto" id="contacto">
    <div class="contacto-inner">
      <div class="contacto-txt">
        <span class="kicker claro">Contacto</span>
        <h2>Cada persona envejece de manera diferente.<br />Su atención también debe serlo.</h2>
        <p>Escríbanos por WhatsApp o déjenos sus datos y le contactaremos para agendar una valoración sin costo.</p>
        <ul class="contacto-info">
          <li>📍 Ciudad Juárez, Chihuahua — atención a domicilio en la ciudad</li>
          <li>🕐 Atención de lunes a sábado</li>
          <li>🚨 Emergencias: botón de pánico 24/7 desde la plataforma</li>
        </ul>
        <a class="btn-hero wa-grande" href={waLink('Hola, quiero solicitar una valoración gerontológica.')} target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
      </div>
      <form class="contacto-form" onsubmit={enviarContacto}>
        <h3>Solicite su valoración</h3>
        <label>Nombre<input bind:value={form.nombre} required placeholder="Su nombre" /></label>
        <label>Teléfono<input bind:value={form.telefono} type="tel" placeholder="10 dígitos" /></label>
        <label>Me interesa
          <select bind:value={form.interes}>
            {#each PROGRAMAS.map((p) => p.nombre) as n}<option>{n}</option>{/each}
            <option>Cuidador por jornada</option>
            <option>Academia / capacitación</option>
            <option>Otro</option>
          </select>
        </label>
        <label>Mensaje<textarea bind:value={form.mensaje} rows="3" placeholder="Cuéntenos brevemente la situación…"></textarea></label>
        <button class="btn-hero prim" type="submit">Enviar por WhatsApp</button>
        <p class="form-nota">Se abrirá WhatsApp con su mensaje listo para enviar.</p>
      </form>
    </div>
  </section>

  <footer class="pie">
    <div class="pie-brand">
      <img src="/logo.png" alt="" />
      <div><b>Agencia Gerontológica Integral</b><span>Atención gerontológica en Ciudad Juárez</span></div>
    </div>
    <p class="pie-copy">© {new Date().getFullYear()} Agencia Gerontológica Integral. Todos los derechos reservados.</p>
  </footer>
</div>

<style>
  .landing { background: #f7f5f0; color: #24303d; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
  .landing a { color: inherit; }

  /* ===== Nav ===== */
  .nav {
    position: sticky; top: 0; z-index: 60; display: flex; align-items: center; gap: 20px;
    padding: 10px 28px; background: rgba(255,255,255,.95); backdrop-filter: blur(8px);
    border-bottom: 1px solid #e9e4d8;
  }
  .nav-brand { display: flex; align-items: center; gap: 10px; text-decoration: none; }
  .nav-brand img { width: 42px; height: 42px; border-radius: 11px; object-fit: cover; }
  .nav-nombre { font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #8a7a4e; line-height: 1.25; }
  .nav-nombre b { font-size: 12.5px; color: #0d3a5c; letter-spacing: 0; text-transform: none; }
  .nav-links { display: flex; gap: 4px; margin-left: auto; }
  .nav-links a {
    padding: 8px 13px; border-radius: 9px; font-size: 13.5px; font-weight: 600; color: #4a5a68;
    text-decoration: none; transition: background .15s, color .15s;
  }
  .nav-links a:hover { background: #eef4f8; color: #0d3a5c; }
  .nav-acc { display: flex; align-items: center; gap: 10px; }
  .wa-btn {
    display: inline-flex; align-items: center; gap: 7px; padding: 9px 15px; border-radius: 10px;
    background: #1faa55; color: #fff; font-size: 13px; font-weight: 700; text-decoration: none;
    transition: background .15s, transform .15s;
  }
  .wa-btn:hover { background: #178a45; transform: translateY(-1px); }
  .btn-acceso {
    padding: 9px 18px; border: 1px solid #0d3a5c; border-radius: 10px; background: #fff;
    color: #0d3a5c; font-size: 13px; font-weight: 700; cursor: pointer; transition: background .15s;
  }
  .btn-acceso:hover { background: #0d3a5c; color: #fff; }
  .nav-burger { display: none; background: none; border: none; font-size: 22px; cursor: pointer; color: #0d3a5c; }

  /* ===== Hero ===== */
  .hero { position: relative; overflow: hidden; background: linear-gradient(120deg, #0d3a5c 0%, #124e78 55%, #1d5c46 130%); color: #fff; }
  .hero-fondo {
    position: absolute; inset: 0; opacity: .14; pointer-events: none;
    background:
      radial-gradient(circle at 85% 20%, rgba(212,175,55,.5), transparent 40%),
      radial-gradient(circle at 10% 90%, rgba(122,139,111,.55), transparent 45%);
  }
  .hero-inner {
    position: relative; max-width: 1180px; margin: 0 auto; padding: 76px 28px 88px;
    display: grid; grid-template-columns: 1.15fr .85fr; gap: 48px; align-items: center;
  }
  .hero-kicker { display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #d4af37; margin-bottom: 18px; }
  .hero h1 { margin: 0 0 20px; font-size: clamp(30px, 4.4vw, 46px); line-height: 1.14; font-weight: 800; letter-spacing: -.01em; }
  .hero-sub { margin: 0 0 28px; font-size: 16.5px; line-height: 1.65; color: rgba(255,255,255,.82); max-width: 560px; }
  .hero-btns { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 26px; }
  .btn-hero { display: inline-block; padding: 13px 24px; border-radius: 12px; font-size: 14.5px; font-weight: 700; text-decoration: none; transition: transform .15s, box-shadow .15s, background .15s; }
  .btn-hero.prim { background: #d4af37; color: #3a2c05; }
  .btn-hero.prim:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(212,175,55,.35); }
  .btn-hero.sec { background: rgba(255,255,255,.12); color: #fff; border: 1px solid rgba(255,255,255,.35); }
  .btn-hero.sec:hover { background: rgba(255,255,255,.22); transform: translateY(-2px); }
  .btn-hero.wa-grande { background: #1faa55; color: #fff; margin-top: 8px; }
  .btn-hero.wa-grande:hover { background: #178a45; transform: translateY(-2px); }
  .hero-puntos { display: flex; gap: 18px; flex-wrap: wrap; list-style: none; margin: 0; padding: 0; font-size: 13px; color: rgba(255,255,255,.85); }

  .hero-visual { position: relative; min-height: 340px; }
  .hv-logo { position: absolute; right: 6%; bottom: 4%; width: 120px; height: 120px; border-radius: 24px; object-fit: cover; opacity: .9; box-shadow: 0 16px 40px rgba(0,0,0,.3); }
  .hv-anillo { position: absolute; width: 300px; height: 300px; border-radius: 50%; border: 1px solid rgba(212,175,55,.4); top: 50%; left: 50%; transform: translate(-50%,-50%); }
  .hv-card {
    position: absolute; display: flex; align-items: center; gap: 12px; padding: 14px 18px;
    background: rgba(255,255,255,.97); color: #24303d; border-radius: 16px;
    box-shadow: 0 14px 34px rgba(0,0,0,.22); animation: flotar 6s ease-in-out infinite;
  }
  .hv-card .hv-ico { font-size: 24px; }
  .hv-card b { display: block; font-size: 13.5px; color: #0d3a5c; }
  .hv-card span { font-size: 11.5px; color: #8a94a0; }
  .hv-1 { top: 8%; left: 4%; animation-delay: 0s; }
  .hv-2 { top: 42%; right: 0; animation-delay: 1.4s; }
  .hv-3 { bottom: 12%; left: 12%; animation-delay: 2.6s; }
  @keyframes flotar { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }

  /* ===== Secciones ===== */
  .sec { padding: 76px 28px; }
  .sec.alt { background: #fff; }
  .sec-head { max-width: 720px; margin: 0 auto 44px; text-align: center; }
  .kicker { display: inline-block; font-size: 11.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #8a6d1f; margin-bottom: 10px; }
  .kicker.claro { color: #d4af37; }
  .sec-head h2 { margin: 0 0 12px; font-size: clamp(23px, 3vw, 32px); line-height: 1.22; color: #0d3a5c; font-weight: 800; letter-spacing: -.01em; }
  .sec-head p { margin: 0; font-size: 15.5px; line-height: 1.65; color: #5a6a78; }

  .grid-pilares { max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 18px; }
  .pilar { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 24px 22px; transition: transform .18s, box-shadow .18s; }
  .pilar:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(13,58,92,.1); }
  .pilar-ico { display: block; width: 46px; height: 46px; border-radius: 13px; background: #eef4f8; margin-bottom: 14px; position: relative; }
  .pilar-ico::after { content: ''; position: absolute; inset: 11px; background: #0d5c8a; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: contain; mask-size: contain; }
  .pilar-ico[data-ico='eval']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 11l3 3L22 4'/%3E%3Cpath d='M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 11l3 3L22 4'/%3E%3Cpath d='M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'/%3E%3C/svg%3E"); }
  .pilar-ico[data-ico='cuidado']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'/%3E%3C/svg%3E"); }
  .pilar-ico[data-ico='prevencion']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/%3E%3C/svg%3E"); }
  .pilar-ico[data-ico='equipo']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2'/%3E%3Ccircle cx='9' cy='7' r='4'/%3E%3Cpath d='M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2'/%3E%3Ccircle cx='9' cy='7' r='4'/%3E%3Cpath d='M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'/%3E%3C/svg%3E"); }
  .pilar-ico[data-ico='familia']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/%3E%3Cpath d='M9 22V12h6v10'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/%3E%3Cpath d='M9 22V12h6v10'/%3E%3C/svg%3E"); }
  .pilar h3 { margin: 0 0 8px; font-size: 16px; color: #0d3a5c; }
  .pilar p { margin: 0; font-size: 13.5px; line-height: 1.55; color: #5a6a78; }

  /* ===== Programas ===== */
  .grid-prog { max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
  .prog { position: relative; background: #fff; border: 1px solid #e9e4d8; border-radius: 18px; padding: 28px 26px; display: flex; flex-direction: column; transition: transform .18s, box-shadow .18s; }
  .prog:hover { transform: translateY(-4px); box-shadow: 0 14px 32px rgba(13,58,92,.1); }
  .prog-num { position: absolute; top: 20px; right: 24px; font-size: 30px; font-weight: 800; color: #eef4f8; }
  .prog h3 { margin: 0 0 12px; font-size: 19px; color: #0d3a5c; }
  .prog-perfil, .prog-obj { margin: 0 0 10px; font-size: 13px; line-height: 1.55; color: #5a6a78; }
  .prog-perfil b, .prog-obj b { color: #24303d; }
  .prog-serv { margin: 6px 0 18px; padding: 0; list-style: none; flex: 1; }
  .prog-serv li { position: relative; padding: 5px 0 5px 22px; font-size: 13px; color: #4a5a68; }
  .prog-serv li::before { content: '✓'; position: absolute; left: 0; color: #5c8a4e; font-weight: 800; }
  .prog-btn { align-self: flex-start; padding: 10px 18px; border-radius: 10px; background: #0d3a5c; color: #fff; font-size: 13px; font-weight: 700; text-decoration: none; transition: background .15s; }
  .prog-btn:hover { background: #124e78; }
  .nota-cot { text-align: center; margin: 26px auto 0; max-width: 640px; font-size: 13.5px; color: #6b7a89; }

  /* ===== Cuidadores ===== */
  .grid-cuid { max-width: 900px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
  .cuid { background: #fff; border: 1px solid #e9e4d8; border-radius: 18px; padding: 24px; }
  .cuid-horario { display: flex; align-items: center; gap: 14px; padding-bottom: 16px; margin-bottom: 14px; border-bottom: 1px solid #f0ece0; }
  .cuid-horario > span { font-size: 30px; width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; }
  .cuid-horario.diurna > span { background: #fdf3e0; }
  .cuid-horario.nocturna > span { background: #eef4f8; }
  .cuid-horario b { display: block; font-size: 16px; color: #0d3a5c; }
  .cuid-horario small { font-size: 12.5px; color: #8a94a0; }
  .cuid-horario em { margin-left: auto; font-style: normal; font-size: 12px; font-weight: 800; color: #8a6d1f; background: #fdf8ec; border: 1px solid #e4d5a8; padding: 4px 10px; border-radius: 20px; }
  .cuid p { margin: 0; font-size: 13.5px; line-height: 1.6; color: #5a6a78; }
  .cuid-cta { display: flex; align-items: center; gap: 18px; justify-content: center; margin-top: 30px; flex-wrap: wrap; }
  .cuid-nota { font-size: 13px; color: #8a94a0; }

  /* ===== Equipo ===== */
  .grid-equipo { max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
  .area { background: #fff; border: 1px solid #e9e4d8; border-radius: 16px; padding: 22px 20px; text-align: center; transition: transform .18s, box-shadow .18s; }
  .area:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(13,58,92,.09); }
  .area-ico { display: block; width: 52px; height: 52px; margin: 0 auto 12px; border-radius: 50%; background: linear-gradient(135deg, #0d3a5c, #1d5c46); position: relative; }
  .area-ico::after { content: ''; position: absolute; inset: 14px; background: #d4af37; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: contain; mask-size: contain; }
  .area-ico[data-ico='geronto']::after, .area-ico[data-ico='medico']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E"); }
  .area-ico[data-ico='enfer']::after, .area-ico[data-ico='psico']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'/%3E%3C/svg%3E"); }
  .area-ico[data-ico='fisio']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M12 3v18M3 12h18'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M12 3v18M3 12h18'/%3E%3C/svg%3E"); }
  .area-ico[data-ico='nutri']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z'/%3E%3Cpath d='M6 1v3M10 1v3M14 1v3'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z'/%3E%3Cpath d='M6 1v3M10 1v3M14 1v3'/%3E%3C/svg%3E"); }
  .area-ico[data-ico='mas']::after { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E"); }
  .area b { display: block; font-size: 14.5px; color: #0d3a5c; margin-bottom: 6px; }
  .area p { margin: 0; font-size: 12.5px; line-height: 1.5; color: #6b7a89; }

  /* ===== Inteligencia ===== */
  .intel { background: linear-gradient(130deg, #0d3a5c, #124e78 60%, #1d5c46); color: #fff; padding: 84px 28px; }
  .intel-inner { max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: 1.2fr .8fr; gap: 48px; align-items: center; }
  .intel-txt h2 { margin: 0 0 16px; font-size: clamp(23px, 3vw, 31px); line-height: 1.25; font-weight: 800; }
  .intel-txt > p { margin: 0 0 26px; font-size: 15px; line-height: 1.7; color: rgba(255,255,255,.78); }
  .intel-lineas { display: flex; flex-direction: column; gap: 14px; }
  .intel-lineas div { display: flex; gap: 14px; align-items: flex-start; padding: 14px 16px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14); border-radius: 12px; }
  .intel-lineas b { display: block; font-size: 14px; color: #d4af37; margin-bottom: 3px; }
  .intel-lineas span { font-size: 13px; color: rgba(255,255,255,.75); line-height: 1.5; }
  .intel-visual { display: flex; flex-direction: column; gap: 14px; }
  .iv-bloque { padding: 22px 24px; border-radius: 16px; background: rgba(255,255,255,.07); border: 1px solid rgba(212,175,55,.35); backdrop-filter: blur(4px); }
  .iv-bloque b { display: block; font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: #d4af37; margin-bottom: 4px; }
  .iv-bloque span { font-size: 14px; color: rgba(255,255,255,.85); }

  /* ===== Academia ===== */
  .grid-acad { max-width: 1000px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 8px; }
  .acad-aud { display: flex; gap: 14px; align-items: flex-start; background: #fff; border: 1px solid #e9e4d8; border-radius: 14px; padding: 20px; }
  .acad-aud > span { font-size: 26px; }
  .acad-aud b { display: block; font-size: 14.5px; color: #0d3a5c; margin-bottom: 4px; }
  .acad-aud p { margin: 0; font-size: 12.5px; line-height: 1.5; color: #6b7a89; }
  .acad-cta { display: flex; align-items: center; gap: 18px; justify-content: center; margin-top: 26px; flex-wrap: wrap; }

  /* ===== Confianza ===== */
  .pasos { max-width: 1000px; margin: 0 auto 30px; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; counter-reset: paso; }
  .pasos li { background: #fff; border: 1px solid #e9e4d8; border-radius: 14px; padding: 20px 16px; text-align: center; position: relative; }
  .paso-num { display: inline-flex; width: 34px; height: 34px; border-radius: 50%; background: #0d3a5c; color: #d4af37; font-weight: 800; align-items: center; justify-content: center; margin-bottom: 10px; }
  .pasos b { display: block; font-size: 13px; color: #24303d; line-height: 1.4; }
  .valores { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .valores span { font-size: 13px; font-weight: 600; color: #3d5a3a; background: #eef5ec; border: 1px solid #d5e4cf; padding: 9px 16px; border-radius: 30px; }

  /* ===== Testimonios ===== */
  .grid-test { max-width: 1000px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
  .test { background: #fff; border: 1px dashed #d8d2c2; border-radius: 16px; padding: 26px 24px; position: relative; min-height: 150px; display: flex; flex-direction: column; justify-content: center; }
  .test-ico { position: absolute; top: 14px; left: 20px; font-size: 44px; color: #d4af37; font-family: Georgia, serif; line-height: 1; }
  .test-txt { margin: 18px 0 10px; font-size: 14px; font-style: italic; color: #8a94a0; line-height: 1.6; }
  .test-fuente { font-size: 11.5px; font-weight: 700; color: #b8932f; text-transform: uppercase; letter-spacing: .06em; }

  /* ===== Contacto ===== */
  .contacto { background: linear-gradient(120deg, #f7f5f0, #eef4f8); }
  .contacto-inner { max-width: 1100px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: start; }
  .contacto-txt h2 { margin: 0 0 16px; font-size: clamp(23px, 3vw, 31px); line-height: 1.25; color: #0d3a5c; font-weight: 800; }
  .contacto-txt > p { font-size: 15px; line-height: 1.65; color: #5a6a78; margin: 0 0 20px; }
  .contacto-info { list-style: none; margin: 0 0 26px; padding: 0; display: flex; flex-direction: column; gap: 10px; font-size: 14px; color: #4a5a68; }
  .contacto-form { background: #fff; border: 1px solid #e9e4d8; border-radius: 18px; padding: 28px; box-shadow: 0 10px 30px rgba(13,58,92,.07); }
  .contacto-form h3 { margin: 0 0 18px; font-size: 17px; color: #0d3a5c; }
  .contacto-form label { display: flex; flex-direction: column; gap: 5px; font-size: 11.5px; font-weight: 700; color: #4a5a68; text-transform: uppercase; margin-bottom: 13px; }
  .contacto-form input, .contacto-form select, .contacto-form textarea { padding: 10px 12px; border: 1px solid #ddd6c4; border-radius: 10px; font-size: 14px; font-family: inherit; text-transform: none; }
  .contacto-form input:focus, .contacto-form select:focus, .contacto-form textarea:focus { outline: 2px solid #0d5c8a; outline-offset: -1px; border-color: #0d5c8a; }
  .form-nota { margin: 10px 0 0; font-size: 11.5px; color: #8a94a0; text-align: center; }

  /* ===== Pie ===== */
  .pie { background: #0d3a5c; color: rgba(255,255,255,.75); padding: 30px 28px; display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
  .pie-brand { display: flex; align-items: center; gap: 12px; }
  .pie-brand img { width: 44px; height: 44px; border-radius: 11px; object-fit: cover; }
  .pie-brand b { display: block; font-size: 14px; color: #fff; }
  .pie-brand span { font-size: 12px; }
  .pie-copy { margin: 0; font-size: 12px; }

  /* ===== Responsive ===== */
  @media (max-width: 980px) {
    .hero-inner { grid-template-columns: 1fr; padding: 56px 22px 64px; }
    .hero-visual { min-height: 300px; }
    .intel-inner, .contacto-inner { grid-template-columns: 1fr; }
    .nav-links { display: none; }
    .nav-links.open { display: flex; position: absolute; top: 100%; left: 0; right: 0; flex-direction: column; background: #fff; border-bottom: 1px solid #e9e4d8; padding: 10px; }
    .nav-burger { display: block; margin-left: auto; }
    .nav-acc { margin-left: auto; }
    .sec { padding: 56px 20px; }
    .nav { padding: 10px 16px; }
  }
  @media (max-width: 560px) {
    .wa-btn { font-size: 0; gap: 0; padding: 10px 12px; }
    .wa-btn svg { width: 18px; height: 18px; }
    .nav-nombre { display: none; }
    .grid-pilares { grid-template-columns: 1fr; }
  }
  @media (prefers-reduced-motion: reduce) {
    .hv-card { animation: none; }
    .pilar, .prog, .area { transition: none; }
  }
</style>
