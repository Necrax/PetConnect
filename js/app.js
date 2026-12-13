/* PetConnect | Proyecto académico: una demo estática que funciona en GitHub Pages.
 * No hay autenticación de servidor ni comunicaciones reales entre dispositivos.
 */
'use strict';

const DATA_FILES = ['animals', 'people', 'centers', 'users'];
const SESSION_KEY = 'petconnect.session.v2';
const ACCOUNTS_KEY = 'petconnect.localAccounts.v2';
const STORAGE_PREFIX = 'petconnect.v2';
const SWIPE_THRESHOLD = 90;

const state = {
  animals: [], people: [], centers: [], users: [],
  currentUser: null,
  currentData: [],
  liked: [], disliked: [],
  lastDecision: null,
  animating: false,
  currentContact: null
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function safeImage(src) {
  return /^img\/[a-zA-Z0-9_.-]+$/.test(String(src)) ? src : 'img/favicon.svg';
}

function normalizeText(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value ?? fallback;
  } catch { return fallback; }
}
function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (value && typeof value.username === 'string' && ['user', 'center'].includes(value.role)) return value;
  } catch { /* La sesión se vuelve a iniciar. */ }
  return null;
}
function setSession(user) {
  const session = { username: user.username, role: user.role, demo: Boolean(user.demo) };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  state.currentUser = session;
}
function getKey(suffix) {
  return `${STORAGE_PREFIX}.${state.currentUser.role}.${state.currentUser.username}.${suffix}`;
}
function dataset() { return state.currentUser.role === 'center' ? state.people : state.animals; }
function itemType() { return state.currentUser.role === 'center' ? 'person' : 'animal'; }
function getItem(type, id) {
  const collection = { animal: state.animals, person: state.people, center: state.centers }[type];
  return collection?.find(item => item.id === id) || null;
}
function getCenter(id) { return state.centers.find(center => center.id === id); }
function readDecisions() {
  const liked = readJson(getKey('liked'), []);
  const disliked = readJson(getKey('disliked'), []);
  state.liked = Array.isArray(liked) ? liked.filter(v => typeof v === 'string') : [];
  state.disliked = Array.isArray(disliked) ? disliked.filter(v => typeof v === 'string') : [];
}
function saveDecisions() {
  localStorage.setItem(getKey('liked'), JSON.stringify(state.liked));
  localStorage.setItem(getKey('disliked'), JSON.stringify(state.disliked));
}
function showMessage(message, kind = 'danger', id = 'page-notice') {
  const target = document.getElementById(id);
  if (!target) return;
  target.className = `alert alert-${kind}`;
  target.textContent = message;
}
function hideMessage(id) {
  const target = document.getElementById(id);
  if (target) { target.className = 'd-none'; target.textContent = ''; }
}
function requireSession() {
  state.currentUser = readSession();
  if (!state.currentUser) { location.replace('login.html'); return false; }
  return true;
}

