// Shared helpers.
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export const $ = id => document.getElementById(id);

export function showMessage(element, text, kind = 'info') {
  element.textContent = text;
  element.className = `notice ${kind}`;
  element.hidden = !text;
}

// Runs a form handler with the submit button disabled, showing any error.
export function handleForm(form, message, handler) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    showMessage(message, '');
    try {
      await handler(new FormData(form));
    } catch (error) {
      showMessage(message, error.message || 'Something went wrong.', 'error');
    } finally {
      button.disabled = false;
    }
  });
}

export function initNav() {
  const menuToggle = $('menuToggle');
  const navLinks = $('navLinks');
  const setOpen = open => {
    navLinks.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menuToggle.textContent = open ? '×' : '☰';
  };
  menuToggle.addEventListener('click', () => setOpen(!navLinks.classList.contains('open')));
  navLinks.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    setOpen(false);
    if (link.hash) {
      navLinks.querySelectorAll('.nav-link').forEach(item => item.classList.toggle('active', item === link));
    }
  });
}
