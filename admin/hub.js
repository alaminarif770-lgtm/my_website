// Integration hub sections on the Integrations page: Telegram alerts, extra couriers, product feeds, tracking IDs.
let c;
const WH = 'Telegram alerts';
const keysSave = async (k, v) => {
  c.S.keys = { ...c.S.keys, [k]: v };
  if (c.db.isDemo) localStorage.setItem('kk_keys', JSON.stringify(c.S.keys));
  else await c.db.colSave('private', 'keys', { [k]: v });
};
const st = () => c.S.settings;

function telegram() {
  const e = c.esc, hook = (st().integrations || []).find((h) => h.name === WH);
  return `<section class="card"><h2>Telegram order alerts</h2><form id="tgForm" style="padding:16px 20px">
  <p class="muted">A new order sends one message to your Telegram group with name, phone, address, items, total and a link. The bot token must stay secret, so it lives in a small free Cloudflare Worker (file <code>server/notify-worker.js</code>, steps in <code>docs/INTEGRATIONS.md</code>). Paste the Worker address here.</p>
  <label class="fld"><span>Worker address</span><input name="workerUrl" type="url" placeholder="https://alerts.yourname.workers.dev" value="${e(st().workerUrl || '')}"></label>
  <div class="fld"><span>Send an alert when</span>${[['order.created', 'A new order is placed'], ['order.status', 'An order status changes'], ['message.created', 'A customer sends a message']].map(([k, l]) => `<label class="toggle" style="padding:6px 0"><span>${l}</span><input type="checkbox" name="ev" value="${k}"${!hook || (hook.events || []).includes(k) ? ' checked' : ''}></label>`).join('')}</div>
  <div class="actions"><button class="btn primary" type="submit">Save alerts</button><button class="btn" type="button" data-act="hub-tgtest">Send a test message</button>${hook ? '<span class="pill on">On</span>' : '<span class="pill">Off</span>'}</div></form></section>`;
}
function couriers() {
  const k = c.S.keys, e = c.esc, p = k.pathao || {}, r = k.redx || {};
  return `<section class="card"><h2>Other couriers: Pathao and RedX</h2><form id="courier2Form" style="padding:16px 20px">
  <p class="muted">Keys are saved in the admin-only private record. Booking with Pathao and RedX runs through your Worker, and that part is not built yet, so these show as saved only. Steadfast booking is in the section above.</p>
  <div class="row2"><label class="fld"><span>Pathao client ID</span><input name="pid" autocomplete="off" value="${e(p.clientId || '')}"></label><label class="fld"><span>Pathao client secret</span><input name="psec" type="password" autocomplete="off" value="${e(p.secret || '')}"></label>
  <label class="fld"><span>Pathao store ID</span><input name="pstore" value="${e(p.storeId || '')}"></label><label class="fld"><span>RedX access token</span><input name="rtok" type="password" autocomplete="off" value="${e(r.token || '')}"></label></div>
  <div class="actions"><button class="btn primary" type="submit">Save keys</button><span class="pill ${p.clientId || r.token ? 'pending' : ''}">${p.clientId || r.token ? 'Saved, booking not connected' : 'Empty'}</span></div></form></section>`;
}
function server() {
  return `<section class="card"><h2>Render server</h2><form id="srvForm" style="padding:16px 20px"><p class="muted">Paste your Render address (steps in <code>docs/RENDER.md</code>). Courier, SMS, email and the AI bot will use it later.</p>
  <label class="fld"><span>Server address</span><input name="serverUrl" type="url" placeholder="https://your-name.onrender.com" value="${c.esc(st().serverUrl || '')}"></label>
  <div class="actions"><button class="btn primary" type="submit">Save address</button><button class="btn" type="button" data-act="hub-srvtest">Test connection</button></div></form></section>`;
}
const feeds = () => st().feeds || [];
function feedsCard() {
  const e = c.esc, list = feeds();
  return `<section class="card p"><h2>Products from other websites <span class="muted">${list.length}</span></h2><div class="tools"><span class="muted">Give the product API (JSON) of another site and its items appear in your shop. They are not copied into your database, and orders for them still come to you. The other site must allow browsers to read its API (CORS), and the address is public, so never put a secret key in it.</span><button class="btn primary sm" data-act="feed-new">+ Add feed</button></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Name</th><th>Address</th><th>Status</th></tr></thead><tbody>${list.map((f, i) => `<tr data-act="feed-edit" data-i="${i}"><td><b>${e(f.name)}</b></td><td class="hm" data-l="Address">${e(f.url)}</td><td><span class="pill ${f.enabled === false ? 'off' : 'on'}">${f.enabled === false ? 'Off' : 'On'}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No feeds yet</b>Add an API address to show another site’s products.</div>'}</section>`;
}
function feedSheet(i) {
  const e = c.esc, f = i === '' ? { enabled: true, preset: 'generic', rate: 1 } : feeds()[Number(i)], m = f.map || {};
  c.openSheet(i === '' ? 'New feed' : 'Edit feed', `<form id="feedForm" data-i="${i}"><label class="fld"><span>Name</span><input name="name" required maxlength="30" value="${e(f.name || '')}" placeholder="e.g. partner"></label>
  <label class="fld"><span>API address (JSON)</span><input name="url" type="url" required value="${e(f.url || '')}" placeholder="https://"></label>
  <div class="row2"><label class="fld"><span>Format</span><select name="preset">${[['generic', 'Plain list (name, price, image)'], ['dummyjson', 'DummyJSON'], ['fakestore', 'FakeStore']].map(([k, l]) => `<option value="${k}"${f.preset === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label class="fld"><span>Price multiplier</span><input name="rate" type="number" step="any" min="0" value="${e(f.rate || 1)}"><small>Use 120 if the other site shows dollars.</small></label></div>
  <details style="margin-bottom:14px"><summary class="muted">Custom field names (optional)</summary>${[['list', 'List path'], ['id', 'ID'], ['name', 'Name'], ['price', 'Price'], ['image', 'Image'], ['category', 'Category']].map(([k, l]) => `<label class="fld"><span>${l}</span><input name="m_${k}" value="${e(m[k] || '')}" placeholder="e.g. data.items"></label>`).join('')}</details>
  <div class="toggle"><div><b>Show in the shop</b></div><button type="button" class="sw" id="feedOn" role="switch" aria-checked="${f.enabled !== false}"></button></div>
  <div id="feedTest" class="muted" style="margin-bottom:12px"></div>
  <div class="actions"><button class="btn primary" type="submit">Save feed</button><button class="btn" type="button" data-act="feed-test">Test now</button>${i !== '' ? `<button class="btn danger" type="button" data-act="feed-del" data-i="${i}">Delete</button>` : ''}</div></form>`);
}
function tracking() {
  const e = c.esc;
  return `<section class="card"><h2>Tracking IDs</h2><form id="trackForm" style="padding:16px 20px"><p class="muted">Paste only the IDs. The shop then reports page views, product views, add to cart, checkout and purchases (with the amount) to Facebook, and page views to Google Analytics. These run in the visitor’s browser, so ad blockers can hide some events.</p>
  <div class="row2"><label class="fld"><span>Facebook Pixel ID</span><input name="fbPixel" inputmode="numeric" value="${e(st().fbPixel || '')}" placeholder="1234567890"></label><label class="fld"><span>Google Analytics ID</span><input name="gaId" value="${e(st().gaId || '')}" placeholder="G-XXXXXXXXXX"></label></div>
  <button class="btn primary" type="submit">Save tracking</button></form></section>`;
}

export function init(ctx) {
  c = ctx;
  c.X.extra.integrations_0 = server;
  c.X.forms.srvForm = async (form, btn) => {
    const url = String(new FormData(form).get('serverUrl') || '').trim().replace(/\/+$/, '');
    if (url && !url.startsWith('https://')) { c.toast('The address must start with https://', true); return; }
    c.busy(btn, true);
    await c.db.saveSettings({ serverUrl: url }); st().serverUrl = url;
    c.toast('Address saved'); c.render();
  };
  c.X.acts['hub-srvtest'] = async (el) => {
    const url = st().serverUrl;
    if (!url) { c.toast('Save the server address first', true); return; }
    c.busy(el, true);
    try {
      const token = await c.db.idToken();
      const r = await fetch(url + '/admin/check', { headers: token ? { Authorization: 'Bearer ' + token } : {} });
      c.toast(r.ok ? 'Server connected' : 'Server is up, but did not accept your login. Check ADMIN_EMAIL and FIREBASE_PROJECT_ID.', !r.ok);
    } catch { c.toast('Could not reach the server. Check the address and ALLOWED_ORIGINS, and wait a minute if it was asleep.', true); }
    c.busy(el, false);
  };
  c.X.extra.integrations_a = telegram; c.X.extra.integrations_c = couriers; c.X.extra.integrations_d = feedsCard; c.X.extra.integrations_e = tracking;
  c.X.forms.tgForm = async (form, btn) => {
    const f = new FormData(form), url = String(f.get('workerUrl') || '').trim().replace(/\/$/, ''), ev = f.getAll('ev');
    c.busy(btn, true);
    let list = (st().integrations || []).filter((h) => h.name !== WH);
    if (url && ev.length) list = [...list, { name: WH, url: url + '/notify', events: ev, enabled: true }];
    await c.db.saveSettings({ workerUrl: url, integrations: list }); st().workerUrl = url; st().integrations = list;
    c.toast(url && ev.length ? 'Telegram alerts saved' : 'Alerts turned off'); c.render();
  };
  c.X.acts['hub-tgtest'] = async (el) => {
    const url = (st().workerUrl || '').replace(/\/$/, '');
    if (!url) { c.toast('Save the Worker address first', true); return; }
    c.busy(el, true);
    try { const r = await fetch(url + '/notify', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ event: 'test', data: { text: 'Test from your shop admin' } }) }); const j = await r.json().catch(() => ({})); c.toast(r.ok && j.ok !== false ? 'Sent. Check your Telegram.' : 'Worker answered: ' + (j.error || r.status), !(r.ok && j.ok !== false)); }
    catch { c.toast('Could not reach the Worker. Check the address and that it is deployed.', true); }
    c.busy(el, false);
  };
  c.X.forms.courier2Form = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form));
    c.busy(btn, true);
    await keysSave('pathao', { clientId: f.pid.trim(), secret: f.psec.trim(), storeId: f.pstore.trim() });
    await keysSave('redx', { token: f.rtok.trim() });
    c.toast('Keys saved'); c.render();
  };
  c.X.acts['feed-new'] = () => feedSheet('');
  c.X.acts['feed-edit'] = (el) => feedSheet(el.dataset.i);
  const read = (form) => {
    const f = Object.fromEntries(new FormData(form)), map = {};
    ['list', 'id', 'name', 'price', 'image', 'category'].forEach((k) => { if (f['m_' + k] && f['m_' + k].trim()) map[k] = f['m_' + k].trim(); });
    return { name: f.name.trim().replace(/[^\w-]/g, '_'), url: f.url.trim(), preset: f.preset, rate: Number(f.rate) || 1, ...(Object.keys(map).length ? { map } : {}), enabled: document.getElementById('feedOn').getAttribute('aria-checked') === 'true' };
  };
  c.X.acts['feed-test'] = async () => {
    const out = document.getElementById('feedTest'), form = document.getElementById('feedForm'), feed = read(form);
    out.textContent = 'Testing…';
    try {
      const { loadFeeds } = await import('../js/feeds.js?v=20261224130932'), old = c.CONFIG.feeds;
      c.CONFIG.feeds = [feed];
      const items = await loadFeeds(); c.CONFIG.feeds = old;
      out.innerHTML = items.length ? `<b style="color:var(--ok)">Works: ${items.length} products found.</b> First: ${c.esc(items[0].name)} · ${c.money(items[0].price)}` : '<b style="color:var(--bad)">No products found.</b> Check the format, or the other site blocks browser access (CORS). It may need a server.';
    } catch (err) { out.innerHTML = '<b style="color:var(--bad)">Failed:</b> ' + c.esc(err.message); }
  };
  c.X.forms.feedForm = async (form, btn) => {
    const i = form.dataset.i, list = feeds().slice(), f = read(form);
    if (i === '') list.push(f); else list[Number(i)] = f;
    c.busy(btn, true); await c.db.saveSettings({ feeds: list }); st().feeds = list;
    c.toast('Feed saved'); c.closeSheet(); c.render();
  };
  c.X.acts['feed-del'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
    const list = feeds().filter((_, i) => i !== Number(el.dataset.i)); await c.db.saveSettings({ feeds: list }); st().feeds = list; c.closeSheet(); c.render();
  };
  c.X.forms.trackForm = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form)), patch = { fbPixel: f.fbPixel.trim(), gaId: f.gaId.trim() };
    c.busy(btn, true); await c.db.saveSettings(patch); Object.assign(st(), patch); c.toast('Tracking saved'); c.render();
  };
}
