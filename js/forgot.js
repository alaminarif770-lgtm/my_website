import * as db from './db.js?v=20261224181302';
import { CONFIG } from './config.js?v=20261224181302';
import { $ } from './util.js?v=20261224181302';
import { mountChrome, hideBoot } from './common.js?v=20261224181302';
import { icon } from './icons.js?v=20261224181302';

mountChrome({ page: 'forgot' });
document.title = 'Forgot password | ' + CONFIG.siteName;

const pre = new URLSearchParams(location.search).get('email') || '';
$('#forgotMain').innerHTML = `
  <div class="auth-box forgot-box">
    <div class="empty-ico">${icon('mail', 34)}</div>
    <h1>Forgot your password?</h1>
    <p class="meta">Enter the email you signed up with. We will send you a link to set a new password.</p>
    <form class="form" id="fgForm" novalidate>
      <div class="field"><label for="fgEmail">Email</label><input id="fgEmail" type="email" autocomplete="email" inputmode="email" required value="${pre.replace(/[<>"&]/g, '')}"></div>
      <span class="err hide" id="fgErr" role="alert"></span>
      <span class="ok hide" id="fgOk" role="status"></span>
      <button class="btn" type="submit" id="fgBtn">Send reset link</button>
      <a class="linkbtn" href="account.html">Back to login</a>
    </form>
  </div>`;

const show = (id, msg) => {
  const el = $(id);
  el.textContent = msg;
  el.classList.toggle('hide', !msg);
};
$('#fgForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  show('#fgErr', '');
  show('#fgOk', '');
  const email = $('#fgEmail').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return show('#fgErr', 'Please enter a valid email address.');
  const btn = $('#fgBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spin sm"></span><span>Sending…</span>';
  try {
    await db.resetPassword(email);
    show('#fgOk', 'Reset link sent. Please check your inbox and spam folder.');
  } catch (err) {
    show('#fgErr', err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send reset link';
  }
});
hideBoot();
