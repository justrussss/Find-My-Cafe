// Optional Cloudflare Turnstile CAPTCHA. Does nothing until a site key is set in config.js.
// Supabase checks the token on the server when CAPTCHA protection is enabled there.
import { TURNSTILE_SITE_KEY } from './config.js';

export const captchaEnabled = Boolean(TURNSTILE_SITE_KEY);

const widgets = new Map();
let loading = null;

function loadScript() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => window.turnstile.ready(resolve);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('The security check could not load. Check your connection and try again.'));
    };
    document.head.append(script);
  });
  return loading;
}

// Call when a form becomes visible; widgets cannot be drawn inside hidden forms.
export async function showCaptcha(form) {
  const box = form.querySelector('.captcha');
  if (!captchaEnabled || !box) return;
  await loadScript();
  if (!widgets.has(form.id)) widgets.set(form.id, window.turnstile.render(box, { sitekey: TURNSTILE_SITE_KEY }));
}

export function captchaToken(form) {
  if (!captchaEnabled) return undefined;
  const token = widgets.has(form.id) && window.turnstile.getResponse(widgets.get(form.id));
  if (!token) throw new Error('Please complete the security check.');
  return token;
}

// Tokens work only once.
export function resetCaptcha(form) {
  if (widgets.has(form.id)) window.turnstile.reset(widgets.get(form.id));
}
