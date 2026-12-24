// Our own gateway: the payment phones and every bKash, Nagad and Rocket message they sent.
import { call } from './connect.js?v=20261224201622';

let c;
let devices = null, list = [], error = '', asked = 0, loading = false;
let days = 30, wallet = 'all', state = 'all', q = '';

const STATES = { matched: ['Matched', 'paid'], new: ['No order yet', 'pending'], short: ['Too little', 'cancelled'], check: ['Check it', 'cancelled'], ignored: ['Ignored', 'new'], out: ['Sent out', 'new'] };
const stateOf = (r) => (r.type === 'out' ? 'out' : r.state);
const online = (d) => Date.now() - d.lastSeen < 25 * 60000;
const ago = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
};
const onPage = () => location.hash.startsWith('#gateway');

let again = false, pressed = false, checked = 0;
async function load(force) {
  if (loading) { again = again || !!force; return; }
  if (!force && Date.now() - asked < 20000) return;
  loading = true; asked = Date.now();
  try {
    const [a, b] = await Promise.all([call('/gateway/devices'), call('/gateway/tx?days=' + days)]);
    devices = a.devices; list = b.list; error = ''; checked = Date.now();
  } catch (e) { error = e.message; }
  loading = false;
  if (again) { again = false; return load(true); }
  if (pressed) { pressed = false; c.toast(error || `Updated. ${list.length} payment message${list.length === 1 ? '' : 's'}.`, !!error); }
  // a redraw would close the keyboard while the owner is typing
  if (onPage() && !document.activeElement?.closest?.('#gwAdd, #gwQ')) c.render();
}

const shownList = () => list.filter((r) => (wallet === 'all' || r.wallet === wallet) && (state === 'all' || stateOf(r) === state)
  && (!q || [r.trx, r.from, r.orderId, r.amount, r.deviceName].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase()))));

function phoneRow(d) {
  const { esc, money } = c;
  const [label, cls] = d.disabled ? ['Switched off', 'cancelled'] : !d.active ? ['Waiting for the code', 'pending'] : online(d) ? ['Online', 'paid'] : ['Not answering', 'cancelled'];
  const bal = Object.entries(d.balance || {}).map(([w, v]) => `${esc(w)} ${money(v.value)}`).join(' · ');
  const btn = (action, text, more = '') => `<button class="btn sm${more}" type="button" data-act="gw-dev" data-id="${esc(d.id)}" data-a="${action}">${text}</button>`;
  return `<div style="padding:14px 20px;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b translate="no">${esc(d.name)}</b><span class="pill ${cls}">${label}</span></div>
    <div class="muted" style="margin:4px 0 8px">${esc(d.wallets.join(', '))}${d.numbers ? ' · ' + esc(d.numbers) : ''}${d.active ? ' · last seen ' + ago(d.lastSeen) : ''}${d.model ? ' · ' + esc(d.model) : ''}${bal ? '<br>Last balance: ' + bal : ''}</div>
    <div class="actions" style="margin:0">${btn('code', d.active ? 'New code' : 'Show a code')}${btn(d.disabled ? 'on' : 'off', d.disabled ? 'Switch on' : 'Switch off')}${btn('remove', 'Remove', ' danger')}</div></div>`;
}

