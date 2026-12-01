// Utilidades compartidas del Centro de Control de Cuidadores

export const ESTADOS_JORNADA = {
  programada: 'Programada',
  confirmada: 'Confirmada',
  en_atencion: 'En curso',
  retrasada: 'Retrasada',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
  requiere_sustitucion: 'Requiere sustitución'
};
export const ESTADOS_ACTIVOS = ['programada', 'confirmada', 'en_atencion', 'retrasada', 'requiere_sustitucion'];
export const JORNADA_LABEL = { diurna: '☀ Diurna 7–19h', nocturna: '☾ Nocturna 19–7h' };
export const JORNADA_CORTO = { diurna: 'Diurna', nocturna: 'Nocturna' };

export function claseEstado(est) {
  return {
    programada: 'ok', confirmada: 'info', en_atencion: 'warn', retrasada: 'warn',
    finalizada: 'ok', cancelada: 'bad', requiere_sustitucion: 'bad'
  }[est] || 'warn';
}
export function nomPersona(p) {
  return `${p?.nombre || ''} ${p?.apellido || ''}`.trim() || p?.nombre || '—';
}
export function dinero(n) {
  return '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
export function fechaCorta(f) {
  if (!f) return '—';
  return new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function horaTxt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}
export function fechaHoraTxt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
// Minutos de atraso de llegada vs hora programada (hora local)
export function minutosAtraso(j) {
  if (!j?.llegada_at || !j?.hora_inicio || !j?.fecha) return null;
  const prog = new Date(`${j.fecha}T${j.hora_inicio}:00`);
  const real = new Date(j.llegada_at);
  if (isNaN(prog) || isNaN(real)) return null;
  return Math.round((real - prog) / 60000);
}
export function estadoEfectivo(j) {
  // Estado visual: "retrasada" se calcula, no se guarda
  if (j.estado === 'programada' || j.estado === 'confirmada') {
    const m = minutosAtraso(j);
    if (m == null && j.fecha === new Date().toISOString().slice(0, 10) && j.hora_inicio) {
      const prog = new Date(`${j.fecha}T${j.hora_inicio}:00`);
      const dif = Math.round((new Date() - prog) / 60000);
      if (dif > 30) return 'retrasada';
    }
  }
  return j.estado;
}
export function hoyISO() { return new Date().toISOString().slice(0, 10); }
export function fmtISO(d) { return d.toISOString().slice(0, 10); }

// Días de la semana para "días_semana" de solicitudes (lun-dom)
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
