// Members-only directory: search, filters, cafe cards, details, favorites, reports and map.
import { supabase } from './supabaseClient.js';
import { requireUser, renderAuthLinks } from './auth.js';
import { createMap } from './map.js';
import { escapeHTML, $, initNav, showMessage } from './ui.js';

const searchInput = $('searchInput');
const barangayFilter = $('barangayFilter');
const typeFilter = $('typeFilter');
// The Favorites tab opens this page with ?favorites=1.
let favoritesOnly = new URLSearchParams(location.search).has('favorites');
const cafeGrid = $('cafeGrid');
const modalBackdrop = $('cafeModal');
const modalContent = $('modalContent');
const modalBox = modalBackdrop.querySelector('.modal');
const notice = $('dataNotice');
let lastFocusedElement = null;
let user = null;
let cafes = [];
let favorites = new Set();
let map = null;

function fillSelect(select, rows) {
  rows.forEach(row => select.add(new Option(row.name, row.name)));
}

function ratingLabel(cafe) {
  // Member reviews come first. Until a café has some, show its Google rating.
  if (cafe.rating === null) {
    return cafe.google_rating == null ? '☆ No ratings yet' : `★ ${Number(cafe.google_rating).toFixed(1)} / 5 on Google`;
  }
  const word = cafe.review_count === 1 ? 'review' : 'reviews';
  return `★ ${Number(cafe.rating).toFixed(1)} / 5 (${cafe.review_count} ${word})`;
}

function addressLabel(cafe) {
  return cafe.address || `Address to be added, ${cafe.barangay}, Las Piñas City`;
}

function checkedLabel(cafe) {
  if (!cafe.last_verified_at) return 'Details not yet checked';
  const date = new Date(`${cafe.last_verified_at}T00:00:00`);
  return `Details checked ${date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}`;
}

function amenity(value) {
  if (value === true) return 'Yes';
  return value === false ? 'No' : 'Not confirmed';
}

// Short line for cards: only what is confirmed.
function extras(cafe) {
  return [cafe.price_range, cafe.wifi && 'Wi-Fi', cafe.charging && 'Charging'].filter(Boolean).join(' · ');
}

function badge(cafe) {
  if (cafe.verified) return 'VERIFIED';
  return cafe.is_sample ? 'SAMPLE LISTING' : 'UNVERIFIED';
}

function createCafeCard(cafe) {
  const article = document.createElement('article');
  const saved = favorites.has(cafe.id);
  article.className = 'cafe-card';
  article.innerHTML = `
    <div class="cafe-image">
      ${cafe.image_url ? `<img src="${escapeHTML(cafe.image_url)}" alt="Illustrative coffee shop photo for ${escapeHTML(cafe.name)}" loading="lazy">` : ''}
      <span class="image-badge">${badge(cafe)}</span>
      <button type="button" class="favorite" data-favorite="${Number(cafe.id)}" aria-pressed="${saved}"
        aria-label="Favorite ${escapeHTML(cafe.name)}">${saved ? '♥' : '♡'}</button>
    </div>
    <div class="cafe-body">
      <span class="cafe-type">${escapeHTML(cafe.type)} · ${escapeHTML(cafe.barangay)}</span>
      <h3>${escapeHTML(cafe.name)}</h3>
      <div class="cafe-rating">${escapeHTML(ratingLabel(cafe))}</div>
      <p class="cafe-address">⌖ ${escapeHTML(addressLabel(cafe))}</p>
      <p class="cafe-hours">◷ ${escapeHTML(cafe.hours || 'Hours to be added')}</p>
      ${extras(cafe) ? `<p class="cafe-extras">${escapeHTML(extras(cafe))}</p>` : ''}
      <p class="cafe-desc">${escapeHTML(cafe.description)}</p>
      <p class="cafe-checked">${escapeHTML(checkedLabel(cafe))}</p>
      <button type="button" class="btn btn-primary view-details" data-id="${Number(cafe.id)}">View Details ↗︎</button>
    </div>`;
  article.querySelector('img')?.addEventListener('error', event => event.target.remove());
  return article;
}

