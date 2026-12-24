// Integrations the shop owner sets up without touching code. Secrets go straight to our server, which locks them;
// this page only learns whether each one is connected.
let c;
let info = null;
let asked = 0;
const st = () => c.S.settings;

export async function call(path, method = 'GET', data) {
  if (c.db.isDemo) throw new Error('This works on the live shop, not in demo mode.');
  const url = st().serverUrl;
  if (!url) throw new Error('The developer has not saved the server address yet.');
  const token = await c.db.idToken();
  let r;
  try { r = await fetch(url + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined }); }
  catch { throw new Error('Could not reach the server. Wait a minute if it was asleep, then try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in with the owner email.' : r.status === 404 ? 'The server is still updating. Try again in a few minutes.' : j.error || 'Failed (' + r.status + ')');
  return j;
}

function label(name) {
  if (!info) return '<span class="pill">Checking…</span>';
  if (info.error) return `<span class="muted">${c.esc(info.error)}</span>`;
  const x = info[name] || {};
  if (!x.set) return '<span class="pill">Not connected</span>';
  const extra = x.byDeveloper ? 'set by the developer' : x.bot ? `@${x.bot}${x.chat ? ' → ' + x.chat : ''}` : x.hint || '';
  return `<span class="pill on">Connected</span> <span class="muted">${c.esc(extra)}</span>`;
}
const paint = () => document.querySelectorAll('[data-st]').forEach((el) => { el.innerHTML = label(el.dataset.st); });
async function refresh(force) {
  if (!force && Date.now() - asked < 30000) return paint();
  asked = Date.now();
  try { info = await call('/config'); } catch (e) { info = { error: e.message }; asked = 0; }
  paint();
}

const card = (title, name, body) => `<section class="card"><h2>${title}</h2><div style="padding:16px 20px"><p style="margin:0 0 10px" data-st="${name}">${label(name)}</p>${body}</div></section>`;
const input = (title, name, type = 'text', more = '') => `<label class="fld"><span>${title}</span><input name="${name}" type="${type}" autocomplete="off" ${more}></label>`;
const off = (name) => `<button class="btn" type="button" data-act="cn-off" data-name="${name}">Disconnect</button>`;

