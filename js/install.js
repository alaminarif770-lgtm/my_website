// Lets a visitor put the shop on the home screen (a web app: no file to download, updates by itself).
import { CONFIG } from './config.js?v=20261224213325';
import { $, esc } from './util.js?v=20261224213325';

const LATER = 'kk_install_later';
let offer = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const snoozed = () => { try { return Date.now() < Number(localStorage.getItem(LATER)); } catch { return false; } };
const close = () => { $('.a2hs')?.remove(); try { localStorage.setItem(LATER, String(Date.now() + 7 * 864e5)); } catch { /* private mode */ } };

function card(text, button) {
  if ($('.a2hs') || installed() || snoozed()) return;
  const el = document.createElement('div');
  el.className = 'a2hs';
  el.innerHTML = `<img src="img/icon-192.png" alt=""><p><strong>${esc(CONFIG.siteName)}</strong>${text}</p>
    ${button ? '<button class="btn small" type="button" data-install>Install</button>' : ''}<button class="a2hs-x" type="button" aria-label="Close">×</button>`;
  document.body.appendChild(el);
  el.querySelector('.a2hs-x').addEventListener('click', close);
  el.querySelector('[data-install]')?.addEventListener('click', async () => {
    const o = offer; offer = null;
    el.remove();
    if (!o) return;
    o.prompt();
    if ((await o.userChoice).outcome !== 'accepted') close();
  });
}

// Chrome, Edge and Samsung Internet say when the shop can be installed
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; card('Install the app for quicker shopping', true); });
addEventListener('appinstalled', () => $('.a2hs')?.remove());

export function initInstall() {
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  // iPhone and iPad have no install button, only the Share menu
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setTimeout(() => card('Tap Share, then "Add to Home Screen"', false), 3000);
}
