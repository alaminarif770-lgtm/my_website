// CRM: customer segments, lifetime value, order history, private notes, export.
let c;
let seg = 'all', q = '';
const SEG = { vip: 'VIP', new: 'New', returning: 'Returning', inactive: 'Inactive', lead: 'No orders yet' };
const DAY = 864e5;
const keyOf = (x) => String(x.phone || x.email || '').replace(/[^\w@.]/g, '').replace(/^88/, '').toLowerCase();

function people() {
  const m = new Map();
  c.customerList().forEach((p) => m.set(keyOf(p), { ...p, key: keyOf(p), list: [] }));
  c.S.orders.forEach((o) => {
    const k = keyOf({ phone: o.phone, email: o.email });
    let p = m.get(k) || [...m.values()].find((x) => x.email && x.email === (o.email || '').toLowerCase());
    if (!p) { p = { name: o.name, email: o.email || '', phone: o.phone, orders: 0, spent: 0, last: 0, key: k, list: [] }; m.set(k, p); }
    p.list.push(o);
  });
  const now = Date.now();
  return [...m.values()].map((p) => {
    const live = p.list.filter((o) => !['cancelled', 'returned'].includes(o.status));
    p.n = live.length;
    p.ltv = live.reduce((t, o) => t + (Number(o.total) || 0), 0);
    p.aov = p.n ? Math.round(p.ltv / p.n) : 0;
    p.lastAt = Math.max(0, ...p.list.map((o) => Number(o.createdAt) || 0));
    p.first = Math.min(...p.list.map((o) => Number(o.createdAt) || now), now);
    const sv = c.S.notes.find((x) => x.id === p.key) || {};
    p.tags = sv.tags || ''; p.notes = sv.notes || [];
    p.seg = !p.n ? 'lead' : p.ltv >= 10000 || p.n >= 5 ? 'vip' : now - p.lastAt > 60 * DAY ? 'inactive' : p.n >= 2 ? 'returning' : 'new';
    return p;
  }).sort((a, b) => b.ltv - a.ltv || b.lastAt - a.lastAt);
}

