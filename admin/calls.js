// Call orders: take orders by phone, see the caller's history, keep notes and follow-ups.
let c;
const ST = { new: 'New call', follow: 'Follow up', converted: 'Order placed', lost: 'Not interested' };
const norm = (p) => String(p || '').replace(/[^\d+]/g, '').replace(/^\+?88/, '');
let lines = [{ id: '', qty: 1 }];
let filter = 'all';
let q = '';

const history = (phone) => {
  const n = norm(phone);
  if (n.length < 8) return null;
  const orders = c.S.orders.filter((o) => norm(o.phone) === n);
  const calls = c.S.calls.filter((x) => norm(x.phone) === n);
  return { orders, calls, spent: orders.filter((o) => !['cancelled', 'returned'].includes(o.status)).reduce((t, o) => t + (Number(o.total) || 0), 0), name: (orders[0] || calls[0] || {}).name || '', address: (orders[0] || {}).address || '' };
};
const histHtml = (phone) => {
  const h = history(phone);
  if (!h) return '<small>Type the phone number to see if this customer called or ordered before.</small>';
  if (!h.orders.length && !h.calls.length) return '<div class="pill">New customer</div>';
  return `<div class="banner" style="box-shadow:none;margin:0"><b>${c.esc(h.name || 'Returning customer')}</b> · ${h.orders.length} orders · ${c.money(h.spent)} spent · ${h.calls.length} calls<br><small>${h.orders.slice(0, 3).map((o) => c.esc(o.orderId) + ' (' + c.esc(c.STATUS[o.status] || o.status) + ')').join(', ')}</small></div>`;
};
const lineHtml = () => lines.map((l, i) => `<div class="row2" style="grid-template-columns:1fr 90px 40px;margin-bottom:8px"><select data-line="${i}" class="cl-p"><option value="">Choose product</option>${c.S.products.filter((p) => p.active !== false).map((p) => `<option value="${c.esc(p.id)}"${l.id === p.id ? ' selected' : ''}>${c.esc(p.name)} · ${c.money(p.price)}</option>`).join('')}</select><input type="number" min="1" value="${l.qty}" data-line="${i}" class="cl-q"><button type="button" class="btn sm danger" data-act="cl-rm" data-i="${i}" aria-label="Remove">×</button></div>`).join('');
const sum = () => {
  const sub = lines.reduce((t, l) => { const p = c.S.products.find((x) => x.id === l.id); return t + (p ? Number(p.price) * (Number(l.qty) || 0) : 0); }, 0);
  const area = document.getElementById('clArea') ? document.getElementById('clArea').value : 'dhaka';
  const del = sub ? c.CONFIG.delivery[area] ?? 0 : 0;
  return { sub, del, total: sub + del };
};
const paint = () => {
  const el = document.getElementById('clLines'); if (el) el.innerHTML = lineHtml();
  const s = sum(), t = document.getElementById('clTotal'); if (t) t.textContent = `Subtotal ${c.money(s.sub)} + delivery ${c.money(s.del)} = ${c.money(s.total)}`;
};

