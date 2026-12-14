/* PetConnect | Proyecto académico: una demostración estática que funciona en GitHub Pages.
 * No hay autenticación de servidor ni comunicaciones reales entre dispositivos.
 */
'use strict';

const ARCHIVOS_DATOS = ['animals', 'people', 'centers', 'users'];
const CLAVE_SESION = 'petconnect.session.v2';
const CLAVE_CUENTAS = 'petconnect.localAccounts.v2';
const PREFIJO_ALMACENAMIENTO = 'petconnect.v2';
const UMBRAL_DESLIZAMIENTO = 88; // Umbral para ratón; en móvil se adapta al ancho de la tarjeta.

const estado = {
  animales: [], personas: [], protectoras: [], usuarios: [],
  usuarioActual: null,
  perfilesActuales: [],
  favoritos: [], descartados: [],
  ultimaDecision: null,
  animando: false,
  contactoActual: null,
  filtrosActivos: { nombre: '', ciudad: '', ciudades: [], protectora: '', esterilizacion: '' }
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escaparHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function imagenSegura(src) {
  return /^img\/[a-zA-Z0-9_.-]+$/.test(String(src)) ? src : 'img/favicon.svg';
}

function normalizarTexto(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function leerJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value ?? fallback;
  } catch { return fallback; }
}
function leerSesion() {
  try {
    const value = JSON.parse(sessionStorage.getItem(CLAVE_SESION) || 'null');
    if (value && typeof value.username === 'string' && ['user', 'center'].includes(value.role)) return value;
  } catch { /* La sesión se vuelve a iniciar. */ }
  return null;
}
function guardarSesion(user) {
  const session = { username: user.username, role: user.role, demo: Boolean(user.demo) };
  sessionStorage.setItem(CLAVE_SESION, JSON.stringify(session));
  estado.usuarioActual = session;
}
function claveAlmacenamiento(suffix) {
  return `${PREFIJO_ALMACENAMIENTO}.${estado.usuarioActual.role}.${estado.usuarioActual.username}.${suffix}`;
}
function obtenerPerfiles() { return estado.usuarioActual.role === 'center' ? estado.personas : estado.animales; }
function tipoPerfil() { return estado.usuarioActual.role === 'center' ? 'person' : 'animal'; }
function buscarElemento(type, id) {
  const collection = { animal: estado.animales, person: estado.personas, center: estado.protectoras }[type];
  return collection?.find(item => item.id === id) || null;
}
function buscarProtectora(id) { return estado.protectoras.find(center => center.id === id); }
function leerDecisiones() {
  const liked = leerJson(claveAlmacenamiento('liked'), []);
  const disliked = leerJson(claveAlmacenamiento('disliked'), []);
  estado.favoritos = Array.isArray(liked) ? liked.filter(v => typeof v === 'string') : [];
  estado.descartados = Array.isArray(disliked) ? disliked.filter(v => typeof v === 'string') : [];
}
function guardarDecisiones() {
  localStorage.setItem(claveAlmacenamiento('liked'), JSON.stringify(estado.favoritos));
  localStorage.setItem(claveAlmacenamiento('disliked'), JSON.stringify(estado.descartados));
}
function mostrarAviso(message, kind = 'danger', id = 'page-notice') {
  const target = document.getElementById(id);
  if (!target) return;
  target.className = `alert alert-${kind}`;
  target.textContent = message;
}
function ocultarAviso(id) {
  const target = document.getElementById(id);
  if (target) { target.className = 'd-none'; target.textContent = ''; }
}
function exigirSesion() {
  estado.usuarioActual = leerSesion();
  if (!estado.usuarioActual) { location.replace('login.html'); return false; }
  return true;
}