function view() {
  const { esc, money } = c;
  const all = people();
  const count = (s) => all.filter((p) => p.seg === s).length;
  let list = all.filter((p) => seg === 'all' || p.seg === seg);
  if (q) list = list.filter((p) => [p.name, p.phone, p.email, p.tags].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase())));
  const tot = all.reduce((t, p) => t + p.ltv, 0), buyers = all.filter((p) => p.n);
  const repeat = buyers.length ? Math.round((buyers.filter((p) => p.n > 1).length / buyers.length) * 100) : 0;
  return `<div class="kps"><div class="kp"><span>Customers</span><b>${all.length}</b></div><div class="kp"><span>Average lifetime value</span><b>${money(buyers.length ? Math.round(tot / buyers.length) : 0)}</b></div><div class="kp"><span>Repeat buyers</span><b>${repeat}%</b></div><div class="kp"><span>VIP customers</span><b>${count('vip')}</b></div></div>
  <section class="card p"><h2>Customers <span class="muted">${list.length} of ${all.length}</span></h2>
  <div class="tools"><input id="crmQ" type="search" placeholder="Search name, phone, email, tag" value="${esc(q)}"><select id="crmS"><option value="all">All segments</option>${Object.entries(SEG).map(([k, l]) => `<option value="${k}"${seg === k ? ' selected' : ''}>${l} (${count(k)})</option>`).join('')}</select><button class="btn sm" data-act="crm-csv">Export CSV</button></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Customer</th><th>Segment</th><th>Orders</th><th class="r">Lifetime value</th><th class="hm">Last order</th></tr></thead><tbody>${list.map((p) => `<tr data-act="crm-open" data-k="${esc(p.key)}"><td><div class="who"><span class="av">${esc(c.initials(p.name))}</span><div><b>${esc(p.name || 'Customer')}</b><small>${esc(p.phone || p.email)}</small></div></div></td><td data-l="Segment"><span class="pill ${p.seg === 'vip' ? 'delivered' : p.seg === 'inactive' ? 'cancelled' : p.seg === 'new' ? 'new' : ''}">${SEG[p.seg]}</span></td><td data-l="Orders">${p.n}</td><td class="r" data-l="Lifetime value"><b>${money(p.ltv)}</b></td><td class="hm" data-l="Last order">${p.lastAt ? esc(c.ago(p.lastAt)) : '-'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No customers here</b>Customers appear when they register or order.</div>'}</section>
  <p class="muted" style="padding:0 4px">VIP: spent Tk 10,000+ or 5+ orders. New: one recent order. Returning: 2+ orders. Inactive: no order for 60 days.</p>`;
}

function sheet(k) {
  const p = people().find((x) => x.key === k);
  if (!p) return;
  const { esc, money } = c;
  c.openSheet(p.name || 'Customer', `
  <div class="card"><div class="actions" style="margin:0 0 10px"><span class="pill">${SEG[p.seg]}</span>${p.tags ? p.tags.split(',').map((t) => `<span class="pill on">${esc(t.trim())}</span>`).join('') : ''}</div>
    <dl class="kv"><dt>Phone</dt><dd>${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : '-'}</dd><dt>Email</dt><dd>${esc(p.email || '-')}</dd><dt>Orders</dt><dd>${p.n}</dd><dt>Lifetime value</dt><dd><b>${money(p.ltv)}</b></dd><dt>Average order</dt><dd>${money(p.aov)}</dd><dt>Customer since</dt><dd>${p.list.length ? esc(c.when(p.first)) : 'No orders yet'}</dd></dl></div>
  <div class="card"><h2>Orders</h2>${p.list.length ? `<table class="tbl">${p.list.map((o) => `<tr><td><a href="#" data-act="order" data-id="${esc(o.orderId)}">${esc(o.orderId)}</a> <small class="muted">${esc(c.when(o.createdAt))}</small></td><td><span class="pill ${esc(o.status)}">${esc(c.STATUS[o.status] || o.status)}</span> ${money(o.total)}</td></tr>`).join('')}</table>` : '<div class="empty" style="padding:14px">No orders yet.</div>'}</div>
  <form id="crmForm" data-k="${esc(k)}" class="card"><h2>Notes</h2>
    <label class="fld"><span>Tags (comma separated)</span><input name="tags" value="${esc(p.tags)}" placeholder="wholesale, eid gift"></label>
    <div id="crmNotes">${p.notes.length ? p.notes.slice().reverse().map((n) => `<p style="margin:0 0 8px"><small class="muted">${esc(c.when(n.at))}</small><br>${esc(n.t)}</p>`).join('') : '<p class="muted">No notes yet.</p>'}</div>
    <label class="fld"><span>Add a note</span><textarea name="note" placeholder="Only you can see notes"></textarea></label>
    <button class="btn primary" type="submit">Save</button></form>`);
}

export function init(ctx) {
  c = ctx;
  c.X.views.customers = view;
  c.X.acts['crm-open'] = (el) => sheet(el.dataset.k);
  c.X.acts['crm-csv'] = () => c.csv('customers-' + new Date().toISOString().slice(0, 10) + '.csv', [['Name', 'Phone', 'Email', 'Segment', 'Orders', 'Lifetime value', 'Average order', 'Last order', 'Tags'], ...people().map((p) => [p.name, p.phone, p.email, SEG[p.seg], p.n, p.ltv, p.aov, p.lastAt ? new Date(p.lastAt).toISOString().slice(0, 10) : '', p.tags])]);
  c.X.forms.crmForm = async (form, btn) => {
    const k = form.dataset.k, f = Object.fromEntries(new FormData(form));
    const cur = c.S.notes.find((x) => x.id === k) || { id: k, notes: [] };
    const notes = (cur.notes || []).slice();
    if ((f.note || '').trim()) notes.push({ t: f.note.trim(), at: Date.now() });
    const rec = { tags: (f.tags || '').trim(), notes };
    c.busy(btn, true);
    await c.db.colSave('crm', k, rec);
    const i = c.S.notes.findIndex((x) => x.id === k);
    if (i >= 0) c.S.notes[i] = { ...rec, id: k }; else c.S.notes.push({ ...rec, id: k });
    c.toast('Saved'); sheet(k); c.render();
  };
  document.addEventListener('input', (e) => { if (e.target.id === 'crmQ') { q = e.target.value; const p = e.target.selectionStart; c.render(); const n = document.getElementById('crmQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
  document.addEventListener('change', (e) => { if (e.target.id === 'crmS') { seg = e.target.value; c.render(); } });
}