function matchingCafes() {
  const search = searchInput.value.trim().toLocaleLowerCase();
  return cafes.filter(cafe =>
    [cafe.name, cafe.address, cafe.type, cafe.description].join(' ').toLocaleLowerCase().includes(search) &&
    (!barangayFilter.value || cafe.barangay === barangayFilter.value) &&
    (!typeFilter.value || cafe.type === typeFilter.value) &&
    (!favoritesOnly || favorites.has(cafe.id)) &&
    (!$('wifiOnly').checked || cafe.wifi === true) &&
    (!$('chargingOnly').checked || cafe.charging === true)
  );
}

function render() {
  const matches = matchingCafes();
  const barangay = barangayFilter.value;
  cafeGrid.replaceChildren(...matches.map(createCafeCard));
  $('emptyState').hidden = matches.length !== 0;
  const noFavorites = favoritesOnly && favorites.size === 0;
  $('resultsTitle').textContent = favoritesOnly ? 'Your favorite cafés' : 'Places to discover';
  $('emptyTitle').textContent = noFavorites ? 'No favorites yet' : 'No cafés found';
  $('emptyText').textContent = noFavorites
    ? 'Tap ♡ on a café card in Explore to save it here.'
    : 'Try a different café name, barangay, or café type.';
  $('resultCount').textContent = `${matches.length} ${matches.length === 1 ? 'café' : 'cafés'} found`;

  $('emptyClear').textContent = noFavorites ? 'Explore cafés' : 'Clear filters';

  const pinned = matches.filter(c => c.latitude != null).length;
  $('mapTitle').textContent = barangay || 'Las Piñas City';
  $('mapCount').textContent = `${pinned} of ${matches.length} shown as pins`;
  $('mapReset').hidden = !barangay;
  map?.setPins(matches);
}

