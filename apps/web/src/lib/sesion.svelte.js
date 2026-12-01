import { api, getToken, setToken } from '$lib/api.js';

// Sesión compartida entre Sidebar, Topbar y páginas (Svelte 5 runes)
// Se persiste en localStorage para que el menú lateral aparezca al instante
// en cualquier carga y no desaparezca por un fallo transitorio de red.
const CACHE = 'agi_sesion';

function leerCache() {
  try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { return null; }
}
function guardarCache(user) {
  try {
    if (user) localStorage.setItem(CACHE, JSON.stringify({ user }));
    else localStorage.removeItem(CACHE);
  } catch {}
}

const cacheInicial = typeof localStorage !== 'undefined' ? leerCache() : null;

export const sesion = $state({
  user: cacheInicial?.user || null,
  cargada: !!cacheInicial?.user
});

export async function cargarSesion() {
  // Hidratación instantánea desde caché (el menú ya está visible)
  const cache = typeof localStorage !== 'undefined' ? leerCache() : null;
  if (cache?.user && !sesion.user) {
    sesion.user = cache.user;
    sesion.cargada = true;
  }
  if (!getToken()) {
    sesion.user = null;
    sesion.cargada = true;
    return null;
  }
  try {
    const { user } = await api.me();
    sesion.user = user || null;
    guardarCache(user || null);
  } catch (e) {
    // Solo cerrar sesión si el token fue rechazado; un error de red conserva la sesión en caché
    if (e?.message === 'Sesión expirada') {
      sesion.user = null;
      guardarCache(null);
    }
  }
  sesion.cargada = true;
  return sesion.user;
}

export function limpiarSesion() {
  setToken(null);
  sesion.user = null;
  sesion.cargada = true;
  guardarCache(null);
}

// api.js avisa cuando el token es rechazado (401) → cerrar sesión en todas partes
if (typeof window !== 'undefined') {
  window.addEventListener('agi:sesion-expirada', () => {
    sesion.user = null;
    sesion.cargada = true;
    guardarCache(null);
  });
}