function sheet(call) {
  lines = [{ id: '', qty: 1 }];
  const x = call || {};
  c.openSheet(call ? 'Call from ' + (x.name || x.phone) : 'New call', `
  <form id="callForm" data-id="${c.esc(x.id || '')}">
    <label class="fld"><span>Phone</span><input name="phone" id="clPhone" inputmode="tel" required value="${c.esc(x.phone || '')}" placeholder="01XXXXXXXXX"></label>
    <div id="clHist" style="margin-bottom:14px">${histHtml(x.phone)}</div>
    <div class="row2"><label class="fld"><span>Customer name</span><input name="name" required value="${c.esc(x.name || '')}"></label>
    <label class="fld"><span>Taken by</span><input name="operator" value="${c.esc(x.operator || (c.S.settings.operator || ''))}" placeholder="Your name"></label></div>
    <label class="fld"><span>What happened</span><select name="status" id="clStatus">${Object.entries(ST).map(([k, l]) => `<option value="${k}"${(x.status || 'converted') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <div id="clOrder"><div class="fld"><span>Items</span><div id="clLines">${lineHtml()}</div><button type="button" class="btn sm" data-act="cl-add">+ Add item</button></div>
    <label class="fld"><span>Delivery address</span><textarea name="address" style="min-height:64px">${c.esc(x.address || '')}</textarea></label>
    <label class="fld"><span>Delivery area</span><select id="clArea" name="area"><option value="dhaka">Inside Dhaka (${c.money(c.CONFIG.delivery.dhaka)})</option><option value="outside">Outside Dhaka (${c.money(c.CONFIG.delivery.outside)})</option></select></label>
    <p id="clTotal" class="muted"></p></div>
    <label class="fld" id="clFollow" hidden><span>Call again on</span><input type="date" name="followUp" value="${c.esc(x.followUp || '')}"></label>
    <label class="fld"><span>Call notes</span><textarea name="note" placeholder="What the customer said">${c.esc(x.note || '')}</textarea></label>
    <div class="actions"><button class="btn primary" type="submit" id="saveCall">Save</button>${x.id ? '<button class="btn danger" type="button" data-act="cl-del" data-id="' + c.esc(x.id) + '">Delete</button>' : ''}</div>
  </form>`);
  toggle(); paint();
}
const toggle = () => {
  const s = document.getElementById('clStatus'); if (!s) return;
  document.getElementById('clOrder').hidden = s.value !== 'converted';
  document.getElementById('clFollow').hidden = s.value !== 'follow';
};
const today = () => new Date().toISOString().slice(0, 10);

function view() {
  const { esc, money } = c;
  const all = c.S.calls.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const due = all.filter((x) => x.status === 'follow' && x.followUp && x.followUp <= today());
  let list = all.filter((x) => filter === 'all' || x.status === filter || (filter === 'due' && due.includes(x)));
  if (q) list = list.filter((x) => [x.phone, x.name, x.note, x.operator].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase())));
  const conv = all.length ? Math.round((all.filter((x) => x.status === 'converted').length / all.length) * 100) : 0;
  const byOp = {};
  all.forEach((x) => { const k = x.operator || 'Unassigned'; byOp[k] = byOp[k] || { n: 0, o: 0 }; byOp[k].n++; if (x.status === 'converted') byOp[k].o++; });
  return `<div class="kps"><div class="kp"><span>Calls logged</span><b>${all.length}</b></div><div class="kp"><span>Became orders</span><b>${conv}%</b></div><div class="kp"><span>Follow-ups due</span><b>${due.length}</b></div><div class="kp"><span>Call revenue</span><b>${money(c.S.orders.filter((o) => o.source === 'call' && o.status !== 'cancelled').reduce((t, o) => t + (Number(o.total) || 0), 0))}</b></div></div>
  ${due.length ? `<div class="banner">${due.length} follow-up call${due.length > 1 ? 's are' : ' is'} due: ${due.slice(0, 4).map((x) => esc(x.name || x.phone)).join(', ')}</div>` : ''}
  <section class="card p"><h2>Calls <span class="muted">${list.length} of ${all.length}</span></h2>
  <div class="tools"><input id="clQ" type="search" placeholder="Search phone, name, note" value="${esc(q)}"><select id="clF"><option value="all">All calls</option><option value="due"${filter === 'due' ? ' selected' : ''}>Follow-ups due</option>${Object.entries(ST).map(([k, l]) => `<option value="${k}"${filter === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Caller</th><th>Taken by</th><th>When</th><th>Result</th><th>Order</th></tr></thead><tbody>${list.map((x) => `<tr data-act="cl-open" data-id="${esc(x.id)}"><td><div class="who"><span class="av">${esc(c.initials(x.name || x.phone))}</span><div><b>${esc(x.name || 'Unknown')}</b><small>${esc(x.phone)}</small></div></div></td><td class="hm" data-l="Taken by">${esc(x.operator || '-')}</td><td class="hm" data-l="When">${esc(c.when(x.createdAt))}</td><td data-l="Result"><span class="pill ${x.status === 'converted' ? 'delivered' : x.status === 'lost' ? 'cancelled' : x.status === 'follow' ? 'pending' : 'new'}">${esc(ST[x.status] || x.status)}</span>${x.status === 'follow' && x.followUp ? `<small class="muted"> ${esc(x.followUp)}</small>` : ''}</td><td data-l="Order">${esc(x.orderId || '-')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No calls yet</b>Press "New call" when a customer phones in.</div>'}</section>
  ${Object.keys(byOp).length > 1 || (all.length && !byOp.Unassigned) ? `<section class="card"><h2>Operators</h2>${Object.entries(byOp).map(([k, v]) => `<div class="bar-row"><span>${esc(k)}</span><span>${v.o}/${v.n} orders</span><div class="tr"><i style="width:${Math.round((v.o / v.n) * 100)}%"></i></div></div>`).join('')}</section>` : ''}`;
}

export function init(ctx) {
  c = ctx;
  c.X.views.calls = view;
  c.openCall = (pre) => { sheet(pre); lines = (pre.items || []).map((i) => ({ id: i.id, qty: i.qty })); if (!lines.length) lines = [{ id: '', qty: 1 }]; paint(); };
  c.X.actions.calls = '<button class="btn primary" data-act="cl-new">+ New call</button>';
  c.X.acts['cl-new'] = () => sheet();
  c.X.acts['cl-open'] = (el) => sheet(c.S.calls.find((x) => x.id === el.dataset.id));
  c.X.acts['cl-add'] = () => { lines.push({ id: '', qty: 1 }); paint(); };
  c.X.acts['cl-rm'] = (el) => { lines.splice(Number(el.dataset.i), 1); if (!lines.length) lines.push({ id: '', qty: 1 }); paint(); };
  c.X.acts['cl-del'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
    await c.db.colDelete('calls', el.dataset.id); c.S.calls = c.S.calls.filter((x) => x.id !== el.dataset.id); c.toast('Call deleted'); c.closeSheet(); c.render();
  };
  c.X.forms.callForm = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form));
    const old = c.S.calls.find((x) => x.id === form.dataset.id) || {};
    const rec = { phone: norm(f.phone) ? f.phone.trim() : f.phone, name: f.name.trim(), operator: (f.operator || '').trim(), status: f.status, note: (f.note || '').trim(), followUp: f.status === 'follow' ? f.followUp || '' : '', createdAt: old.createdAt || Date.now(), orderId: old.orderId || '' };
    if (f.status === 'converted' && !old.orderId) {
      const items = lines.filter((l) => l.id).map((l) => { const p = c.S.products.find((x) => x.id === l.id); return { id: p.id, name: p.name, price: Number(p.price), qty: Math.max(1, Number(l.qty) || 1) }; });
      if (!items.length) { c.toast('Add at least one product', true); return; }
      if (!(f.address || '').trim()) { c.toast('Add the delivery address', true); return; }
      const s = sum();
      const order = { orderId: 'KK' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10), name: rec.name, phone: norm(f.phone).replace(/^/, '0').replace(/^00/, '0'), address: f.address.trim(), area: f.area, note: rec.note, items, subtotal: s.sub, discount: 0, delivery: s.del, total: s.total, payment: 'cod', status: 'confirmed', source: 'call', operator: rec.operator, createdAt: Date.now() };
      c.busy(btn, true);
      await c.db.placeOrder(order);
      c.S.orders.unshift(order);
      rec.orderId = order.orderId;
      if (c.X.onStatus) await c.X.onStatus(order, 'confirmed', 'new');
    } else { c.busy(btn, true); }
    const id = await c.db.colSave('calls', form.dataset.id || '', rec);
    const i = c.S.calls.findIndex((x) => x.id === id);
    if (i >= 0) c.S.calls[i] = { ...rec, id }; else c.S.calls.unshift({ ...rec, id });
    try { localStorage.setItem('kk_operator', rec.operator); } catch {}
    c.toast(rec.orderId && !old.orderId ? 'Order ' + rec.orderId + ' created' : 'Call saved'); c.closeSheet(); c.render();
  };
  document.addEventListener('input', (e) => {
    if (e.target.id === 'clPhone') document.getElementById('clHist').innerHTML = histHtml(e.target.value);
    else if (e.target.id === 'clQ') { q = e.target.value; const p = e.target.selectionStart; c.render(); const n = document.getElementById('clQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } }
    else if (e.target.classList && e.target.classList.contains('cl-q')) { lines[Number(e.target.dataset.line)].qty = e.target.value; paint0(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'clF') { filter = e.target.value; c.render(); }
    else if (e.target.id === 'clStatus') toggle();
    else if (e.target.id === 'clArea') paint0();
    else if (e.target.classList && e.target.classList.contains('cl-p')) { lines[Number(e.target.dataset.line)].id = e.target.value; paint0(); }
  });
}
function paint0() { const s = sum(), t = document.getElementById('clTotal'); if (t) t.textContent = `Subtotal ${c.money(s.sub)} + delivery ${c.money(s.del)} = ${c.money(s.total)}`; }