async function cargarDatos() {
  const datasets = await Promise.all(ARCHIVOS_DATOS.map(async name => {
    const response = await fetch(`./data/${name}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`No se pudo cargar ${name}.json (${response.status})`);
    const json = await response.json();
    if (!Array.isArray(json)) throw new Error(`Formato incorrecto en ${name}.json`);
    return json;
  }));
  [estado.animales, estado.personas, estado.protectoras, estado.usuarios] = datasets;
}

function bytesAHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
function hexABytes(hex) {
  if (!/^(?:[\da-f]{2})+$/i.test(hex)) throw new Error('Formato de hash no válido');
  return Uint8Array.from(hex.match(/../g), part => parseInt(part, 16));
}
async function derivarContrasena(password, saltHex) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexABytes(saltHex), iterations: 120000 }, key, 256);
  return bytesAHex(new Uint8Array(derived));
}
async function autenticar(username, password) {
  const demo = estado.usuarios.find(user => user.username === username && user.password === password);
  if (demo && ['user', 'center'].includes(demo.role)) return { username: demo.username, role: demo.role, demo: true };
  const accounts = leerJson(CLAVE_CUENTAS, []);
  const local = Array.isArray(accounts) ? accounts.find(user => user.username === username) : null;
  if (local?.salt && local?.hash && await derivarContrasena(password, local.salt) === local.hash) {
    return { username: local.username, role: 'user', demo: false };
  }
  return null;
}

function prepararAcceso() {
  const form = $('#login-form');
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    ocultarAviso('login-error');
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    try {
      const username = $('#username').value.trim();
      const user = await autenticar(username, $('#password').value);
      if (!user) { mostrarAviso('Nombre de usuario o contraseña incorrectos.', 'danger', 'login-error'); return; }
      guardarSesion(user);
      location.href = 'index.html';
    } catch (error) {
      console.error(error);
      mostrarAviso('No se pudo iniciar la sesión en este navegador.', 'danger', 'login-error');
    } finally { button.disabled = false; }
  });
  $$('[data-demo-role]').forEach(button => button.addEventListener('click', () => {
    const role = button.dataset.demoRole;
    guardarSesion(role === 'center'
      ? { username: 'center1', role: 'center', demo: true }
      : { username: 'user1', role: 'user', demo: true });
    location.href = 'index.html';
  }));
}

function prepararRegistro() {
  $('#registration-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    ocultarAviso('registration-error');
    const username = $('#username').value.trim();
    const password = $('#password').value;
    const confirmation = $('#confirm-password').value;
    if (!/^[\p{L}\p{N}_.-]{3,24}$/u.test(username)) {
      mostrarAviso('El usuario debe tener entre 3 y 24 letras, números, guiones, puntos o guiones bajos.', 'danger', 'registration-error'); return;
    }
    if (password.length < 8 || password !== confirmation) {
      mostrarAviso('La contraseña debe tener 8 caracteres o más y ambas deben coincidir.', 'danger', 'registration-error'); return;
    }
    const localAccounts = leerJson(CLAVE_CUENTAS, []);
    const accounts = Array.isArray(localAccounts) ? localAccounts : [];
    if (estado.usuarios.some(item => item.username.toLowerCase() === username.toLowerCase()) ||
        accounts.some(item => item.username.toLowerCase() === username.toLowerCase())) {
      mostrarAviso('Este nombre de usuario ya existe.', 'danger', 'registration-error'); return;
    }
    const button = $('#registration-form button[type="submit"]');
    button.disabled = true;
    try {
      if (!crypto?.subtle) throw new Error('Web Crypto no disponible');
      const salt = bytesAHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await derivarContrasena(password, salt);
      accounts.push({ username, role: 'user', salt, hash });
      localStorage.setItem(CLAVE_CUENTAS, JSON.stringify(accounts));
      guardarSesion({ username, role: 'user', demo: false });
      location.href = 'index.html';
    } catch (error) {
      console.error(error);
      mostrarAviso('No se pudo guardar la cuenta local. Abre la web en HTTPS o localhost.', 'danger', 'registration-error');
    } finally { button.disabled = false; }
  });
}

function actualizarCabecera() {
  const info = $('#user-info');
  if (info) info.textContent = `${estado.usuarioActual.username} · ${estado.usuarioActual.role === 'center' ? 'Protectora' : 'Adoptante'}${estado.usuarioActual.demo ? ' · modo de demostración' : ''}`;
  $('#logout-btn')?.addEventListener('click', () => {
    sessionStorage.removeItem(CLAVE_SESION);
    location.href = 'login.html';
  });
}
function enlaceDetalle(type, id) {
  return `detail.html?${new URLSearchParams({ type, id })}`;
}
function actualizarEstadisticas() {
  const total = obtenerPerfiles().length;
  const revisados = new Set([...estado.favoritos, ...estado.descartados]).size;
  const values = { 'stat-total': total, 'stat-liked': estado.favoritos.length, 'stat-reviewed': revisados,
    'stat-pending': Math.max(0, total - revisados) };
  for (const [id, value] of Object.entries(values)) if (document.getElementById(id)) document.getElementById(id).textContent = String(value);
}
// Los filtros del cuadro de diálogo no alteran los resultados hasta aplicar los cambios.
function rellenarOpcionesFiltros() {
  const registros = obtenerPerfiles();
  const ciudadesDisponibles = [...new Set(registros.map(item => item.location).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  if (estado.usuarioActual.role === 'center') {
    $('#animal-filters').classList.add('d-none');
    $('#person-filters').classList.remove('d-none');
    $('#main-title').textContent = 'Conoce a futuros adoptantes';
    $('#main-subtitle').textContent = 'Revisa perfiles de personas interesadas y guarda tus candidatos.';
    $('#filter-cities-list').innerHTML = ciudadesDisponibles.map(city =>
      `<label class="city-option"><input type="checkbox" name="filter-city" value="${escaparHtml(city)}"><span>${escaparHtml(city)}</span></label>`
    ).join('');
  } else {
    for (const city of ciudadesDisponibles) $('#filter-location').add(new Option(city, city));
    for (const center of estado.protectoras) $('#filter-center').add(new Option(center.name, center.id));
  }
}
function actualizarNumeroCiudades() {
  const count = $$('#filter-cities-list input:checked').length;
  const target = $('#selected-cities-count');
  if (target) target.textContent = count
    ? `${count} ${count === 1 ? 'ciudad seleccionada' : 'ciudades seleccionadas'}.`
    : 'Ninguna ciudad seleccionada: se mostrarán todas.';
}
function restaurarFormularioFiltros() {
  const filtros = estado.filtrosActivos;
  $('#search-cards').value = filtros.nombre;
  $('#filter-location').value = filtros.ciudad;
  $('#filter-center').value = filtros.protectora;
  $('#filter-sterilized').value = filtros.esterilizacion;
  $$('#filter-cities-list input[type="checkbox"]').forEach(input => {
    input.checked = filtros.ciudades.includes(input.value);
  });
  actualizarNumeroCiudades();
}
function leerFormularioFiltros() {
  if (estado.usuarioActual.role === 'center') {
    return { nombre: '', ciudad: '', protectora: '', esterilizacion: '',
      ciudades: $$('#filter-cities-list input:checked').map(input => input.value) };
  }
  return { nombre: $('#search-cards').value.trim(), ciudad: $('#filter-location').value,
    protectora: $('#filter-center').value, esterilizacion: $('#filter-sterilized').value, ciudades: [] };
}
function actualizarResumenFiltros() {
  const filtros = estado.filtrosActivos;
  const seleccionados = estado.usuarioActual.role === 'center'
    ? [...filtros.ciudades]
    : [filtros.nombre && `Nombre: ${filtros.nombre}`, filtros.ciudad,
      filtros.protectora && estado.protectoras.find(center => center.id === filtros.protectora)?.name,
      filtros.esterilizacion && (filtros.esterilizacion === 'yes' ? 'Esterilizados' : 'Sin esterilizar')].filter(Boolean);
  const total = seleccionados.length;
  $('#applied-filters-summary').textContent = total
    ? `Filtros activos: ${seleccionados.join(' · ')}`
    : 'Se muestran todos los perfiles pendientes.';
  $('#active-filter-count').textContent = String(total);
  $('#active-filter-count').classList.toggle('d-none', total === 0);
  $('#open-filters').setAttribute('aria-label', total ? `Filtros: ${total} activos. Abrir opciones` : 'Abrir filtros');
}
function filtrarDisponibles() {
  const revisados = new Set([...estado.favoritos, ...estado.descartados]);
  const filtros = estado.filtrosActivos;
  const nombre = normalizarTexto(filtros.nombre);
  return obtenerPerfiles().filter(item => {
    if (revisados.has(item.id)) return false;
    if (estado.usuarioActual.role === 'center') {
      // Selección múltiple con lógica O: cualquiera de las ciudades escogidas.
      return !filtros.ciudades.length || filtros.ciudades.includes(item.location);
    }
    if (nombre && !normalizarTexto(item.name).includes(nombre)) return false;
    if (filtros.ciudad && item.location !== filtros.ciudad) return false;
    if (filtros.protectora && item.centerId !== filtros.protectora) return false;
    if (filtros.esterilizacion === 'yes' && !item.sterilized) return false;
    if (filtros.esterilizacion === 'no' && item.sterilized) return false;
    return true;
  });
}
function hayFiltros() {
  const f = estado.filtrosActivos;
  return Boolean(f.nombre || f.ciudad || f.ciudades.length || f.protectora || f.esterilizacion);
}
function aplicarFiltros(preferId = null) {
  estado.perfilesActuales = filtrarDisponibles();
  if (preferId) {
    const selected = estado.perfilesActuales.findIndex(item => item.id === preferId);
    if (selected > 0) estado.perfilesActuales.unshift(...estado.perfilesActuales.splice(selected, 1));
  }
  mostrarTarjetaActual();
  actualizarEstadisticas();
}
function mostrarTarjetaActual() {
  const container = $('#card-container');
  if (!container) return;
  const item = estado.perfilesActuales[0];
  const empty = $('#end-message');
  if (!item) {
    container.replaceChildren();
    empty.classList.remove('d-none');
    const filters = hayFiltros();
    $('#end-title').textContent = filters ? 'No encontramos perfiles con estos filtros' : '¡Has revisado todos los perfiles!';
    $('#end-description').textContent = filters ? 'Cambia los filtros para ver más opciones.' : 'Puedes revisar tus favoritos o reiniciar tus preferencias desde tu perfil.';
  } else {
    empty.classList.add('d-none');
    const isAnimal = estado.usuarioActual.role === 'user';
    const center = isAnimal ? buscarProtectora(item.centerId) : null;
    const chips = isAnimal
      ? `<span class="info-chip">📍 ${escaparHtml(item.location)}</span><span class="info-chip">${item.sterilized ? '✓ Esterilizado' : '○ Sin esterilizar'}</span>`
      : `<span class="info-chip">📍 ${escaparHtml(item.location)}</span>`;
    container.innerHTML = `<article id="current-card" class="pet-card" aria-label="Perfil de ${escaparHtml(item.name)}">
      <div class="card-photo"><img src="${escaparHtml(imagenSegura(item.image))}" alt="${isAnimal ? 'Fotografía' : 'Avatar de ejemplo'} de ${escaparHtml(item.name)}" draggable="false" loading="eager"><span class="swipe-overlay like">♥ ME INTERESA</span><span class="swipe-overlay dislike">✕ PASAR</span></div>
      <div class="pet-card-body"><span class="eyebrow">${isAnimal ? 'EN ADOPCIÓN · DEMOSTRACIÓN' : 'POSIBLE ADOPTANTE · DEMOSTRACIÓN'}</span>
      <h2 class="h4 mb-1">${escaparHtml(item.name)} <span class="age">· ${escaparHtml(item.age)}${isAnimal ? '' : ' años'}</span></h2>
      <div class="card-chips">${chips}</div>
      ${isAnimal ? `<p class="small mb-2">Protectora: <a href="${escaparHtml(enlaceDetalle('center', center?.id || item.centerId))}">${escaparHtml(center?.name || item.centerName || 'Sin centro')}</a></p>` : ''}
      <p class="card-description">${escaparHtml(item.description)}</p>
      <a href="${escaparHtml(enlaceDetalle(tipoPerfil(), item.id))}" class="btn btn-outline-primary btn-sm">Ver perfil completo</a></div></article>`;
    configurarGesto($('#current-card'));
  }
  $('#likeBtn').disabled = !item || estado.animando;
  $('#dislikeBtn').disabled = !item || estado.animando;
  $('#undo-btn').disabled = !estado.ultimaDecision || estado.animando;
}

function avanzarTarjeta(direction) {
  if (estado.animando) return;
  const item = estado.perfilesActuales[0];
  if (!item) return;
  estado.animando = true;
  estado.ultimaDecision = { id: item.id, direction };
  if (direction === 'right') estado.favoritos = [...new Set([...estado.favoritos, item.id])];
  else estado.descartados = [...new Set([...estado.descartados, item.id])];
  guardarDecisiones();
  actualizarEstadisticas();
  $('#action-status').textContent = direction === 'right' ? `Has guardado a ${item.name} en favoritos.` : `Has pasado el perfil de ${item.name}.`;
  const card = $('#current-card');
  if (card) { card.style.transform = ''; card.classList.add(direction === 'right' ? 'swipe-right' : 'swipe-left'); }
  $('#likeBtn').disabled = true;
  $('#dislikeBtn').disabled = true;
  $('#undo-btn').disabled = true;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 185;
  setTimeout(() => { estado.animando = false; aplicarFiltros(); }, duration);
}
function deshacerDecision() {
  if (!estado.ultimaDecision || estado.animando) return;
  const { id, direction } = estado.ultimaDecision;
  if (direction === 'right') estado.favoritos = estado.favoritos.filter(v => v !== id);
  else estado.descartados = estado.descartados.filter(v => v !== id);
  estado.ultimaDecision = null;
  guardarDecisiones();
  $('#action-status').textContent = 'Última decisión deshecha.';
  aplicarFiltros(id);
}
// Deslizamiento fluido con ratón o pantalla táctil, sin bloquear el desplazamiento vertical.
function configurarGesto(card) {
  if (!card) return;
  let pointer = null;
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let startedAt = 0;
  let frame = 0;
  let horizontal = false;
  let ignoredVertical = false;

  function draw() {
    frame = 0;
    const offset = Math.max(-220, Math.min(220, deltaX));
    card.style.transform = `translate3d(${offset}px,0,0) rotate(${offset * .07}deg)`;
    const opacity = Math.min(1, Math.abs(deltaX) / 75);
    $('.swipe-overlay.like', card).style.opacity = deltaX > 0 ? opacity : 0;
    $('.swipe-overlay.dislike', card).style.opacity = deltaX < 0 ? opacity : 0;
  }
  function clearGesture(event) {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    card.classList.remove('dragging');
    card.style.transform = '';
    $$('.swipe-overlay', card).forEach(element => { element.style.opacity = 0; });
    if (event && card.hasPointerCapture?.(event.pointerId)) card.releasePointerCapture(event.pointerId);
    pointer = null;
  }
  card.addEventListener('pointerdown', event => {
    if (estado.animando || (event.pointerType === 'mouse' && event.button !== 0) || event.target.closest('a,button')) return;
    pointer = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    deltaX = 0;
    startedAt = performance.now();
    horizontal = false;
    ignoredVertical = false;
    card.setPointerCapture?.(event.pointerId);
  });
  card.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId || ignoredVertical) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!horizontal && Math.abs(dx) + Math.abs(dy) > 8) {
      if (Math.abs(dy) > Math.abs(dx) * 1.15) { ignoredVertical = true; return; }
      horizontal = true;
      card.classList.add('dragging');
    }
    if (!horizontal) return;
    deltaX = dx;
    // La animación se dibuja como máximo una vez por fotograma.
    if (!frame) frame = requestAnimationFrame(draw);
  });
  card.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    const displacement = event.clientX - startX;
    const distance = Math.abs(displacement);
    const time = Math.max(1, performance.now() - startedAt);
    const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen';
    const threshold = isTouch ? Math.min(60, Math.max(36, card.offsetWidth * .12)) : UMBRAL_DESLIZAMIENTO;
    const quickFlick = isTouch && distance >= 22 && distance / time >= .25;
    const shouldSwipe = !ignoredVertical && (distance >= threshold || quickFlick);
    clearGesture(event);
    if (shouldSwipe) avanzarTarjeta(displacement > 0 ? 'right' : 'left');
  });
  card.addEventListener('pointercancel', event => {
    if (pointer === event.pointerId) clearGesture(event);
  });
  card.addEventListener('lostpointercapture', event => {
    if (pointer === event.pointerId) clearGesture();
  });
}
// Conecta el cuadro modal de filtros, las tarjetas y sus botones de decisión.
function prepararPaginaPrincipal() {
  rellenarOpcionesFiltros();
  leerDecisiones();
  const cuadroFiltros = $('#filters-dialog');
  $('#open-filters').addEventListener('click', () => {
    restaurarFormularioFiltros();
    cuadroFiltros.showModal();
  });
  $('#close-filters').addEventListener('click', () => cuadroFiltros.close());
  $('#cancel-filters').addEventListener('click', () => cuadroFiltros.close());
  cuadroFiltros.addEventListener('click', event => {
    if (event.target === cuadroFiltros) cuadroFiltros.close();
  });
  $('#filter-cities-list').addEventListener('change', actualizarNumeroCiudades);
  $('#clear-filters').addEventListener('click', () => {
    $('#search-cards').value = '';
    ['filter-location', 'filter-center', 'filter-sterilized'].forEach(id => { document.getElementById(id).value = ''; });
    $$('#filter-cities-list input').forEach(input => { input.checked = false; });
    actualizarNumeroCiudades();
  });
  $('#filters-form').addEventListener('submit', event => {
    event.preventDefault();
    estado.filtrosActivos = leerFormularioFiltros();
    cuadroFiltros.close();
    actualizarResumenFiltros();
    aplicarFiltros();
  });
  $('#likeBtn').addEventListener('click', () => avanzarTarjeta('right'));
  $('#dislikeBtn').addEventListener('click', () => avanzarTarjeta('left'));
  $('#undo-btn').addEventListener('click', deshacerDecision);
  document.addEventListener('keydown', event => {
    if (cuadroFiltros.open) return;
    const tag = event.target?.tagName;
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(tag) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); avanzarTarjeta('left'); }
    if (event.key === 'ArrowRight') { event.preventDefault(); avanzarTarjeta('right'); }
  });
  actualizarResumenFiltros();
  aplicarFiltros();
}

function crearTarjetaFavorito(item) {
  const type = tipoPerfil();
  return `<div class="col-12 col-sm-6 col-lg-4"><article class="favorite-card h-100">
    <a class="favorite-photo" href="${escaparHtml(enlaceDetalle(type, item.id))}"><img loading="lazy" src="${escaparHtml(imagenSegura(item.image))}" alt="${type === 'animal' ? 'Fotografía' : 'Avatar de ejemplo'} de ${escaparHtml(item.name)}"></a>
    <div class="favorite-body"><h3 class="h6 mb-1">${escaparHtml(item.name)}</h3><p class="text-muted small mb-3">${escaparHtml(item.age)}${type === 'person' ? ' años' : ''} · ${escaparHtml(item.location)}</p>
    <div class="d-flex gap-2 flex-wrap"><a class="btn btn-outline-primary btn-sm" href="${escaparHtml(enlaceDetalle(type, item.id))}">Ver perfil</a><button type="button" class="btn btn-outline-danger btn-sm" data-remove-favorite="${escaparHtml(item.id)}" aria-label="Quitar a ${escaparHtml(item.name)} de favoritos">Quitar ♥</button></div></div></article></div>`;
}
function mostrarPerfil() {
  leerDecisiones();
  const total = obtenerPerfiles().length;
  const revisados = new Set([...estado.favoritos, ...estado.descartados]).size;
  $('#profile-summary').innerHTML = `<div class="profile-info"><span class="avatar-circle">${escaparHtml(estado.usuarioActual.username.slice(0,1).toUpperCase())}</span><div><h2 class="h5 mb-1">${escaparHtml(estado.usuarioActual.username)}</h2><p class="small text-muted mb-0">${estado.usuarioActual.role === 'center' ? 'Cuenta de protectora' : 'Cuenta de adoptante'} · ${estado.usuarioActual.demo ? 'Demostración' : 'Cuenta local'}</p></div></div><div class="profile-stats"><span><strong>${estado.favoritos.length}</strong> favoritos</span><span><strong>${revisados}</strong> revisados</span><span><strong>${Math.max(0,total-revisados)}</strong> pendientes</span></div>`;
  const liked = estado.favoritos.map(id => obtenerPerfiles().find(item => item.id === id)).filter(Boolean);
  $('#profile-section-title').textContent = `${estado.usuarioActual.role === 'center' ? 'Personas guardadas' : 'Animales guardados'} (${liked.length})`;
  $('#profile-content').innerHTML = liked.length ? liked.map(crearTarjetaFavorito).join('') : `<div class="col-12"><div class="empty-estado"><div class="empty-emoji">♡</div><h3 class="h5">Aún no tienes favoritos</h3><p class="text-muted">Marca «Me interesa» en un perfil para guardarlo aquí.</p><a class="btn btn-primary" href="index.html">Explorar perfiles</a></div></div>`;
}
function prepararPerfil() {
  leerDecisiones();
  mostrarPerfil();
  $('#profile-content').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-favorite]');
    if (!button) return;
    estado.favoritos = estado.favoritos.filter(id => id !== button.dataset.removeFavorite);
    guardarDecisiones();
    mostrarPerfil();
    mostrarAviso('Favorito eliminado. Su perfil volverá a estar disponible al explorar.', 'success');
  });
  $('#reset-preferences')?.addEventListener('click', () => {
    if (!confirm('¿Seguro que quieres borrar los favoritos y descartes de esta cuenta?')) return;
    estado.favoritos = [];
    estado.descartados = [];
    guardarDecisiones();
    mostrarPerfil();
    mostrarAviso('Has reiniciado las preferencias de esta cuenta.', 'success');
  });
}
function mostrarDetalle() {
  const query = new URLSearchParams(location.search);
  const type = query.get('type');
  const id = query.get('id');
  const item = buscarElemento(type, id);
  if (!item) {
    $('#detail-content').innerHTML = '<div class="empty-estado"><h2 class="h5">Este perfil no existe.</h2><a href="index.html" class="btn btn-primary">Volver a explorar</a></div>';
    return;
  }
  $('#detail-title').textContent = type === 'animal' ? 'Perfil del animal' : type === 'center' ? 'Perfil de la protectora' : 'Perfil del adoptante';
  const photo = type !== 'center' ? `<div class="col-lg-5"><img class="detail-photo" src="${escaparHtml(imagenSegura(item.image))}" alt="${type === 'animal' ? 'Fotografía' : 'Avatar de ejemplo'} de ${escaparHtml(item.name)}"></div>` : '';
  let more = '';
  if (type === 'animal') {
    const center = buscarProtectora(item.centerId);
    more = `<p class="mb-1"><strong>Protectora:</strong> <a href="${escaparHtml(enlaceDetalle('center', item.centerId))}">${escaparHtml(center?.name || item.centerName)}</a></p>
      <p class="mb-1"><strong>Vacunas:</strong> ${escaparHtml(item.vaccines?.length ? item.vaccines.join(', ') : 'Sin información')}</p>
      <p class="mb-3"><strong>Esterilizado:</strong> ${item.sterilized ? 'Sí' : 'No'}</p>
      <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-outline-primary" id="detail-like" data-id="${escaparHtml(item.id)}">Guardar en favoritos ♥</button><a class="btn btn-primary" href="messages.html?contact=${encodeURIComponent(item.centerId)}&animal=${encodeURIComponent(item.id)}">Consultar a la protectora (simulación)</a></div>`;
  } else if (type === 'center') {
    const list = estado.animales.filter(a => a.centerId === item.id);
    more = `<p><strong>Valoración de ejemplo:</strong> ${escaparHtml(item.rating)} / 5 · ${escaparHtml(item.reviews)} reseñas ficticias</p><p><strong>Animales asociados:</strong> ${list.length}</p>
      <a class="btn btn-primary mb-4" href="messages.html?contact=${encodeURIComponent(item.id)}">Escribir consulta (simulación)</a><h3 class="h6">Animales del centro</h3>
      <div class="row g-2">${list.map(a => `<div class="col-sm-6"><a class="small-profile-link" href="${escaparHtml(enlaceDetalle('animal', a.id))}"><img src="${escaparHtml(imagenSegura(a.image))}" alt=""><span>${escaparHtml(a.name)} · ${escaparHtml(a.age)}</span></a></div>`).join('')}</div>`;
  } else {
    more = '<p class="text-muted small mb-0">Este perfil es ficticio y se utiliza para mostrar el funcionamiento del rol protectora.</p>';
  }
  $('#detail-content').innerHTML = `<div class="row g-4 align-items-start">${photo}<div class="col-lg-${type === 'center' ? '12' : '7'}"><div class="detail-panel"><span class="eyebrow">FICHA DE DEMOSTRACIÓN</span><h2 class="h2 mt-2">${escaparHtml(item.name)}</h2><p class="text-muted">${escaparHtml(type === 'center' ? item.location : `${item.age}${type === 'person' ? ' años' : ''} · ${item.location}`)}</p><p>${escaparHtml(item.description)}</p>${more}</div></div></div>`;
}
function prepararDetalle() {
  mostrarDetalle();
  $('#back-btn')?.addEventListener('click', () => { location.href = 'index.html'; });
  const likeButton = $('#detail-like');
  if (likeButton) {
    leerDecisiones();
    const id = likeButton.dataset.id;
    likeButton.textContent = estado.favoritos.includes(id) ? 'Guardado en favoritos ♥' : 'Guardar en favoritos ♥';
    likeButton.addEventListener('click', () => {
      if (!estado.favoritos.includes(id)) {
        estado.descartados = estado.descartados.filter(value => value !== id);
        estado.favoritos.push(id);
        guardarDecisiones();
      }
      likeButton.textContent = 'Guardado en favoritos ♥';
      mostrarAviso('Perfil guardado en tus favoritos.', 'success');
    });
  }
}

function obtenerContactos() {
  if (estado.usuarioActual.role === 'user') return estado.protectoras.map(c => ({ id: c.id, name: c.name, location: c.location, type: 'center' }));
  return estado.personas.map(p => ({ id: p.id, name: p.name, location: p.location, type: 'person' }));
}
function obtenerConsultas() {
  const list = leerJson(claveAlmacenamiento('messages'), []);
  return Array.isArray(list) ? list.filter(entry => typeof entry?.body === 'string' && typeof entry?.recipientId === 'string') : [];
}
function mostrarContactos(term = '') {
  const contacts = obtenerContactos().filter(item => normalizarTexto(item.name).includes(normalizarTexto(term)) || normalizarTexto(item.location).includes(normalizarTexto(term)));
  $('#contacts-list').innerHTML = contacts.length ? contacts.map(item => `<button type="button" class="list-group-item list-group-item-action contact-item ${estado.contactoActual?.id === item.id ? 'active-contact' : ''}" data-contact="${escaparHtml(item.id)}"><span class="contact-avatar">${escaparHtml(item.name[0])}</span><span><strong>${escaparHtml(item.name)}</strong><small>📍 ${escaparHtml(item.location)}</small></span><span class="contact-arrow" aria-hidden="true">›</span></button>`).join('') : '<p class="text-muted mb-0 p-3">No hay contactos con ese nombre o ciudad.</p>';
}
function seleccionarContacto(id) {
  const contact = obtenerContactos().find(c => c.id === id);
  if (!contact) return;
  estado.contactoActual = contact;
  $('#message-form').classList.remove('d-none');
  $('#no-contact').classList.add('d-none');
  $('#contact-name').textContent = contact.name;
  $('#message-recipient').value = contact.id;
  $('#message-status').textContent = '';
  mostrarContactos($('#search-contacts').value);
}
function mostrarConsultas() {
  const messages = obtenerConsultas().slice().reverse();
  $('#message-list').innerHTML = messages.length ? messages.map(m => `<div class="col-md-6"><article class="saved-message h-100"><div class="d-flex justify-content-between gap-2"><strong>Para: ${escaparHtml(m.recipientName)}</strong><span class="demo-tag small-tag">SIMULACIÓN</span></div><p class="small text-muted my-2">${escaparHtml(new Date(m.sentAt).toLocaleString('es-ES'))}</p><p class="message-body mb-0">${escaparHtml(m.body)}</p></article></div>`).join('') : '<div class="col-12"><p class="text-muted">Todavía no has guardado ninguna consulta.</p></div>';
  $('#clear-messages').disabled = !messages.length;
}
function prepararConsultas() {
  leerDecisiones();
  $('#search-contacts').addEventListener('input', e => mostrarContactos(e.target.value));
  $('#contacts-list').addEventListener('click', e => {
    const button = e.target.closest('[data-contact]');
    if (button) seleccionarContacto(button.dataset.contact);
  });
  $('#message-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!estado.contactoActual) return;
    const body = $('#message-text').value.trim();
    if (!body || body.length > 800) { $('#message-status').textContent = 'Introduce un mensaje de hasta 800 caracteres.'; return; }
    const messages = obtenerConsultas();
    messages.push({ id: crypto.randomUUID?.() || String(Date.now()), recipientId: estado.contactoActual.id,
      recipientName: estado.contactoActual.name, body, sentAt: new Date().toISOString() });
    localStorage.setItem(claveAlmacenamiento('messages'), JSON.stringify(messages));
    $('#message-form').reset();
    $('#message-recipient').value = estado.contactoActual.id;
    $('#message-status').textContent = 'Consulta guardada en este navegador. No se ha enviado a ninguna persona o centro.';
    mostrarConsultas();
  });
  $('#clear-messages').addEventListener('click', () => {
    if (!confirm('¿Borrar todas tus consultas simuladas guardadas en este navegador?')) return;
    localStorage.removeItem(claveAlmacenamiento('messages'));
    mostrarConsultas();
    $('#message-status').textContent = 'Se han borrado tus consultas locales.';
  });
  mostrarContactos();
  mostrarConsultas();
  const preselected = new URLSearchParams(location.search).get('contact');
  if (preselected) seleccionarContacto(preselected);
  const animalId = new URLSearchParams(location.search).get('animal');
  const animal = estado.animales.find(item => item.id === animalId);
  if (animal && estado.contactoActual?.id === animal.centerId) {
    $('#message-text').value = `Hola, me gustaría recibir más información sobre ${animal.name}.`;
  }
}

// Inicia únicamente las funciones correspondientes a la página actual.
async function inicializar() {
  const page = document.body.dataset.page;
  if (!['login','registration'].includes(page) && !exigirSesion()) return;
  try {
    await cargarDatos();
  } catch (error) {
    console.error(error);
    const message = 'No se pudieron cargar los datos. Abre la web mediante un servidor local o comprueba los archivos publicados.';
    mostrarAviso(message, 'danger', page === 'login' ? 'login-error' : page === 'registration' ? 'registration-error' : 'page-notice');
    return;
  }
  if (page === 'login') { prepararAcceso(); return; }
  if (page === 'registration') { prepararRegistro(); return; }
  actualizarCabecera();
  if (page === 'index') prepararPaginaPrincipal();
  else if (page === 'profile') prepararPerfil();
  else if (page === 'detail') prepararDetalle();
  else if (page === 'messages') prepararConsultas();
}

document.addEventListener('DOMContentLoaded', inicializar);
