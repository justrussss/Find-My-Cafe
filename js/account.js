import { supabase } from './supabaseClient.js';
import { requireUser, getProfile, renderAuthLinks } from './auth.js';
import { startEnrollment, verifyCode, removeFactor, verifiedFactors } from './mfa.js';
import { $, escapeHTML, handleForm, showMessage, initNav } from './ui.js';

initNav();
const message = $('message');
let user, profile, pendingFactor = null;

async function renderFactors() {
  const factors = await verifiedFactors();
  $('mfaStatus').textContent = factors.length ? '2FA is ON.' : '2FA is OFF.';
  $('mfaReminder').hidden = factors.length > 0;
  $('addFactor').textContent = factors.length ? 'Add a backup authenticator' : 'Enable two-factor authentication';
  $('factorList').replaceChildren(...factors.map(factor => {
    const item = document.createElement('li');
    item.innerHTML = `<span>${escapeHTML(factor.friendly_name || 'Authenticator')}</span>
      <button type="button" class="btn btn-outline">Remove</button>`;
    item.querySelector('button').addEventListener('click', async () => {
      if (!confirm('Remove this authenticator?')) return;
      try {
        await removeFactor(factor.id);
        await supabase.auth.refreshSession();
        await renderFactors();
        showMessage(message, 'Authenticator removed.', 'success');
      } catch (error) { showMessage(message, error.message, 'error'); }
    });
    return item;
  }));
}

function closeEnrollment() {
  pendingFactor = null;
  $('enrollPanel').hidden = true;
  $('addFactor').hidden = false;
  $('qr').removeAttribute('src');
  $('secret').textContent = '';
  $('verifyForm').reset();
}

async function renderFavorites() {
  const { data, error } = await supabase.from('favorites').select('cafe_id').eq('user_id', user.id);
  if (error) throw error;
  if (!data.length) return;
  const result = await supabase.from('cafe_listing').select('name, barangay, type')
    .in('id', data.map(r => r.cafe_id)).order('name');
  if (result.error) throw result.error;
  $('favoriteList').innerHTML = result.data.map(cafe =>
    `<li><span>${escapeHTML(cafe.name)}</span><small>${escapeHTML(cafe.type)} · ${escapeHTML(cafe.barangay)}</small></li>`).join('');
}

async function start() {
  user = await requireUser('account.html');
  if (!user) return;
  profile = await getProfile(user.id);
  $('content').hidden = false;
  $('email').textContent = user.email;
  $('displayName').value = profile.display_name ?? '';

  handleForm($('profileForm'), message, async form => {
    const { error } = await supabase.from('profiles')
      .update({ display_name: form.get('displayName').trim() }).eq('id', user.id);
    if (error) throw error;
    await renderAuthLinks($('authLinks'));
    showMessage(message, 'Profile saved.', 'success');
  });

  handleForm($('passwordForm'), message, async form => {
    const { error } = await supabase.auth.updateUser({ password: form.get('password') });
    if (error) throw error;
    $('passwordForm').reset();
    showMessage(message, 'Password changed.', 'success');
  });

  $('addFactor').addEventListener('click', async () => {
    $('addFactor').disabled = true;
    try {
      const enrollment = await startEnrollment();
      pendingFactor = enrollment.factorId;
      $('qr').src = enrollment.qr;
      $('secret').textContent = enrollment.secret;
      $('enrollPanel').hidden = false;
      $('addFactor').hidden = true;
      $('code').focus();
    } catch (error) {
      showMessage(message, error.message, 'error');
    } finally {
      $('addFactor').disabled = false;
    }
  });

  $('cancelEnroll').addEventListener('click', async () => {
    const id = pendingFactor;
    closeEnrollment();
    if (id) await removeFactor(id).catch(error => console.error(error));
  });

  handleForm($('verifyForm'), message, async form => {
    await verifyCode(pendingFactor, form.get('code'));
    closeEnrollment();
    await renderFactors();
    showMessage(message, '2FA is enabled. Add a second authenticator as a backup in case you lose your phone.', 'success');
  });

  handleForm($('deleteForm'), message, async form => {
    if (form.get('confirm').trim() !== 'DELETE') throw new Error('Type DELETE in capital letters to confirm.');
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    // The account no longer exists, so only this browser's session needs clearing.
    await supabase.auth.signOut({ scope: 'local' });
    location.replace('index.html');
  });

  await renderAuthLinks($('authLinks'));
  await renderFactors();
  await renderFavorites();
}

if (!supabase) location.replace('login.html');
else start().catch(error => { console.error(error); showMessage(message, error.message, 'error'); });
