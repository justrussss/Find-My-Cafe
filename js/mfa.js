// Two-factor authentication (authenticator app / TOTP) using Supabase Auth.
import { supabase } from './supabaseClient.js';

async function assurance() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data;
}

export async function needsSecondFactor() {
  const { currentLevel, nextLevel } = await assurance();
  return nextLevel === 'aal2' && currentLevel !== 'aal2';
}

async function allFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data.all;
}

export async function verifiedFactors() {
  return (await allFactors()).filter(f => f.factor_type === 'totp' && f.status === 'verified');
}

export async function startEnrollment() {
  // Remove half-finished enrollments so they don't pile up.
  for (const factor of (await allFactors()).filter(f => f.status === 'unverified')) {
    await removeFactor(factor.id);
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`
  });
  if (error) throw error;
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyCode(factorId, code) {
  const clean = String(code).replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) throw new Error('Enter the 6-digit code from your authenticator app.');
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: clean });
  if (error) throw error;
}

export async function removeFactor(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}