async function loadData() {
  const datasets = await Promise.all(DATA_FILES.map(async name => {
    const response = await fetch(`./data/${name}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`No se pudo cargar ${name}.json (${response.status})`);
    const json = await response.json();
    if (!Array.isArray(json)) throw new Error(`Formato incorrecto en ${name}.json`);
    return json;
  }));
  [state.animals, state.people, state.centers, state.users] = datasets;
}

function bytesToHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(hex) {
  if (!/^(?:[\da-f]{2})+$/i.test(hex)) throw new Error('Formato de hash no válido');
  return Uint8Array.from(hex.match(/../g), part => parseInt(part, 16));
}
async function hashPassword(password, saltHex) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: 120000 }, key, 256);
  return bytesToHex(new Uint8Array(derived));
}
async function authenticate(username, password) {
  const demo = state.users.find(user => user.username === username && user.password === password);
  if (demo && ['user', 'center'].includes(demo.role)) return { username: demo.username, role: demo.role, demo: true };
  const accounts = readJson(ACCOUNTS_KEY, []);
  const local = Array.isArray(accounts) ? accounts.find(user => user.username === username) : null;
  if (local?.salt && local?.hash && await hashPassword(password, local.salt) === local.hash) {
    return { username: local.username, role: 'user', demo: false };
  }
  return null;
}

function bindLogin() {
  const form = $('#login-form');
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    hideMessage('login-error');
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    try {
      const username = $('#username').value.trim();
      const user = await authenticate(username, $('#password').value);
      if (!user) { showMessage('Nombre de usuario o contraseña incorrectos.', 'danger', 'login-error'); return; }
      setSession(user);
      location.href = 'index.html';
    } catch (error) {
      console.error(error);
      showMessage('No se pudo iniciar la sesión en este navegador.', 'danger', 'login-error');
    } finally { button.disabled = false; }
  });
  $$('[data-demo-role]').forEach(button => button.addEventListener('click', () => {
    const role = button.dataset.demoRole;
    setSession(role === 'center'
      ? { username: 'center1', role: 'center', demo: true }
      : { username: 'user1', role: 'user', demo: true });
    location.href = 'index.html';
  }));
}

function bindRegistration() {
  $('#registration-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    hideMessage('registration-error');
    const username = $('#username').value.trim();
    const password = $('#password').value;
    const confirmation = $('#confirm-password').value;
    if (!/^[\p{L}\p{N}_.-]{3,24}$/u.test(username)) {
      showMessage('El usuario debe tener entre 3 y 24 letras, números, guiones, puntos o guiones bajos.', 'danger', 'registration-error'); return;
    }
    if (password.length < 8 || password !== confirmation) {
      showMessage('La contraseña debe tener 8 caracteres o más y ambas deben coincidir.', 'danger', 'registration-error'); return;
    }
    const localAccounts = readJson(ACCOUNTS_KEY, []);
    const accounts = Array.isArray(localAccounts) ? localAccounts : [];
    if (state.users.some(item => item.username.toLowerCase() === username.toLowerCase()) ||
        accounts.some(item => item.username.toLowerCase() === username.toLowerCase())) {
      showMessage('Este nombre de usuario ya existe.', 'danger', 'registration-error'); return;
    }
    const button = $('#registration-form button[type="submit"]');
    button.disabled = true;
    try {
      if (!crypto?.subtle) throw new Error('Web Crypto no disponible');
      const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(password, salt);
      accounts.push({ username, role: 'user', salt, hash });
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      setSession({ username, role: 'user', demo: false });
      location.href = 'index.html';
    } catch (error) {
      console.error(error);
      showMessage('No se pudo guardar la cuenta local. Abre la web en HTTPS o localhost.', 'danger', 'registration-error');
    } finally { button.disabled = false; }
  });
}

function updateHeader() {
  const info = $('#user-info');
  if (info) info.textContent = `${state.currentUser.username} · ${state.currentUser.role === 'center' ? 'Protectora' : 'Adoptante'}${state.currentUser.demo ? ' · modo demo' : ''}`;
  $('#logout-btn')?.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.href = 'login.html';
  });
}
function detailHref(type, id) {
  return `detail.html?${new URLSearchParams({ type, id })}`;
}
function updateStats() {
  const total = dataset().length;
  const reviewed = new Set([...state.liked, ...state.disliked]).size;
  const values = { 'stat-total': total, 'stat-liked': state.liked.length, 'stat-reviewed': reviewed,
    'stat-pending': Math.max(0, total - reviewed) };
  for (const [id, value] of Object.entries(values)) if (document.getElementById(id)) document.getElementById(id).textContent = String(value);
}
function fillFilterOptions() {
  const records = dataset();
  const locationSelect = $('#filter-location');
  const cities = [...new Set(records.map(item => item.location).filter(Boolean))].sort((a,b) => a.localeCompare(b,'es'));
  for (const city of cities) locationSelect.add(new Option(city, city));
  if (state.currentUser.role === 'center') {
    $$('.animal-only').forEach(el => el.classList.add('d-none'));
    $('#main-title').textContent = 'Conoce a futuros adoptantes';
    $('#main-subtitle').textContent = 'Revisa perfiles de personas interesadas y guarda tus candidatos.';
    $('#search-cards').placeholder = 'Ej.: Laura';
  } else {
    for (const center of state.centers) $('#filter-center').add(new Option(center.name, center.id));
  }
}
function filterAvailable() {
  const reviewed = new Set([...state.liked, ...state.disliked]);
  const name = normalizeText($('#search-cards').value);
  const location = $('#filter-location').value;
  const center = $('#filter-center').value;
  const sterilized = $('#filter-sterilized').value;
  return dataset().filter(item => {
    if (reviewed.has(item.id)) return false;
    if (name && !normalizeText(item.name).includes(name)) return false;
    if (location && item.location !== location) return false;
    if (state.currentUser.role === 'user') {
      if (center && item.centerId !== center) return false;
      if (sterilized === 'yes' && !item.sterilized) return false;
      if (sterilized === 'no' && item.sterilized) return false;
    }
    return true;
  });
}
function hasFilters() {
  return Boolean($('#search-cards').value || $('#filter-location').value || $('#filter-center').value || $('#filter-sterilized').value);
}
function applyFilters(preferId = null) {
  state.currentData = filterAvailable();
  if (preferId) {
    const selected = state.currentData.findIndex(item => item.id === preferId);
    if (selected > 0) state.currentData.unshift(...state.currentData.splice(selected, 1));
  }
  renderCurrentCard();
  updateStats();
}

function renderCurrentCard() {
  const container = $('#card-container');
  if (!container) return;
  const item = state.currentData[0];
  const empty = $('#end-message');
  if (!item) {
    container.replaceChildren();
    empty.classList.remove('d-none');
    const filters = hasFilters();
    $('#end-title').textContent = filters ? 'No encontramos perfiles con estos filtros' : '¡Has revisado todos los perfiles!';
    $('#end-description').textContent = filters ? 'Cambia los filtros para ver más opciones.' : 'Puedes revisar tus favoritos o reiniciar tus preferencias desde tu perfil.';
  } else {
    empty.classList.add('d-none');
    const isAnimal = state.currentUser.role === 'user';
    const center = isAnimal ? getCenter(item.centerId) : null;
    const chips = isAnimal
      ? `<span class="info-chip">📍 ${escapeHtml(item.location)}</span><span class="info-chip">${item.sterilized ? '✓ Esterilizado' : '○ Sin esterilizar'}</span>`
      : `<span class="info-chip">📍 ${escapeHtml(item.location)}</span>`;
    container.innerHTML = `<article id="current-card" class="pet-card" aria-label="Perfil de ${escapeHtml(item.name)}">
      <div class="card-photo"><img src="${escapeHtml(safeImage(item.image))}" alt="${isAnimal ? 'Fotografía' : 'Avatar de ejemplo'} de ${escapeHtml(item.name)}" draggable="false" loading="eager"><span class="swipe-overlay like">♥ ME INTERESA</span><span class="swipe-overlay dislike">✕ PASAR</span></div>
      <div class="pet-card-body"><span class="eyebrow">${isAnimal ? 'EN ADOPCIÓN · DEMOSTRACIÓN' : 'POSIBLE ADOPTANTE · DEMOSTRACIÓN'}</span>
      <h2 class="h4 mb-1">${escapeHtml(item.name)} <span class="age">· ${escapeHtml(item.age)}${isAnimal ? '' : ' años'}</span></h2>
      <div class="card-chips">${chips}</div>
      ${isAnimal ? `<p class="small mb-2">Protectora: <a href="${escapeHtml(detailHref('center', center?.id || item.centerId))}">${escapeHtml(center?.name || item.centerName || 'Sin centro')}</a></p>` : ''}
      <p class="card-description">${escapeHtml(item.description)}</p>
      <a href="${escapeHtml(detailHref(itemType(), item.id))}" class="btn btn-outline-primary btn-sm">Ver perfil completo</a></div></article>`;
    initializeGesture($('#current-card'));
  }
  $('#likeBtn').disabled = !item || state.animating;
  $('#dislikeBtn').disabled = !item || state.animating;
  $('#undo-btn').disabled = !state.lastDecision || state.animating;
}

function advanceCard(direction) {
  if (state.animating) return;
  const item = state.currentData[0];
  if (!item) return;
  state.animating = true;
  state.lastDecision = { id: item.id, direction };
  if (direction === 'right') state.liked = [...new Set([...state.liked, item.id])];
  else state.disliked = [...new Set([...state.disliked, item.id])];
  saveDecisions();
  updateStats();
  $('#action-status').textContent = direction === 'right' ? `Has guardado a ${item.name} en favoritos.` : `Has pasado el perfil de ${item.name}.`;
  const card = $('#current-card');
  if (card) { card.style.transform = ''; card.classList.add(direction === 'right' ? 'swipe-right' : 'swipe-left'); }
  $('#likeBtn').disabled = true;
  $('#dislikeBtn').disabled = true;
  $('#undo-btn').disabled = true;
  setTimeout(() => { state.animating = false; applyFilters(); }, 230);
}
function undoDecision() {
  if (!state.lastDecision || state.animating) return;
  const { id, direction } = state.lastDecision;
  if (direction === 'right') state.liked = state.liked.filter(v => v !== id);
  else state.disliked = state.disliked.filter(v => v !== id);
  state.lastDecision = null;
  saveDecisions();
  $('#action-status').textContent = 'Última decisión deshecha.';
  applyFilters(id);
}
function initializeGesture(card) {
  if (!card) return;
  let origin = 0;
  let dx = 0;
  let tracking = false;
  card.addEventListener('pointerdown', event => {
    if (state.animating || event.button !== 0 || event.target.closest('button,a')) return;
    tracking = true;
    origin = event.clientX;
    dx = 0;
    card.setPointerCapture(event.pointerId);
    card.classList.add('dragging');
  });
  card.addEventListener('pointermove', event => {
    if (!tracking) return;
    dx = Math.max(-180, Math.min(180, event.clientX - origin));
    card.style.transform = `translateX(${dx}px) rotate(${dx * 0.065}deg)`;
    const intensity = Math.min(1, Math.abs(dx) / SWIPE_THRESHOLD);
    $('.swipe-overlay.like', card).style.opacity = dx > 0 ? intensity : 0;
    $('.swipe-overlay.dislike', card).style.opacity = dx < 0 ? intensity : 0;
  });
  const finish = event => {
    if (!tracking) return;
    tracking = false;
    card.classList.remove('dragging');
    if (card.hasPointerCapture?.(event.pointerId)) card.releasePointerCapture(event.pointerId);
    card.style.transform = '';
    $$('.swipe-overlay', card).forEach(el => { el.style.opacity = 0; });
    if (Math.abs(dx) >= SWIPE_THRESHOLD) advanceCard(dx > 0 ? 'right' : 'left');
  };
  card.addEventListener('pointerup', finish);
  card.addEventListener('pointercancel', finish);
}
function bindMainPage() {
  fillFilterOptions();
  readDecisions();
  $('#search-cards').addEventListener('input', () => applyFilters());
  $$('select[id^="filter-"]').forEach(el => el.addEventListener('change', () => applyFilters()));
  $('#clear-filters').addEventListener('click', () => {
    $('#search-cards').value = '';
    $$('select[id^="filter-"]').forEach(el => { el.value = ''; });
    applyFilters();
  });
  $('#likeBtn').addEventListener('click', () => advanceCard('right'));
  $('#dislikeBtn').addEventListener('click', () => advanceCard('left'));
  $('#undo-btn').addEventListener('click', undoDecision);
  document.addEventListener('keydown', event => {
    const tag = event.target?.tagName;
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(tag) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); advanceCard('left'); }
    if (event.key === 'ArrowRight') { event.preventDefault(); advanceCard('right'); }
  });
  applyFilters();
}

function favoriteTile(item) {
  const type = itemType();
  return `<div class="col-12 col-sm-6 col-lg-4"><article class="favorite-card h-100">
    <a class="favorite-photo" href="${escapeHtml(detailHref(type, item.id))}"><img loading="lazy" src="${escapeHtml(safeImage(item.image))}" alt="${type === 'animal' ? 'Fotografía' : 'Avatar de ejemplo'} de ${escapeHtml(item.name)}"></a>
    <div class="favorite-body"><h3 class="h6 mb-1">${escapeHtml(item.name)}</h3><p class="text-muted small mb-3">${escapeHtml(item.age)}${type === 'person' ? ' años' : ''} · ${escapeHtml(item.location)}</p>
    <div class="d-flex gap-2 flex-wrap"><a class="btn btn-outline-primary btn-sm" href="${escapeHtml(detailHref(type, item.id))}">Ver perfil</a><button type="button" class="btn btn-outline-danger btn-sm" data-remove-favorite="${escapeHtml(item.id)}" aria-label="Quitar a ${escapeHtml(item.name)} de favoritos">Quitar ♥</button></div></div></article></div>`;
}
function renderProfile() {
  readDecisions();
  const total = dataset().length;
  const reviewed = new Set([...state.liked, ...state.disliked]).size;
  $('#profile-summary').innerHTML = `<div class="profile-info"><span class="avatar-circle">${escapeHtml(state.currentUser.username.slice(0,1).toUpperCase())}</span><div><h2 class="h5 mb-1">${escapeHtml(state.currentUser.username)}</h2><p class="small text-muted mb-0">${state.currentUser.role === 'center' ? 'Cuenta de protectora' : 'Cuenta de adoptante'} · ${state.currentUser.demo ? 'Demostración' : 'Cuenta local'}</p></div></div><div class="profile-stats"><span><strong>${state.liked.length}</strong> favoritos</span><span><strong>${reviewed}</strong> revisados</span><span><strong>${Math.max(0,total-reviewed)}</strong> pendientes</span></div>`;
  const liked = state.liked.map(id => dataset().find(item => item.id === id)).filter(Boolean);
  $('#profile-section-title').textContent = `${state.currentUser.role === 'center' ? 'Personas guardadas' : 'Animales guardados'} (${liked.length})`;
  $('#profile-content').innerHTML = liked.length ? liked.map(favoriteTile).join('') : `<div class="col-12"><div class="empty-state"><div class="empty-emoji">♡</div><h3 class="h5">Aún no tienes favoritos</h3><p class="text-muted">Da un like a un perfil para guardarlo aquí.</p><a class="btn btn-primary" href="index.html">Explorar perfiles</a></div></div>`;
}
function bindProfile() {
  readDecisions();
  renderProfile();
  $('#profile-content').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-favorite]');
    if (!button) return;
    state.liked = state.liked.filter(id => id !== button.dataset.removeFavorite);
    saveDecisions();
    renderProfile();
    showMessage('Favorito eliminado. Su perfil volverá a estar disponible al explorar.', 'success');
  });
  $('#reset-preferences')?.addEventListener('click', () => {
    if (!confirm('¿Seguro que quieres borrar los favoritos y descartes de esta cuenta?')) return;
    state.liked = [];
    state.disliked = [];
    saveDecisions();
    renderProfile();
    showMessage('Has reiniciado las preferencias de esta cuenta.', 'success');
  });
}
function renderDetail() {
  const query = new URLSearchParams(location.search);
  const type = query.get('type');
  const id = query.get('id');
  const item = getItem(type, id);
  if (!item) {
    $('#detail-content').innerHTML = '<div class="empty-state"><h2 class="h5">Este perfil no existe.</h2><a href="index.html" class="btn btn-primary">Volver a explorar</a></div>';
    return;
  }
  $('#detail-title').textContent = type === 'animal' ? 'Perfil del animal' : type === 'center' ? 'Perfil de la protectora' : 'Perfil del adoptante';
  const photo = type !== 'center' ? `<div class="col-lg-5"><img class="detail-photo" src="${escapeHtml(safeImage(item.image))}" alt="${type === 'animal' ? 'Fotografía' : 'Avatar de ejemplo'} de ${escapeHtml(item.name)}"></div>` : '';
  let more = '';
  if (type === 'animal') {
    const center = getCenter(item.centerId);
    more = `<p class="mb-1"><strong>Protectora:</strong> <a href="${escapeHtml(detailHref('center', item.centerId))}">${escapeHtml(center?.name || item.centerName)}</a></p>
      <p class="mb-1"><strong>Vacunas:</strong> ${escapeHtml(item.vaccines?.length ? item.vaccines.join(', ') : 'Sin información')}</p>
      <p class="mb-3"><strong>Esterilizado:</strong> ${item.sterilized ? 'Sí' : 'No'}</p>
      <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-outline-primary" id="detail-like" data-id="${escapeHtml(item.id)}">Guardar en favoritos ♥</button><a class="btn btn-primary" href="messages.html?contact=${encodeURIComponent(item.centerId)}&animal=${encodeURIComponent(item.id)}">Consultar a la protectora (demo)</a></div>`;
  } else if (type === 'center') {
    const list = state.animals.filter(a => a.centerId === item.id);
    more = `<p><strong>Valoración de ejemplo:</strong> ${escapeHtml(item.rating)} / 5 · ${escapeHtml(item.reviews)} reseñas ficticias</p><p><strong>Animales asociados:</strong> ${list.length}</p>
      <a class="btn btn-primary mb-4" href="messages.html?contact=${encodeURIComponent(item.id)}">Escribir consulta (demo)</a><h3 class="h6">Animales del centro</h3>
      <div class="row g-2">${list.map(a => `<div class="col-sm-6"><a class="small-profile-link" href="${escapeHtml(detailHref('animal', a.id))}"><img src="${escapeHtml(safeImage(a.image))}" alt=""><span>${escapeHtml(a.name)} · ${escapeHtml(a.age)}</span></a></div>`).join('')}</div>`;
  } else {
    more = '<p class="text-muted small mb-0">Este perfil es ficticio y se utiliza para mostrar el funcionamiento del rol protectora.</p>';
  }
  $('#detail-content').innerHTML = `<div class="row g-4 align-items-start">${photo}<div class="col-lg-${type === 'center' ? '12' : '7'}"><div class="detail-panel"><span class="eyebrow">FICHA DE DEMOSTRACIÓN</span><h2 class="h2 mt-2">${escapeHtml(item.name)}</h2><p class="text-muted">${escapeHtml(type === 'center' ? item.location : `${item.age}${type === 'person' ? ' años' : ''} · ${item.location}`)}</p><p>${escapeHtml(item.description)}</p>${more}</div></div></div>`;
}
function bindDetail() {
  renderDetail();
  $('#back-btn')?.addEventListener('click', () => { location.href = 'index.html'; });
  const likeButton = $('#detail-like');
  if (likeButton) {
    readDecisions();
    const id = likeButton.dataset.id;
    likeButton.textContent = state.liked.includes(id) ? 'Guardado en favoritos ♥' : 'Guardar en favoritos ♥';
    likeButton.addEventListener('click', () => {
      if (!state.liked.includes(id)) {
        state.disliked = state.disliked.filter(value => value !== id);
        state.liked.push(id);
        saveDecisions();
      }
      likeButton.textContent = 'Guardado en favoritos ♥';
      showMessage('Perfil guardado en tus favoritos.', 'success');
    });
  }
}

function allContacts() {
  if (state.currentUser.role === 'user') return state.centers.map(c => ({ id: c.id, name: c.name, location: c.location, type: 'center' }));
  return state.people.map(p => ({ id: p.id, name: p.name, location: p.location, type: 'person' }));
}
function getMessages() {
  const list = readJson(getKey('messages'), []);
  return Array.isArray(list) ? list.filter(entry => typeof entry?.body === 'string' && typeof entry?.recipientId === 'string') : [];
}
function renderContacts(term = '') {
  const contacts = allContacts().filter(item => normalizeText(item.name).includes(normalizeText(term)) || normalizeText(item.location).includes(normalizeText(term)));
  $('#contacts-list').innerHTML = contacts.length ? contacts.map(item => `<button type="button" class="list-group-item list-group-item-action contact-item ${state.currentContact?.id === item.id ? 'active-contact' : ''}" data-contact="${escapeHtml(item.id)}"><span class="contact-avatar">${escapeHtml(item.name[0])}</span><span><strong>${escapeHtml(item.name)}</strong><small>📍 ${escapeHtml(item.location)}</small></span><span class="contact-arrow" aria-hidden="true">›</span></button>`).join('') : '<p class="text-muted mb-0 p-3">No hay contactos con ese nombre o ciudad.</p>';
}
function selectContact(id) {
  const contact = allContacts().find(c => c.id === id);
  if (!contact) return;
  state.currentContact = contact;
  $('#message-form').classList.remove('d-none');
  $('#no-contact').classList.add('d-none');
  $('#contact-name').textContent = contact.name;
  $('#message-recipient').value = contact.id;
  $('#message-status').textContent = '';
  renderContacts($('#search-contacts').value);
}
function renderMessages() {
  const messages = getMessages().slice().reverse();
  $('#message-list').innerHTML = messages.length ? messages.map(m => `<div class="col-md-6"><article class="saved-message h-100"><div class="d-flex justify-content-between gap-2"><strong>Para: ${escapeHtml(m.recipientName)}</strong><span class="demo-tag small-tag">DEMO</span></div><p class="small text-muted my-2">${escapeHtml(new Date(m.sentAt).toLocaleString('es-ES'))}</p><p class="message-body mb-0">${escapeHtml(m.body)}</p></article></div>`).join('') : '<div class="col-12"><p class="text-muted">Todavía no has guardado ninguna consulta.</p></div>';
  $('#clear-messages').disabled = !messages.length;
}
function bindMessages() {
  readDecisions();
  $('#search-contacts').addEventListener('input', e => renderContacts(e.target.value));
  $('#contacts-list').addEventListener('click', e => {
    const button = e.target.closest('[data-contact]');
    if (button) selectContact(button.dataset.contact);
  });
  $('#message-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!state.currentContact) return;
    const body = $('#message-text').value.trim();
    if (!body || body.length > 800) { $('#message-status').textContent = 'Introduce un mensaje de hasta 800 caracteres.'; return; }
    const messages = getMessages();
    messages.push({ id: crypto.randomUUID?.() || String(Date.now()), recipientId: state.currentContact.id,
      recipientName: state.currentContact.name, body, sentAt: new Date().toISOString() });
    localStorage.setItem(getKey('messages'), JSON.stringify(messages));
    $('#message-form').reset();
    $('#message-recipient').value = state.currentContact.id;
    $('#message-status').textContent = 'Consulta guardada en este navegador. No se ha enviado a ninguna persona o centro.';
    renderMessages();
  });
  $('#clear-messages').addEventListener('click', () => {
    if (!confirm('¿Borrar todas tus consultas simuladas guardadas en este navegador?')) return;
    localStorage.removeItem(getKey('messages'));
    renderMessages();
    $('#message-status').textContent = 'Se han borrado tus consultas locales.';
  });
  renderContacts();
  renderMessages();
  const preselected = new URLSearchParams(location.search).get('contact');
  if (preselected) selectContact(preselected);
  const animalId = new URLSearchParams(location.search).get('animal');
  const animal = state.animals.find(item => item.id === animalId);
  if (animal && state.currentContact?.id === animal.centerId) {
    $('#message-text').value = `Hola, me gustaría recibir más información sobre ${animal.name}.`;
  }
}

async function initialize() {
  const page = document.body.dataset.page;
  if (!['login','registration'].includes(page) && !requireSession()) return;
  try {
    await loadData();
  } catch (error) {
    console.error(error);
    const message = 'No se pudieron cargar los datos. Abre la web mediante un servidor local o comprueba los archivos publicados.';
    showMessage(message, 'danger', page === 'login' ? 'login-error' : page === 'registration' ? 'registration-error' : 'page-notice');
    return;
  }
  if (page === 'login') { bindLogin(); return; }
  if (page === 'registration') { bindRegistration(); return; }
  updateHeader();
  if (page === 'index') bindMainPage();
  else if (page === 'profile') bindProfile();
  else if (page === 'detail') bindDetail();
  else if (page === 'messages') bindMessages();
}

document.addEventListener('DOMContentLoaded', initialize);
