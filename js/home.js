// Public homepage: overview, barangay map and FAQs. No cafe data is loaded here.
import { supabase } from './supabaseClient.js';
import { getUser, renderAuthLinks } from './auth.js';
import { needsSecondFactor } from './mfa.js';
import { createMap, loadShapes } from './map.js';
import { $, escapeHTML, initNav, showMessage } from './ui.js';

initNav();
$('year').textContent = new Date().getFullYear();

// Highlight the menu option for the section on screen.
const menu = [...document.querySelectorAll('.nav-links > .nav-link')];
function markSection() {
  const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const passed = menu.filter(link => $(link.hash.slice(1)).getBoundingClientRect().top <= 140);
  const current = atBottom ? menu.at(-1) : passed.at(-1) ?? menu[0];
  menu.forEach(link => link.classList.toggle('active', link === current));
}
addEventListener('scroll', markSection, { passive: true });

// Keep one FAQ answer open at a time.
document.querySelectorAll('.faq-list details').forEach(detail => {
  detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    document.querySelectorAll('.faq-list details').forEach(other => {
      if (other !== detail) other.open = false;
    });
  });
});

let signedIn = false;
let counts = new Map();
let names = [];
let selected = '';
let map = null;

function countLabel(name) {
  if (!counts.has(name)) return '';
  const count = counts.get(name);
  return `${count} ${count === 1 ? 'café' : 'cafés'}`;
}

function renderList() {
  const search = $('barangaySearch').value.trim().toLocaleLowerCase();
  const matches = names.filter(name => name.toLocaleLowerCase().includes(search));
  $('barangayList').replaceChildren(...matches.map(name => {
    const item = document.createElement('li');
    item.innerHTML = `<button type="button" class="location-button${name === selected ? ' selected' : ''}"
      data-barangay="${escapeHTML(name)}" aria-pressed="${name === selected}">
      <span>${escapeHTML(name)}</span><span class="location-count">${escapeHTML(countLabel(name))}</span></button>`;
    return item;
  }));
  $('barangayNone').hidden = matches.length > 0;
}

function renderInfo() {
  const count = countLabel(selected);
  $('mapTitle').textContent = selected || 'Las Piñas City';
  $('mapCount').textContent = selected ? count : 'Pick a barangay from the list or the map.';
  $('mapReset').hidden = !selected;
  const action = $('mapAction');
  action.hidden = !selected;
  const target = `explore.html?barangay=${encodeURIComponent(selected)}`;
  action.href = signedIn ? target : `login.html?next=${encodeURIComponent(target)}`;
  action.textContent = signedIn ? 'See cafés ↗' : 'Log in to see cafés ↗';
}

function select(name) {
  selected = name;
  document.querySelectorAll('.location-button').forEach(button => {
    const active = button.dataset.barangay === name;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  map?.select(name);
  renderInfo();
}

async function loadMap() {
  try {
    const floating = matchMedia('(min-width: 721px)').matches;
    map = await createMap($('cityMap'), { onSelect: select, bottomSpace: floating ? 92 : 0 });
    map.select(selected);
  } catch (error) {
    console.error(error);
    showMessage($('mapError'), 'The map could not load. You can still pick a barangay from the list.', 'error');
  }
}

$('barangaySearch').addEventListener('input', renderList);
$('barangayList').addEventListener('click', event => {
  const button = event.target.closest('[data-barangay]');
  if (button) select(button.dataset.barangay);
});
$('mapReset').addEventListener('click', () => select(''));

// Load the map only when the visitor gets near it.
new IntersectionObserver((entries, observer) => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  observer.disconnect();
  loadMap();
}, { rootMargin: '400px' }).observe($('cityMap'));

loadShapes()
  .then(shapes => { names = shapes.features.map(f => f.properties.name); renderList(); })
  .catch(error => {
    console.error(error);
    showMessage($('mapError'), 'The barangay list could not load. Refresh the page to try again.', 'error');
  });
renderInfo();

await renderAuthLinks($('authLinks'));

if (supabase) {
  try {
    signedIn = Boolean(await getUser()) && !await needsSecondFactor();
    if (signedIn) {
      $('heroCta').href = 'explore.html';
      $('heroCta').firstChild.textContent = 'Go to Explore ';
      document.querySelectorAll('[data-guest]').forEach(el => { el.hidden = true; });
      renderInfo();
    }
    const { data, error } = await supabase.rpc('barangay_cafe_counts');
    if (error) throw error;
    counts = new Map(data.map(row => [row.barangay, row.cafes]));
    renderList();
    renderInfo();
  } catch (error) {
    console.error('Café counts are unavailable:', error.message);
  }
}
