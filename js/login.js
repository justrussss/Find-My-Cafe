import { supabase } from './supabaseClient.js';
import { safeNext, getUser, signOut } from './auth.js';
import { needsSecondFactor, verifiedFactors, verifyCode } from './mfa.js';
import { showCaptcha, captchaToken, resetCaptcha } from './captcha.js';
import { $, handleForm, showMessage, initNav } from './ui.js';

initNav();
const message = $('message');
const params = new URLSearchParams(location.search);
const next = safeNext(params.get('next'));
const views = ['signinForm', 'signupForm', 'forgotForm', 'mfaForm'];
let failures = 0;
let lockedUntil = 0;

const headings = {
  signinForm: ['Welcome back', 'Sign in to explore cafés near you.'],
  signupForm: ['Create your account', 'Join to search cafés, view the map, and save favorites.'],
  forgotForm: ['Reset your password', 'We will email you a link to set a new one.'],
  mfaForm: ['Two-step verification', 'Enter the code from your authenticator app.']
};

function showView(id) {
  views.forEach(view => { $(view).hidden = view !== id; });
  $('tabs').hidden = id !== 'signinForm' && id !== 'signupForm';
  $('tabs').querySelectorAll('button').forEach(tab =>
    tab.setAttribute('aria-pressed', String(tab.dataset.view === id)));
  [$('viewTitle').textContent, $('viewSub').textContent] = headings[id];
  showMessage(message, '');
  showCaptcha($(id)).catch(error => showMessage(message, error.message, 'error'));
}

// Runs an auth request with a fresh CAPTCHA token (when CAPTCHA is on).
async function withCaptcha(formId, request) {
  const form = $(formId);
  const token = captchaToken(form);
  try {
    return await request(token);
  } finally {
    resetCaptcha(form);
  }
}

async function continueAfterPassword() {
  if (!await needsSecondFactor()) { location.replace(next); return; }
  const factors = await verifiedFactors();
  $('factorSelect').replaceChildren(...factors.map(f => new Option(f.friendly_name || 'Authenticator', f.id)));
  $('factorField').hidden = factors.length < 2;
  showView('mfaForm');
  $('code').focus();
}

document.querySelectorAll('[data-view]').forEach(tab =>
  tab.addEventListener('click', () => showView(tab.dataset.view)));
$('year').textContent = new Date().getFullYear();
if (params.get('view') === 'signup') showView('signupForm');
else showCaptcha($('signinForm')).catch(error => showMessage(message, error.message, 'error'));

if (!supabase) {
  showMessage(message, 'Accounts are not available. Add your Supabase URL and anon key to js/config.js (see README.md), and check your internet connection.', 'error');
  document.querySelectorAll('input, select, [type="submit"]').forEach(el => { el.disabled = true; });
  // Keep the forms from reloading the page.
  document.querySelectorAll('form').forEach(form => form.addEventListener('submit', e => e.preventDefault()));
} else {
  handleForm($('signinForm'), message, async form => {
    const { error } = await withCaptcha('signinForm', captcha => supabase.auth.signInWithPassword({
      email: form.get('email'), password: form.get('password'), options: { captchaToken: captcha }
    }));
    if (error) throw error;
    await continueAfterPassword();
  });

  handleForm($('signupForm'), message, async form => {
    if (!form.has('privacy')) throw new Error('Please agree to the privacy notice to create an account.');
    const { data, error } = await withCaptcha('signupForm', captcha => supabase.auth.signUp({
      email: form.get('email'),
      password: form.get('password'),
      options: {
        data: { display_name: form.get('name').trim(), privacy_accepted: true },
        emailRedirectTo: new URL('login.html', location.href).href,
        captchaToken: captcha
      }
    }));
    if (error) throw error;
    if (data.session) { location.replace(next); return; }
    $('signupForm').reset();
    showMessage(message, 'Check your email and click the confirmation link, then sign in.', 'success');
  });

  handleForm($('forgotForm'), message, async form => {
    const { error } = await withCaptcha('forgotForm', captcha =>
      supabase.auth.resetPasswordForEmail(form.get('email'), {
        redirectTo: new URL('reset-password.html', location.href).href,
        captchaToken: captcha
      }));
    if (error) throw error;
    showMessage(message, 'If that email has an account, a reset link is on its way.', 'success');
  });

  handleForm($('mfaForm'), message, async form => {
    if (Date.now() < lockedUntil) throw new Error('Too many wrong codes. Wait 30 seconds, then try again.');
    try {
      await verifyCode($('factorSelect').value, form.get('code'));
    } catch (error) {
      $('code').value = '';
      if (++failures >= 5) {
        failures = 0;
        lockedUntil = Date.now() + 30000;
        throw new Error('Too many wrong codes. Wait 30 seconds, then try again.');
      }
      throw error;
    }
    location.replace(next);
  });

  $('cancelMfa').addEventListener('click', signOut);

  // Already signed in (including after an email confirmation link).
  try {
    if (await getUser()) await continueAfterPassword();
  } catch (error) {
    showMessage(message, error.message, 'error');
  }
}
