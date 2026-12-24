// Reviews moderation, search misses, backup download.
let c;
const STAR = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
let rf = 'pending';

function reviews() {
  const { esc } = c;
  const all = c.S.reviews.slice().sort((a, b) => b.at - a.at);
  const count = (s) => all.filter((r) => r.status === s).length;
  const list = all.filter((r) => rf === 'all' || r.status === rf);
  const pname = (id) => (c.S.products.find((p) => p.id === id) || {}).name || id;
  return `<div class="kps"><div class="kp"><span>Waiting for you</span><b>${count('pending')}</b></div><div class="kp"><span>Published</span><b>${count('approved')}</b></div><div class="kp"><span>Hidden</span><b>${count('hidden')}</b></div><div class="kp"><span>Average rating</span><b>${count('approved') ? (all.filter((r) => r.status === 'approved').reduce((t, r) => t + r.rating, 0) / count('approved')).toFixed(1) : '-'}</b></div></div>
  <section class="card p"><h2>Reviews</h2><div class="tools"><select id="rvF">${[['pending', 'Waiting'], ['approved', 'Published'], ['hidden', 'Hidden'], ['all', 'All']].map(([k, l]) => `<option value="${k}"${rf === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
  ${list.length ? list.map((r) => `<div style="padding:14px 20px;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(r.name)}</b><span style="color:#f5a623">${STAR(r.rating)}</span></div><div class="muted">${esc(pname(r.productId))} · ${esc(c.ago(r.at))} · <span class="pill ${r.status === 'approved' ? 'delivered' : r.status === 'hidden' ? 'cancelled' : 'pending'}">${r.status === 'approved' ? 'Published' : r.status === 'hidden' ? 'Hidden' : 'Waiting'}</span></div><p style="margin:8px 0;overflow-wrap:anywhere">${esc(r.text)}</p>${(r.images || []).length ? `<div style="display:flex;gap:8px;margin-bottom:8px">${r.images.map((s) => `<img src="${esc(s)}" alt="" style="width:72px;height:72px;object-fit:cover">`).join('')}</div>` : ''}${r.reply ? `<p class="muted"><b>Your reply:</b> ${esc(r.reply)}</p>` : ''}
    <div class="actions">${r.status !== 'approved' ? `<button class="btn sm primary" data-act="rv-set" data-id="${esc(r.id)}" data-s="approved">Publish</button>` : ''}${r.status !== 'hidden' ? `<button class="btn sm" data-act="rv-set" data-id="${esc(r.id)}" data-s="hidden">Hide</button>` : ''}<button class="btn sm" data-act="rv-reply" data-id="${esc(r.id)}">Reply</button><button class="btn sm danger" data-act="rv-del" data-id="${esc(r.id)}">Delete</button></div></div>`).join('') : '<div class="empty"><b>Nothing here</b>New reviews wait here until you publish them.</div>'}</section>`;
}
function searches() {
  const { esc } = c;
  const list = c.S.searchMiss.slice().sort((a, b) => (b.n || 0) - (a.n || 0));
  return `<section class="card p"><h2>Searches with no result <span class="muted">${list.length}</span></h2><div class="tools"><span class="muted">Customers looked for these and found nothing. A word that appears often may be a product to stock, or a nickname for a product you already sell.</span></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Search</th><th>Times</th><th class="hm">Last</th><th></th></tr></thead><tbody>${list.map((x) => `<tr><td><b>${esc(x.q)}</b></td><td data-l="Times">${x.n || 1}</td><td class="hm" data-l="Last">${esc(c.ago(x.at))}</td><td class="r"><button class="btn sm danger" data-act="sm-del" data-id="${esc(x.id)}">Clear</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No missed searches</b>Good sign, or no one has searched yet.</div>'}</section>`;
}
// The automatic daily copies, asked from our server. Filled in after the page is drawn so typing is never interrupted.
let bkHtml = '<p class="muted">Checking the automatic backup…</p>';
let bkAt = 0;
const when = (t) => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const note = (text) => `<p class="muted">${c.esc(text)}</p>`;
async function backupStatus() {
  if (c.db.isDemo) return note('Automatic daily backup runs on the live shop, not in demo mode.');
  const url = c.S.settings.serverUrl;
  if (!url) return note('Save the Render server address in Integrations to see the automatic backup here.');
  try {
    const token = await c.db.idToken();
    const r = await fetch(url + '/backups', { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 404) return note('The server has not been updated yet. Wait a few minutes and open this page again.');
    if (r.status === 401) return note('The server did not accept this login. Sign in with the admin email.');
    const d = await r.json();
    if (!d.ok) return note(d.error || 'The server could not read the backups.');
    if (!d.ready) return note('Automatic backup is not set up yet. See docs/EXTRAS.md.');
    const warn = d.error ? `<div class="banner" style="margin:0 0 12px">${c.esc(d.error)}</div>` : '';
    if (!d.list.length) return warn + note('No automatic backup has been saved yet.');
    const top = d.list[0];
    const late = Date.now() - new Date(top.time) > 36 * 3600000;
    return `${warn}<p style="margin:0 0 10px"><span class="pill ${late ? 'off' : 'on'}">${late ? 'Late' : 'Working'}</span> Last backup: <b>${c.esc(when(top.time))}</b></p>
      <div style="max-height:280px;overflow:auto">${d.list.map((b) => `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;padding:8px 0;border-top:1px solid var(--line)"><b>${c.esc(when(b.time))}</b><span class="muted">${b.docs} records · ${Math.max(1, Math.round(b.size / 1024))} KB</span></div>`).join('')}</div>
      <p class="muted" style="margin-top:10px">The last 30 days are kept.</p>`;
  } catch {
    return note('Could not reach the server. Wait a minute if it was asleep, then open this page again.');
  }
}
async function fillBackup() {
  if (Date.now() - bkAt < 30000) return;
  bkAt = Date.now();
  bkHtml = await backupStatus();
  const el = document.getElementById('bkStatus');
  if (el) el.innerHTML = bkHtml;
}
function backup() {
  setTimeout(fillBackup, 0);
  return `<section class="card"><h2>Backup</h2><div style="padding:16px 20px"><div id="bkStatus">${bkHtml}</div><hr style="border:0;border-top:1px solid var(--line);margin:14px 0"><p class="muted">Downloads everything in one file: products, orders, customers, coupons, messages, reviews, calls, expenses and settings. Keep a copy on your computer or Google Drive every week. Private keys are not included.</p><button class="btn primary" data-act="bk-run">Download backup</button></div></section>`;
}

export function init(ctx) {
  c = ctx;
  c.S.reviews = []; c.S.searchMiss = [];
  c.X.load.push(['reviews', () => c.db.colList('reviews')], ['searchMiss', () => c.db.colList('searchMiss')]);
  if (c.S.loaded) setTimeout(() => c.loadAll(), 0);
  c.X.views.reviews = reviews; c.X.views.searches = searches;
  c.X.extra.settings_backup = backup;
  c.X.acts['rv-set'] = async (el) => { const r = c.S.reviews.find((x) => x.id === el.dataset.id); r.status = el.dataset.s; await c.db.colSave('reviews', r.id, { status: r.status }); c.toast(r.status === 'approved' ? 'Published' : 'Hidden'); c.render(); };
  c.X.acts['rv-del'] = async (el) => { if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again'; return; } await c.db.colDelete('reviews', el.dataset.id); c.S.reviews = c.S.reviews.filter((x) => x.id !== el.dataset.id); c.render(); };
  c.X.acts['rv-reply'] = (el) => { const r = c.S.reviews.find((x) => x.id === el.dataset.id); c.openSheet('Reply to ' + r.name, `<form id="rvReply" data-id="${c.esc(r.id)}"><p>${c.esc(r.text)}</p><label class="fld"><span>Your reply (shown under the review)</span><textarea name="t" maxlength="400" required>${c.esc(r.reply || '')}</textarea></label><button class="btn primary" type="submit">Save reply</button></form>`); };
  c.X.forms.rvReply = async (form, btn) => { const r = c.S.reviews.find((x) => x.id === form.dataset.id); c.busy(btn, true); r.reply = new FormData(form).get('t').trim(); await c.db.colSave('reviews', r.id, { reply: r.reply }); c.toast('Reply saved'); c.closeSheet(); c.render(); };
  c.X.acts['sm-del'] = async (el) => { await c.db.colDelete('searchMiss', el.dataset.id); c.S.searchMiss = c.S.searchMiss.filter((x) => x.id !== el.dataset.id); c.render(); };
  c.X.acts['bk-run'] = () => {
    const S = c.S, data = { exportedAt: new Date().toISOString(), products: S.products, orders: S.orders, users: S.users, coupons: S.coupons, messages: S.messages, calls: S.calls, customerNotes: S.notes, stockLog: S.stockLog, suppliers: S.suppliers, warehouses: S.warehouses, purchases: S.purchases, expenses: S.expenses, trash: S.trash, reviews: S.reviews, settings: S.settings };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'shop-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    c.toast('Backup downloaded');
  };
  document.addEventListener('change', (e) => { if (e.target.id === 'rvF') { rf = e.target.value; c.render(); } });
}