function view() {
  const { esc, money } = c;
  if (c.db.isDemo) return '<section class="card p"><h2>My gateway</h2><p class="muted">Payment phones work on the live shop, not in demo mode.</p></section>';
  setTimeout(() => load(), 0);
  if (devices === null) return `<section class="card p"><p class="muted">${error ? esc(error) : 'Loading…'}</p>${error ? '<button class="btn" data-act="gw-reload">Try again</button>' : ''}</section>`;
  const got = list.filter((r) => r.type === 'in' && r.state !== 'ignored');
  const sum = got.reduce((t, r) => t + r.amount, 0);
  const look = got.filter((r) => r.state !== 'matched').length;
  const rows = shownList();
  const opt = (value, cur, text) => `<option value="${value}"${cur === value ? ' selected' : ''}>${text}</option>`;
  return `${error ? `<div class="banner bad">${esc(error)}</div>` : ''}
  <div class="kps"><div class="kp"><span>Received</span><b>${money(sum)}</b><small class="muted">${got.length} payments</small></div><div class="kp"><span>Matched with orders</span><b>${got.length - look}</b></div><div class="kp"><span>Not matched</span><b>${look}</b></div><div class="kp"><span>Phones online</span><b>${devices.filter((d) => !d.disabled && d.active && online(d)).length} / ${devices.length}</b></div></div>
  <section class="card"><h2>Payment phones</h2>${devices.map(phoneRow).join('') || '<p class="muted" style="padding:0 20px 14px">No phone yet. Add the phone that receives your payment messages.</p>'}
    <details style="padding:14px 20px;border-top:1px solid var(--line)"${devices.length ? '' : ' open'}><summary><b>Add a phone</b></summary>
    <form id="gwAdd" style="margin-top:10px"><label class="fld"><span>Name for this phone</span><input name="name" maxlength="40" placeholder="e.g. Shop phone 1" required></label>
    <label class="fld"><span>Wallet numbers in it (only a note for you)</span><input name="numbers" maxlength="100" placeholder="01XXXXXXXXX"></label>
    <p class="muted" style="margin:6px 0">Which wallets send messages to this phone?</p>${['bKash', 'Nagad', 'Rocket'].map((w) => `<label class="toggle" style="padding:6px 0"><span>${w}</span><input type="checkbox" name="w_${w}"></label>`).join('')}
    <div class="actions"><button class="btn primary" type="submit">Add and get the code</button></div></form></details></section>
  <section class="card p"><h2>Payment messages <span class="muted">${rows.length} of ${list.length}${checked ? ' · checked ' + new Date(checked).toLocaleTimeString('en-GB') : ''}</span></h2>
  <div class="seg" role="group" aria-label="Period" style="margin-bottom:8px;width:max-content">${[[30, '30 days'], [365, '1 year'], [0, 'All']].map(([d, t]) => `<button type="button" data-act="gw-days" data-d="${d}" aria-pressed="${days === d}">${t}</button>`).join('')}</div>
  <div class="tools"><input id="gwQ" type="search" placeholder="Search TrxID, number, order, amount" value="${esc(q)}"><select id="gwW">${opt('all', wallet, 'All wallets')}${['bKash', 'Nagad', 'Rocket'].map((w) => opt(w, wallet, w)).join('')}</select><select id="gwS">${opt('all', state, 'All results')}${Object.entries(STATES).map(([k, [t]]) => opt(k, state, t)).join('')}</select><button class="btn sm" data-act="gw-reload"${pressed ? ' disabled' : ''}>${pressed ? 'Checking…' : 'Refresh'}</button><button class="btn sm" data-act="gw-csv">Export CSV</button></div>
  ${rows.length ? `<div class="tw"><table class="rt"><thead><tr><th>Payment</th><th>From</th><th class="hm">TrxID</th><th class="hm">Time</th><th class="r">Amount</th><th>Result</th></tr></thead><tbody>${rows.slice(0, 500).map((r) => `<tr data-act="gw-open" data-id="${esc(r.id)}"><td><b>${esc(r.wallet)}</b><small class="muted"> ${esc(r.orderId || r.deviceName)}</small></td><td data-l="From">${esc(r.from || '-')}</td><td class="hm" data-l="TrxID">${esc(r.trx)}</td><td class="hm" data-l="Time">${esc(c.when(r.at))}</td><td class="r" data-l="Amount"><b>${money(r.amount)}</b></td><td><span class="pill ${STATES[stateOf(r)][1]}">${STATES[stateOf(r)][0]}</span></td></tr>`).join('')}</tbody></table></div>${rows.length > 500 ? '<p class="muted" style="padding:10px 20px">Showing the newest 500. Export CSV has all of them.</p>' : ''}` : '<div class="empty"><b>No payment messages</b>They show up here as soon as a phone sends one.</div>'}</section>`;
}

function sheet(id) {
  const r = list.find((x) => x.id === id); if (!r) return;
  const { esc, money } = c, s = stateOf(r);
  c.openSheet(r.wallet + ' ' + r.trx, `<div class="card"><div class="actions" style="margin:0 0 12px"><span class="pill ${STATES[s][1]}">${STATES[s][0]}</span></div>
    <dl class="kv"><dt>Amount</dt><dd><b>${money(r.amount)}</b></dd><dt>From</dt><dd>${esc(r.from || '-')}</dd><dt>Time</dt><dd>${esc(c.when(r.at))}</dd><dt>Phone</dt><dd translate="no">${esc(r.deviceName)}</dd>${r.orderId ? `<dt>Order</dt><dd>${esc(r.orderId)}</dd>` : ''}${r.note ? `<dt>Note</dt><dd>${esc(r.note)}</dd>` : ''}</dl>
    <p class="muted" translate="no" style="margin-top:10px;word-break:break-word">${esc(r.sms)}</p></div>
    ${r.orderId && c.S.orders.some((o) => o.orderId === r.orderId) ? `<div class="actions"><button class="btn" data-act="order" data-id="${esc(r.orderId)}">Open order</button></div>` : ''}
    ${r.type === 'in' && r.state !== 'matched' ? `<form id="gwLink" data-id="${esc(r.id)}" class="card"><label class="fld"><span>This money is for order</span><input name="orderId" value="${esc(r.orderId)}" placeholder="KK12345678" required></label><p class="muted">This payment is ${money(r.amount)}. An order that costs more than this cannot be marked paid.</p><div class="actions"><button class="btn primary" type="submit">Mark that order paid</button>${r.state !== 'ignored' ? `<button class="btn" type="button" data-act="gw-ignore" data-id="${esc(r.id)}">Ignore</button>` : ''}</div></form>` : ''}`);
}

