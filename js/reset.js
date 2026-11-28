import { supabase } from './supabaseClient.js';
import { getUser } from './auth.js';
import { needsSecondFactor } from './mfa.js';
import { $, handleForm, showMessage, initNav } from './ui.js';

initNav();
document.getElementById('year').textContent = new Date().getFullYear();
const message = $('message');

async function start() {
  if (!await getUser()) {
    showMessage(message, 'This reset link is invalid or has expired. Request a new one from the login page.', 'error');
    return;
  }
  // Accounts with 2FA must enter a code before changing the password.
  if (await needsSecondFactor()) {
    location.replace('login.html?next=reset-password.html');
    return;
  }
  $('resetForm').hidden = false;
  handleForm($('resetForm'), message, async form => {
    if (form.get('password') !== form.get('confirm')) throw new Error('The passwords do not match.');
    const { error } = await supabase.auth.updateUser({ password: form.get('password') });
    if (error) throw error;
    $('resetForm').hidden = true;
    showMessage(message, 'Password updated. You can now use your account.', 'success');
  });
}

if (!supabase) location.replace('login.html');
else start().catch(error => { console.error(error); showMessage(message, error.message, 'error'); });