function selectBarangay(name) {
  // A shorter list makes the page shorter, and the browser would jump to the footer.
  // If the visitor has scrolled into the results, keep the map where it is and show the list from its start.
  const split = document.querySelector('.split');
  const scrolledIn = split.getBoundingClientRect().top < 100;
  barangayFilter.value = name;
  map?.select(barangayFilter.value);
  render();
  if (scrolledIn) scrollTo({ top: split.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' });
}

// Explore and Favorites are the same page, so switching between them needs no reload.
function showTab(favoritesTab, addToHistory = true) {
  const href = favoritesTab ? 'explore.html?favorites=1' : 'explore.html';
  favoritesOnly = favoritesTab;
  if (addToHistory) history.pushState(null, '', href);
  $('authLinks').querySelectorAll('a.nav-link').forEach(link =>
    link.classList.toggle('active', link.getAttribute('href') === href));
  render();
  const top = favoritesTab ? document.querySelector('.results-bar').getBoundingClientRect().top + scrollY - 100 : 0;
  scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function clearFilters() {
  searchInput.value = '';
  typeFilter.value = '';
  $('wifiOnly').checked = false;
  $('chargingOnly').checked = false;
  selectBarangay('');
}

function openCafeDetails(id) {
  const cafe = cafes.find(item => item.id === id);
  if (!cafe) return;
  if (modalBackdrop.hidden) lastFocusedElement = document.activeElement;
  // Prefer the team's exact Google Maps link. Without one, search for the café by
  // name and address, so Google opens the café's own listing, not a bare pin.
  const query = [cafe.name, cafe.address || `${cafe.barangay}, Las Piñas City`].join(', ');
  const search = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  const mapsURL = cafe.maps_url?.startsWith('https://') ? cafe.maps_url : search;
  modalContent.innerHTML = `
    ${cafe.image_url ? `<img class="modal-photo" src="${escapeHTML(cafe.image_url)}" alt="Illustrative café photograph">` : ''}
    <div class="modal-inner">
      <span class="eyebrow">${badge(cafe)}</span>
      <h2 id="modalTitle">${escapeHTML(cafe.name)}</h2>
      <span class="cafe-type">${escapeHTML(cafe.type)} · ${escapeHTML(cafe.barangay)}</span>
      <div class="modal-details">
        <div class="modal-detail"><strong>Rating</strong><span>${escapeHTML(ratingLabel(cafe))}</span></div>
        <div class="modal-detail"><strong>Opening hours</strong><span>${escapeHTML(cafe.hours || 'To be added')}</span></div>
        <div class="modal-detail"><strong>Address</strong><span>${escapeHTML(addressLabel(cafe))}</span></div>
        <div class="modal-detail"><strong>Delivery</strong><span>${escapeHTML(cafe.delivery || 'Not specified')}</span></div>
        <div class="modal-detail"><strong>Price range</strong><span>${escapeHTML(cafe.price_range || 'Not listed')}</span></div>
        <div class="modal-detail"><strong>Wi-Fi</strong><span>${amenity(cafe.wifi)}</span></div>
        <div class="modal-detail"><strong>Charging stations</strong><span>${amenity(cafe.charging)}</span></div>
      </div>
      <p class="modal-description">${escapeHTML(cafe.description)}</p>
      <section class="modal-gallery" id="cafeGallery" aria-labelledby="galleryTitle" hidden>
        <h3 id="galleryTitle">Photos</h3>
        <div class="gallery-grid"></div>
      </section>
      <p class="data-note">${escapeHTML(checkedLabel(cafe))}. Please confirm with the café before visiting.</p>
      <div class="modal-actions">
        ${mapsURL ? `<a class="btn btn-primary" href="${escapeHTML(mapsURL)}" target="_blank" rel="noopener noreferrer">Open Google Maps ↗︎</a>` : '<button class="btn btn-outline" type="button" disabled>Map unavailable until address is added</button>'}
        <button class="btn btn-outline" id="reportToggle" type="button" aria-expanded="false" aria-controls="reportForm">Report wrong info</button>
        <button class="btn btn-outline" id="modalBack" type="button">Back to cafés</button>
      </div>
      <form class="form report-form" id="reportForm" hidden>
        <label class="field"><span>What is wrong? (5 to 500 characters)</span>
          <textarea id="reportText" minlength="5" maxlength="500" required></textarea></label>
        <button class="btn btn-primary" type="submit">Send report</button>
      </form>
      <p class="notice" id="reportMessage" role="status" hidden></p>
    </div>`;
  modalContent.querySelector('img')?.addEventListener('error', event => event.target.remove());
  modalContent.dataset.cafe = String(cafe.id);
  showGallery(cafe);
  modalBackdrop.hidden = false;
  document.body.classList.add('modal-open');
  modalBox.scrollTop = 0;
  modalBox.focus();
  $('modalBack').addEventListener('click', closeCafeDetails);
  $('reportToggle').addEventListener('click', event => {
    const form = $('reportForm');
    form.hidden = !form.hidden;
    event.target.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) $('reportText').focus();
  });
  $('reportForm').addEventListener('submit', event => sendReport(event, cafe.id));
}

async function sendReport(event, cafeId) {
  event.preventDefault();
  const form = event.target;
  const message = $('reportMessage');
  const button = form.querySelector('[type="submit"]');
  const text = $('reportText').value.trim();
  if (text.length < 5) { showMessage(message, 'Please write at least 5 characters.', 'error'); return; }
  button.disabled = true;
  const { error } = await supabase.from('cafe_reports').insert({ cafe_id: cafeId, user_id: user.id, message: text });
  button.disabled = false;
  if (error) {
    showMessage(message, error.code === '23505'
      ? 'You already have an open report for this café. Our team will review it.'
      : 'Your report could not be sent. Please try again later.', 'error');
    return;
  }
  form.hidden = true;
  showMessage(message, 'Thank you. Our team will check this café.', 'success');
}

// Photo gallery: every photo the team collected for a café, under its description.
// The list (data/cafe-photos.json) loads the first time a café is opened.
let photoList = null;
function loadPhotos() {
  photoList ??= fetch('data/cafe-photos.json')
    .then(response => { if (!response.ok) throw new Error(response.statusText); return response.json(); })
    .catch(error => { console.error('Photos are unavailable:', error.message); photoList = null; return {}; });
  return photoList;
}

async function showGallery(cafe) {
  const photos = (await loadPhotos())[`${cafe.name}|${cafe.barangay}`] ?? [];
  const section = $('cafeGallery');
  // Stop if the visitor closed this café or opened another while the list loaded.
  if (!section || modalContent.dataset.cafe !== String(cafe.id) || !photos.length) return;
  $('galleryTitle').textContent = `Photos (${photos.length})`;
  section.querySelector('.gallery-grid').innerHTML = photos.map((photo, index) => `
    <button type="button" class="gallery-thumb" data-photo="${index}" aria-label="Open photo ${index + 1} of ${photos.length}">
      <img src="${escapeHTML(photo.src)}" alt="" loading="lazy" width="${photo.w}" height="${photo.h}">
    </button>`).join('');
  section.hidden = false;
  section.addEventListener('click', event => {
    const thumb = event.target.closest('[data-photo]');
    if (thumb) openViewer(cafe, photos, Number(thumb.dataset.photo), thumb);
  });
}

// Full-screen photo viewer with previous / next, arrow keys, swipe and Esc.
const viewer = document.createElement('div');
viewer.className = 'photo-viewer';
viewer.hidden = true;
viewer.setAttribute('role', 'dialog');
viewer.setAttribute('aria-modal', 'true');
viewer.setAttribute('aria-label', 'Café photo');
viewer.innerHTML = `
  <button class="viewer-close" type="button" aria-label="Close photo">×</button>
  <button class="viewer-nav viewer-prev" type="button" aria-label="Previous photo">‹</button>
  <figure><img alt=""><figcaption aria-live="polite"></figcaption></figure>
  <button class="viewer-nav viewer-next" type="button" aria-label="Next photo">›</button>`;
document.body.append(viewer);
const viewerImage = viewer.querySelector('img');
let viewerPhotos = [], viewerIndex = 0, viewerCafe = null, viewerReturn = null;

function showPhoto(index) {
  viewerIndex = (index + viewerPhotos.length) % viewerPhotos.length;
  viewerImage.src = viewerPhotos[viewerIndex].src;
  viewerImage.alt = `${viewerCafe.name}, photo ${viewerIndex + 1}`;
  viewer.querySelector('figcaption').textContent = `${viewerCafe.name} · ${viewerIndex + 1} of ${viewerPhotos.length}`;
}

function openViewer(cafe, photos, index, from) {
  viewerCafe = cafe;
  viewerPhotos = photos;
  viewerReturn = from;
  viewer.querySelectorAll('.viewer-nav').forEach(button => { button.hidden = photos.length < 2; });
  showPhoto(index);
  viewer.hidden = false;
  viewer.querySelector('.viewer-close').focus();
}

function closeViewer() {
  if (viewer.hidden) return;
  viewer.hidden = true;
  viewerImage.removeAttribute('src');
  viewerReturn?.focus();
}

viewer.addEventListener('click', event => {
  if (event.target.closest('.viewer-prev')) showPhoto(viewerIndex - 1);
  else if (event.target.closest('.viewer-next')) showPhoto(viewerIndex + 1);
  else if (event.target.closest('.viewer-close') || event.target === viewer) closeViewer();
});
let touchStartX = null;
viewer.addEventListener('touchstart', event => { touchStartX = event.touches[0].clientX; }, { passive: true });
viewer.addEventListener('touchend', event => {
  if (touchStartX === null || viewerPhotos.length < 2) return;
  const moved = event.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(moved) > 50) showPhoto(viewerIndex + (moved < 0 ? 1 : -1));
});

function closeCafeDetails() {
  closeViewer();
  modalBackdrop.hidden = true;
  document.body.classList.remove('modal-open');
  modalContent.replaceChildren();
  lastFocusedElement?.focus();
}

async function toggleFavorite(id) {
  const saved = favorites.has(id);
  const { error } = saved
    ? await supabase.from('favorites').delete().match({ user_id: user.id, cafe_id: id })
    : await supabase.from('favorites').insert({ user_id: user.id, cafe_id: id });
  if (error) {
    showMessage(notice, 'Could not update favorites. Please log in again.', 'error');
    return;
  }
  favorites[saved ? 'delete' : 'add'](id);
  render();
  (cafeGrid.querySelector(`[data-favorite="${id}"]`) ?? searchInput).focus();
}

function bindControls() {
  searchInput.addEventListener('input', render);
  typeFilter.addEventListener('change', render);
  $('wifiOnly').addEventListener('change', render);
  $('chargingOnly').addEventListener('change', render);
  barangayFilter.addEventListener('change', () => selectBarangay(barangayFilter.value));
  $('clearFilters').addEventListener('click', clearFilters);
  $('emptyClear').addEventListener('click', () => {
    if (favoritesOnly && favorites.size === 0) showTab(false);
    else clearFilters();
  });
  $('mapReset').addEventListener('click', () => selectBarangay(''));
  $('authLinks').addEventListener('click', event => {
    const link = event.target.closest('a[href^="explore.html"]');
    // Ctrl/Cmd/Shift-clicks still open a new tab or window as usual.
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showTab(link.getAttribute('href').includes('favorites'));
  });
  addEventListener('popstate', () => showTab(new URLSearchParams(location.search).has('favorites'), false));
  cafeGrid.addEventListener('click', event => {
    const heart = event.target.closest('[data-favorite]');
    if (heart) { toggleFavorite(Number(heart.dataset.favorite)); return; }
    const button = event.target.closest('.view-details');
    if (button) openCafeDetails(Number(button.dataset.id));
  });
  $('closeModal').addEventListener('click', closeCafeDetails);
  modalBackdrop.addEventListener('click', event => {
    if (event.target === modalBackdrop) closeCafeDetails();
  });
  document.addEventListener('keydown', event => {
    if (!viewer.hidden) {
      // The photo viewer sits on top of the café details: it takes the keys first.
      if (event.key === 'Escape') closeViewer();
      else if (event.key === 'ArrowLeft' && viewerPhotos.length > 1) showPhoto(viewerIndex - 1);
      else if (event.key === 'ArrowRight' && viewerPhotos.length > 1) showPhoto(viewerIndex + 1);
      else if (event.key === 'Tab') {
        const buttons = [...viewer.querySelectorAll('button')].filter(button => !button.hidden);
        const at = buttons.indexOf(document.activeElement);
        event.preventDefault();
        buttons.at((at + (event.shiftKey ? -1 : 1)) % buttons.length).focus();
      }
      return;
    }
    if (modalBackdrop.hidden) return;
    if (event.key === 'Escape') closeCafeDetails();
    if (event.key !== 'Tab') return;
    // Keep keyboard focus inside the popup.
    const focusable = [...modalBox.querySelectorAll('button:not(:disabled), a[href], textarea')]
      .filter(element => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === modalBox)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });
}

// "Suggest a café": members send cafés that are not listed yet. The team reviews them.
const sameName = text => text.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLocaleLowerCase();

async function sendSuggestion(event) {
  event.preventDefault();
  const form = event.target;
  const message = $('suggestMessage');
  const button = form.querySelector('[type="submit"]');
  const name = $('suggestName').value.trim();
  const barangayId = Number($('suggestBarangay').value);
  const address = $('suggestAddress').value.trim();
  const mapsUrl = $('suggestMaps').value.trim();
  const reason = $('suggestReason').value.trim();

  if (name.length < 2) { showMessage(message, 'Please enter the café name.', 'error'); $('suggestName').focus(); return; }
  if (!barangayId) { showMessage(message, 'Please choose the barangay.', 'error'); $('suggestBarangay').focus(); return; }
  if (mapsUrl && !mapsUrl.startsWith('https://')) {
    showMessage(message, 'The Google Maps link should start with https://', 'error'); $('suggestMaps').focus(); return;
  }
  // Already listed? Point the member to it instead of sending a duplicate.
  const listed = cafes.find(cafe => sameName(cafe.name) === sameName(name));
  if (listed) {
    showMessage(message, `${listed.name} (${listed.barangay}) is already in the directory. Search for it above.`, 'error');
    return;
  }

  button.disabled = true;
  const { error } = await supabase.from('cafe_suggestions').insert({
    user_id: user.id, name, barangay_id: barangayId, address, maps_url: mapsUrl, reason
  });
  button.disabled = false;
  if (error) {
    console.error(error);
    showMessage(message, error.code === '42501'
      ? 'You have 5 suggestions waiting for review. Please wait until our team checks them.'
      : 'Your suggestion could not be sent. Please try again later.', 'error');
    return;
  }
  form.reset();
  showMessage(message, `Thank you! We will check ${name} and add it if the details are confirmed.`, 'success');
}

async function rows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function loadData() {
  showMessage(notice, '');
  $('retry').hidden = true;
  $('resultCount').textContent = 'Loading cafés…';
  try {
    const [listing, barangays, types, saved] = await Promise.all([
      rows(supabase.from('cafe_listing').select('*').order('name')),
      rows(supabase.from('barangays').select('id, name').order('name')),
      rows(supabase.from('cafe_types').select('name').order('id')),
      rows(supabase.from('favorites').select('cafe_id').eq('user_id', user.id))
    ]);
    cafes = listing;
    favorites = new Set(saved.map(row => row.cafe_id));
    barangayFilter.length = 1;
    typeFilter.length = 1;
    fillSelect(barangayFilter, barangays);
    const suggestBarangay = $('suggestBarangay');
    suggestBarangay.length = 1;
    barangays.forEach(row => suggestBarangay.add(new Option(row.name, row.id)));
    // Show the café types in a fixed order. Any other type goes at the end.
    const order = ['Aesthetic Café', 'Internet Café', 'Study/Work Café', 'Themed Café', 'Grab and Go Café'];
    const rank = name => (order.indexOf(name) + order.length + 1) % (order.length + 1);
    fillSelect(typeFilter, types.sort((a, b) => rank(a.name) - rank(b.name)));

    const params = new URLSearchParams(location.search);
    barangayFilter.value = params.get('barangay') ?? '';
    if (barangayFilter.selectedIndex < 0) barangayFilter.value = '';
    map?.select(barangayFilter.value);
    render();
    // The Favorites tab jumps straight to the saved cafés.
    if (favoritesOnly) document.querySelector('.results-bar').scrollIntoView();
  } catch (error) {
    console.error(error);
    $('resultCount').textContent = '';
    $('retry').hidden = false;
    showMessage(notice, 'Cafés could not be loaded. Check your internet connection, then try again.', 'error');
  }
}

async function start() {
  user = await requireUser(`explore.html${location.search}`);
  if (!user) return;
  $('content').hidden = false;
  bindControls();
  $('retry').addEventListener('click', loadData);
  $('suggestForm').addEventListener('submit', sendSuggestion);
  renderAuthLinks($('authLinks')).catch(error => console.error(error));

  createMap($('cityMap'), { onSelect: selectBarangay, onPinClick: openCafeDetails })
    .then(created => {
      map = created;
      map.select(barangayFilter.value);
      map.setPins(matchingCafes());
    })
    .catch(error => {
      console.error(error);
      showMessage($('mapError'), 'The map could not load. The café list and filters still work.', 'error');
    });
  await loadData();
}

initNav();
$('year').textContent = new Date().getFullYear();
if (!supabase) location.replace('login.html');
else start().catch(error => { console.error(error); showMessage($('pageError'), error.message, 'error'); });
