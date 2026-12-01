import { sesion } from './sesion.svelte.js';

// Resuelve a qué página debe llevar una notificación según su tipo y el rol
// del destinatario. Devuelve null si no tiene destino (solo marcar leída).
// Si el API algún día manda datos.url / datos.ruta, tiene prioridad.
export function rutaNotificacion(n, rolOverride) {
  if (!n) return null;
  const explicita = n.url || n.datos?.url || n.datos?.ruta;
  if (typeof explicita === 'string' && explicita.startsWith('/')) return explicita;

  const tipo = n.tipo || '';
  const rol = rolOverride || sesion.user?.perfil?.rol || '';
  const esAdmin = rol === 'admin';
  const esFamiliar = rol === 'familiar';

  const RUTAS = {
    // ---- Cuidadores geriátricos ----
    solicitud_cuidador: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cotizacion_cuidador: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cuidador_autorizado: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cuidador_rechazado: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cuidador_asignado: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cuidador_llego: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    jornada_asignada: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    jornada_cancelada: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    jornada_finalizada: { admin: '/cuidadores-gestion', otro: '/cuidadores' },
    cuidado: { admin: '/cuidadores-gestion', otro: '/cuidadores' },

    // ---- Finanzas y pagos ----
    comprobante_recibido: { admin: '/finanzas', familiar: '/pagos-depositos' },
    comprobante_pago: { admin: '/finanzas', familiar: '/pagos-depositos' },
    pago_aprobado: { admin: '/finanzas', familiar: '/pagos-depositos' },
    pago_rechazado: { admin: '/finanzas', familiar: '/pagos-depositos' },
    recordatorio_pago: { admin: '/finanzas', familiar: '/pagos-depositos' },
    ingreso_proyectado: '/finanzas',
    gasto_incrementado: '/finanzas',
    flujo_negativo: '/finanzas',
    deudores_recurrentes: '/finanzas',
    cuentas_vencidas: '/finanzas',

    // ---- Emergencias ----
    emergencia: { admin: '/emergencias', otro: '/chat-emergencia' },
    panico: { admin: '/emergencias', otro: '/chat-emergencia' },

    // ---- Visitas y atención ----
    visita: { admin: '/agenda', staff: '/agenda', familiar: '/familiar' },
    recordatorio_visita: { admin: '/agenda', staff: '/agenda', familiar: '/familiar' },
    llegada: '/agenda',
    salida: '/agenda',
    retraso: '/agenda',
    tiempo_excedido: '/agenda',
    reprogramacion: '/agenda',
    evolucion: '/agenda',
    incidencia: '/agenda',
    correccion: '/agenda',

    // ---- Resto ----
    academia: '/academia',
    encuesta: { admin: '/encuestas', familiar: '/encuestas' },
    encuesta_recordatorio: { admin: '/encuestas', familiar: '/encuestas' },
    mensaje: '/mensajeria',
    chat: '/mensajeria',
    alerta: '/semaforo',
    registro: '/personal'
  };

  const r = RUTAS[tipo];
  if (!r) return null;
  if (typeof r === 'string') return r;
  if (esAdmin && r.admin) return r.admin;
  if (esFamiliar && r.familiar) return r.familiar;
  if (r.staff) return r.staff;
  return r.otro || null;
}