function showCode(code, name) {
  const { esc } = c;
  c.openSheet('Activate ' + name, `<div class="card" translate="no" style="text-align:center"><p class="muted">Activation code</p><div style="font-size:32px;font-weight:800;letter-spacing:4px">${esc(code.slice(0, 4))} ${esc(code.slice(4))}</div><p class="muted">Works once, for 30 minutes.</p></div>
    <div class="card"><p>1. Open the payment app on that phone.<br>2. Type this code and press Activate.</p><p class="muted" translate="no">Server address: ${esc(c.S.settings.serverUrl || '')}</p></div>`);
}

async function send(btn, data) {
  c.busy(btn, true);
  try {
    const j = await call('/gateway/device', 'POST', data);
    devices = j.devices; c.render();
    return j;
  } catch (e) { c.toast(e.message, true); return null; } finally { c.busy(btn, false); }
}
async function mark(btn, data, done) {
  c.busy(btn, true);
  try {
    const { record } = await call('/gateway/tx/mark', 'POST', data);
    list = list.map((r) => (r.id === record.id ? record : r));
    if (data.action === 'link') { const o = c.S.orders.find((x) => x.orderId === data.orderId); if (o) Object.assign(o, { paymentStatus: 'paid', paidAmount: record.amount }); }
    c.toast(done); c.closeSheet(); c.render();
  } catch (e) { c.toast(e.message, true); c.busy(btn, false); }
}

export function init(ctx) {
  c = ctx;
  c.X.views.gateway = view;
  c.X.acts['gw-reload'] = () => { pressed = true; c.render(); load(true); };
  // new payments appear by themselves while this page is open
  setInterval(() => { if (devices !== null && onPage() && !document.hidden && document.getElementById('sheet').hidden) load(); }, 30000);
  c.X.acts['gw-days'] = (el) => { days = Number(el.dataset.d); c.render(); load(true); };
  c.X.acts['gw-open'] = (el) => sheet(el.dataset.id);
  c.X.acts['gw-ignore'] = (el) => mark(el, { action: 'ignore', id: el.dataset.id }, 'Ignored');
  c.X.forms.gwLink = (form, btn) => mark(btn, { action: 'link', id: form.dataset.id, orderId: new FormData(form).get('orderId').trim().toUpperCase() }, 'Order marked paid');
  c.X.forms.gwAdd = async (form, btn) => {
    const f = new FormData(form), name = f.get('name').trim();
    const wallets = ['bKash', 'Nagad', 'Rocket'].filter((w) => f.get('w_' + w));
    if (!wallets.length) return c.toast('Pick at least one wallet', true);
    const j = await send(btn, { action: 'add', name, numbers: f.get('numbers').trim(), wallets });
    if (j) showCode(j.activation, name);
  };
  c.X.acts['gw-dev'] = async (el) => {
    const d = devices.find((x) => x.id === el.dataset.id), action = el.dataset.a;
    if (action === 'remove' && !confirm(`Remove "${d.name}"? It will stop sending payments.`)) return;
    const j = await send(el, { action, id: d.id });
    if (j?.activation) showCode(j.activation, d.name);
  };
  c.X.acts['gw-csv'] = () => c.csv('payments-' + new Date().toISOString().slice(0, 10) + '.csv', [['Time', 'Wallet', 'Type', 'Amount', 'From', 'TrxID', 'Order', 'Result', 'Phone'],
    ...shownList().map((r) => [new Date(r.at).toISOString(), r.wallet, r.type, r.amount, r.from, r.trx, r.orderId, STATES[stateOf(r)][0], r.deviceName])]);
  document.addEventListener('input', (e) => { if (e.target.id === 'gwQ') { q = e.target.value; const p = e.target.selectionStart; c.render(); const n = document.getElementById('gwQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
  document.addEventListener('change', (e) => { if (e.target.id === 'gwW') { wallet = e.target.value; c.render(); } else if (e.target.id === 'gwS') { state = e.target.value; c.render(); } });
}
