import { renderAuthLinks } from './auth.js';
import { $, initNav } from './ui.js';

initNav();
$('year').textContent = new Date().getFullYear();
renderAuthLinks($('authLinks'));
