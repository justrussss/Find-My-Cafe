import { supabase } from './supabaseClient.js';
import { needsSecondFactor } from './mfa.js';

const PAGES = ['index.html', 'explore.html', 'account.html', 'reset-password.html'];

// Only allow redirects to our own pages (prevents open redirects).
// A query such as explore.html?barangay=Pilar is kept.
export function safeNext(value, fallback = 'explore.html') {
  return PAGES.includes(String(value ?? '').split('?')[0]) ? value : fallback;
}

export async function getUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export async function getProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('display_name').eq('id', userId).single();
  if (error) throw error;
  return data;
}

// Page guard. This is for user experience; the real protection is Row Level Security.
export async function requireUser(page) {
  const login = `login.html?next=${encodeURIComponent(page)}`;
  const user = await getUser();
  if (!user || await needsSecondFactor()) { location.replace(login); return null; }
  return user;
}

export async function signOut() {
  await supabase.auth.signOut();
  location.href = 'index.html';
}

// Navigation links that depend on whether someone is signed in.
export async function renderAuthLinks(container) {
  const guest = '<a class="nav-link nav-cta" href="login.html">Log in</a>';
  let user = null;
  try {
    user = await getUser();
    if (user && await needsSecondFactor()) user = null;
  } catch (error) { console.error(error); }
  document.body.classList.toggle('signed-in', Boolean(user));
  if (!user) { container.innerHTML = guest; return; }

  let page = location.pathname.split('/').pop();
  if (page === 'explore.html' && new URLSearchParams(location.search).has('favorites')) page += '?favorites=1';
  const link = (href, text) => `<a class="nav-link${page === href ? ' active' : ''}" href="${href}">${text}</a>`;
  container.innerHTML = `
    ${link('explore.html', 'Explore')}
    ${link('explore.html?favorites=1', 'Favorites')}
    ${link('account.html', 'Account')}
    <button type="button" class="nav-link nav-cta" data-signout>Log out</button>`;
  container.querySelector('[data-signout]').addEventListener('click', signOut);
}