const EVENTS = [['paid', 'An online payment arrived'], ['cancel', 'A customer cancelled an order'], ['courier', 'Courier news (delivered or a problem)'], ['message', 'A new message from the Help page']];
function telegramCard() {
  setTimeout(() => refresh(), 0);
  return card('Telegram order alerts', 'telegram', `
  <form id="tgForm"><label class="toggle" style="padding:6px 0"><span>Send an alert for every new order</span><input type="checkbox" name="on"${st().tgAlerts ? ' checked' : ''}></label>
  <p class="muted" style="margin:6px 0 0">Also tell me about:</p>${EVENTS.map(([k, l]) => `<label class="toggle" style="padding:6px 0"><span>${l}</span><input type="checkbox" name="ev_${k}"${st().tgEvents?.[k] === false ? '' : ' checked'}></label>`).join('')}
  <div class="actions"><button class="btn primary" type="submit">Save alerts</button><button class="btn" type="button" data-act="cn-tgtest">Send a test message</button></div></form>
  <details style="margin-top:14px"><summary class="muted">Connect or change the bot</summary>
  <p class="muted">1. In Telegram open <b>@BotFather</b>, send /newbot and copy the token. 2. Paste it here and press Connect. 3. Open the link, press Start, come back and press Finish.</p>
  <form id="cnTg">${input('Bot token', 'token', 'password', 'required')}<div class="actions"><button class="btn primary" type="submit">Connect</button>${off('telegram')}</div></form>
  <div id="cnTgNext" hidden style="margin-top:10px" class="actions"><a class="btn" id="cnTgLink" target="_blank" rel="noopener">Open my bot</a><button class="btn primary" type="button" data-act="cn-tgfinish">Finish</button></div></details>`);
}
const SERVICES = { bdcourier: ['BD Courier', 'https://api.bdcourier.com/courier-check'], fraudbd: ['FraudBD', 'https://fraudbd.com/api/check-courier-info'], other: ['Other', ''] };
function fraudCard() {
  const x = info?.fraud || {}, now = x.provider || 'bdcourier';
  return card('Fraud check (all couriers)', 'fraud', `<p class="muted">Open an account at a fraud check service, copy your API key and paste it here. Every order then gets a Check button that shows how often this number received parcels from all couriers. The customer's phone number is sent to that service.</p>
  <form id="cnFraud"><label class="fld"><span>Service</span><select name="provider" id="cnFraudP">${Object.entries(SERVICES).map(([k, v]) => `<option value="${k}"${k === now ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label>
  ${input('API address', 'url', 'url', `value="${c.esc(x.url || SERVICES[now][1])}" placeholder="https://…" required`)}${input('API key', 'apiKey', 'password')}
  <div class="actions"><button class="btn primary" type="submit">Save</button>${off('fraud')}</div></form>
  <form id="cnFraudTest" style="margin-top:10px">${input('Test with this number', 'phone', 'tel', 'placeholder="01XXXXXXXXX" required')}<button class="btn" type="submit">Test check</button><p id="cnFraudOut" style="margin:10px 0 0"></p></form>`);
}

// second box in an order, under the shop's own numbers
const checks = new Map();
function fraudBox(o) {
  if (c.db.isDemo || !st().serverUrl) return '';
  const phone = String(o.phone || '').replace(/\D/g, '').replace(/^88/, '');
  const id = String(o.orderId || '');
  setTimeout(() => loadFraud(id, phone, 'peek'), 0);
  return `<div class="card risk new" data-fraud="${c.esc(id)}"><p class="muted">All couriers…</p></div>`;
}
// Opening an order only shows a saved result. A search is spent only when the owner taps the button.
async function loadFraud(id, phone, mode) {
  const key = id + ' ' + phone + ' ' + mode;
  // one request at a time, even when the sheet is redrawn while it is still running
  if (!checks.has(key)) checks.set(key, call('/fraud/check', 'POST', { orderId: id, phone, peek: mode === 'peek', fresh: mode === 'fresh' }).catch((e) => ({ error: e.message })).finally(() => checks.delete(key)));
  const r = await checks.get(key);
  document.querySelectorAll(`[data-fraud="${CSS.escape(id)}"]`).forEach((el) => paintFraud(el, id, phone, r));
}
function paintFraud(el, id, phone, r) {
  const button = (mode, text, cls = '') => `<button class="btn sm ${cls}" data-act="cn-fraud" data-mode="${mode}" data-id="${c.esc(id)}" data-p="${c.esc(phone)}">${text}</button>`;
  const again = button('fresh', 'Check again');
  if (r.set === false) { el.remove(); return; }
  if (r.none) { el.className = 'card risk new'; el.innerHTML = `<small class="muted">All couriers</small><p>Not checked yet. One check uses one search from your daily limit.</p>${button('check', 'Check', 'primary')}`; return; }
  if (r.error) { el.className = 'card risk new'; el.innerHTML = `<small class="muted">All couriers</small><p>${c.esc(r.error)}</p>${button('check', 'Try again')}`; return; }
  const level = r.rate === null ? 'new' : r.rate >= 70 ? 'safe' : r.rate >= 40 ? 'warn' : 'high';
  const word = { new: 'No history', safe: 'Safe', warn: 'Careful', high: 'High risk' }[level];
  el.className = 'card risk ' + level;
  el.innerHTML = `<div class="risk-top"><div class="risk-num">${r.rate === null ? '–' : r.rate + '%'}</div><div><small>All couriers</small><b>${word}</b></div></div>
    <div class="risk-bar"><i style="width:${r.rate ?? 0}%"></i></div>
    <div class="risk-stats"><div><b>${r.total}</b><span>Parcels</span></div><div><b class="ok">${r.ok}</b><span>Received</span></div><div><b class="no">${r.bad}</b><span>Failed</span></div></div>
    ${r.couriers.length ? `<dl class="kv" style="margin:10px 0">${r.couriers.map((x) => `<dt>${c.esc(x.name)}</dt><dd>${x.ok} of ${x.total} received</dd>`).join('')}</dl>` : ''}
    ${r.reports ? `<p><b style="color:var(--bad)">${r.reports} complaint(s) from other sellers.</b></p>` : ''}${r.at ? `<p class="muted">Checked ${new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</p>` : ''}${again}`;
}

function smsCard() {
  return card('SMS company', 'sms', `<p class="muted">Ask your SMS company for the "send SMS by link" (HTTP API) address. Put <b>{phone}</b> where the number goes and <b>{msg}</b> where the text goes.</p>
  <form id="cnSms">${input('Send address', 'url', 'password', 'placeholder="https://…{phone}…{msg}" required')}<div class="actions"><button class="btn primary" type="submit">Save</button>${off('sms')}</div></form>
  <form id="cnSmsTest" style="margin-top:10px">${input('Send a test to this number', 'phone', 'tel', 'placeholder="01XXXXXXXXX" required')}<button class="btn" type="submit">Send test SMS</button></form>`);
}
function courierCards() {
  return card('Courier: Steadfast', 'steadfast', `<p class="muted">Copy the API key and secret key from your Steadfast merchant panel. After saving, each order gets a "Book with Steadfast" button.</p>
  <form id="cnSteadfast"><div class="row2">${input('API key', 'apiKey', 'password', 'required')}${input('Secret key', 'secret', 'password', 'required')}</div><div class="actions"><button class="btn primary" type="submit">Save</button>${off('steadfast')}</div></form>
  <label class="toggle" style="padding:12px 0 6px;margin-top:8px;border-top:1px solid var(--line)"><span><b>Update order status automatically</b><br><small class="muted">On: booking marks the order Shipped, and Steadfast is asked every 30 minutes until it is delivered. Off: you change the status yourself.</small></span><input type="checkbox" id="cnAuto"${st().courierAuto ? ' checked' : ''}></label>
  <div class="actions"><button class="btn" type="button" data-act="cn-sync">Check courier now</button></div>`)
  + card('Courier: Pathao', 'pathao', `<p class="muted">From your Pathao merchant panel (Developer API): Client ID, Client secret and Store ID, plus the email and password you sign in to Pathao with. After saving, orders can be booked with Pathao.</p>
  <form id="cnPathao"><div class="row2">${input('Client ID', 'clientId', 'password', 'required')}${input('Client secret', 'secret', 'password', 'required')}</div><div class="row2">${input('Pathao login email', 'email', 'email', 'required')}${input('Pathao password', 'password', 'password', 'required')}</div>${input('Store ID (numbers)', 'storeId', 'text', 'inputmode="numeric" required')}<div class="actions"><button class="btn primary" type="submit">Save</button>${off('pathao')}</div></form>`)
  + card('Courier: RedX', 'redx', `<p class="muted">Copy the API access token from your RedX merchant panel. After saving, orders can be booked with RedX.</p>
  <form id="cnRedx">${input('Access token', 'token', 'password', 'required')}<div class="actions"><button class="btn primary" type="submit">Save</button>${off('redx')}</div></form>`);
}

// Payment setup page: the store password goes to the server only, never into the shop's settings.
export const saveGateway = (data) => call('/config/sslcommerz', 'POST', data).then(() => { asked = 0; });

export function init(ctx) {
  c = ctx;
  c.X.extra.integrations_a = telegramCard;
  c.X.extra.integrations_fraud = fraudCard;
  c.X.extra.integrations_c = smsCard;
  c.X.orderTop.push(fraudBox);
  c.X.acts['cn-fraud'] = async (el) => { c.busy(el, true); await loadFraud(el.dataset.id, el.dataset.p, el.dataset.mode); };
  c.X.extra.integrations_courier = courierCards;
  const run = async (btn, job, done) => {
    c.busy(btn, true);
    try { const r = await job(); if (done) c.toast(done); c.busy(btn, false); return r; }
    catch (e) { c.busy(btn, false); c.toast(e.message, true); return null; }
  };
  const saver = (formId, name) => {
    c.X.forms[formId] = async (form, btn) => {
      const ok = await run(btn, () => call('/config/' + name, 'POST', Object.fromEntries(new FormData(form))), 'Saved and locked');
      if (!ok) return;
      form.reset();
      // keys saved the old, readable way are wiped
      if (c.S.keys[name]) { c.S.keys[name] = {}; await c.db.colSave('private', 'keys', { [name]: {} }).catch(() => {}); }
      refresh(true);
    };
  };
  c.X.forms.cnFraud = async (form, btn) => {
    if (!(await run(btn, () => call('/config/fraud', 'POST', Object.fromEntries(new FormData(form))), 'Saved and locked'))) return;
    form.elements.apiKey.value = '';
    refresh(true);
  };
  c.X.forms.cnFraudTest = async (form, btn) => {
    const out = document.getElementById('cnFraudOut');
    out.textContent = '';
    const r = await run(btn, () => call('/fraud/check', 'POST', { phone: new FormData(form).get('phone'), fresh: true }));
    if (!r) return;
    out.textContent = r.set === false ? 'Save the API key first.' : r.total ? `Working ✅ ${r.total} parcels, ${r.ok} received (${r.rate}%)` : 'Working ✅ No parcel history for this number.';
  };
  document.addEventListener('change', (e) => { if (e.target.id === 'cnFraudP') e.target.form.elements.url.value = SERVICES[e.target.value][1]; });
  saver('cnSms', 'sms'); saver('cnSteadfast', 'steadfast'); saver('cnPathao', 'pathao'); saver('cnRedx', 'redx');
  c.X.forms.cnSmsTest = async (form, btn) => { await run(btn, () => call('/config/sms/test', 'POST', Object.fromEntries(new FormData(form))), 'Test SMS sent'); };
  c.X.forms.cnTg = async (form, btn) => {
    const r = await run(btn, () => call('/config/telegram', 'POST', Object.fromEntries(new FormData(form))));
    if (!r) return;
    form.reset();
    document.getElementById('cnTgLink').href = r.link;
    document.getElementById('cnTgNext').hidden = false;
  };
  c.X.acts['cn-tgfinish'] = async (el) => {
    if (!(await run(el, () => call('/config/telegram/finish', 'POST', {}), 'Telegram connected'))) return;
    document.getElementById('cnTgNext').hidden = true;
    await c.db.saveSettings({ tgAlerts: true }); st().tgAlerts = true;
    const box = document.querySelector('#tgForm [name=on]'); if (box) box.checked = true;
    refresh(true);
  };
  c.X.acts['cn-off'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to disconnect'; return; }
    if (await run(el, () => call('/config/' + el.dataset.name, 'DELETE'), 'Disconnected')) { el.dataset.sure = ''; el.textContent = 'Disconnect'; refresh(true); }
  };
  c.X.forms.tgForm = async (form, btn) => {
    const picked = new FormData(form), tgAlerts = picked.has('on');
    const tgEvents = Object.fromEntries(EVENTS.map(([k]) => [k, picked.has('ev_' + k)]));
    c.busy(btn, true);
    const integrations = (st().integrations || []).filter((h) => h.name !== 'Telegram alerts');
    await c.db.saveSettings({ tgAlerts, tgEvents, integrations }); st().tgAlerts = tgAlerts; st().tgEvents = tgEvents; st().integrations = integrations;
    c.toast('Telegram choices saved'); c.busy(btn, false);
  };
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'cnAuto') return;
    const courierAuto = e.target.checked;
    try { await c.db.saveSettings({ courierAuto }); st().courierAuto = courierAuto; c.toast(courierAuto ? 'Automatic update is on' : 'Automatic update is off'); }
    catch { e.target.checked = !courierAuto; c.toast('Could not save', true); }
  });
  c.X.acts['cn-sync'] = async (el) => {
    const r = await run(el, () => call('/courier/sync', 'POST'));
    if (!r) return;
    c.toast(`Checked ${r.checked}, delivered ${r.delivered}${r.problems ? ', need your attention ' + r.problems : ''}${r.failed ? ', no answer ' + r.failed : ''}`, !!r.failed);
    if (r.delivered || r.problems) { c.S.orders = await c.db.getOrders(); c.render(); }
  };
  c.X.acts['cn-tgtest'] = async (el) => { await run(el, () => call('/notify/test', 'POST'), 'Sent. Check your Telegram.'); };

  // booking goes through our server, which holds the keys
  c.connections = {
    ready: (name) => !!info?.[name]?.set,
    book: (name, o, more) => call('/courier/' + name, 'POST', { ...more, orderId: o.orderId, name: o.name, phone: o.phone, address: o.address, note: o.note || '', value: o.total,
      cod: o.payment === 'cod' || !o.payment ? o.total : 0, quantity: (o.items || []).reduce((n, i) => n + (Number(i.qty) || 0), 0), items: (o.items || []).map((i) => i.name).join(', ') }),
    areas: (q) => call('/courier/redx/areas', 'POST', { q })
  };
  setTimeout(() => { if (!c.db.isDemo && st().serverUrl) refresh(); }, 3000);
}
