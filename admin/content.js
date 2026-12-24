// Site content, landing pages and the in-panel guide. Everything is saved in settings/site.
let c;
const st = () => c.S.settings;
const save = async (patch) => { await c.db.saveSettings(patch); Object.assign(c.S.settings, patch); };
const e = (s) => c.esc(s);
const fld = (label, name, value, extra = '') => `<label class="fld"><span>${label}</span><input name="${name}" value="${e(value || '')}" ${extra}></label>`;
const area = (label, name, value, hint = '', rows = 4) => `<label class="fld"><span>${label}</span><textarea name="${name}" rows="${rows}">${e(value || '')}</textarea>${hint ? `<small>${hint}</small>` : ''}</label>`;
// an image address box with its own upload button
const pic = (label, name, value) => `<div class="fld"><span>${label}</span><input name="${name}" value="${e(value || '')}" placeholder="https://"><label class="btn sm" style="cursor:pointer;margin-top:6px">Upload picture<input type="file" accept="image/*" class="up" data-for="${name}" hidden></label></div>`;
const obj = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
const card = (title, body) => `<section class="card"><h2>${title}</h2><div style="padding:16px 20px">${body}</div></section>`;

/* ---------- site content ---------- */
const banners = () => st().banners || [];
function content() {
  const s = st(), pages = s.pages || {};
  const brand = (k, title, hint) => `<div class="fld"><span>${title}</span>${s[k] ? `<img src="${e(s[k])}" alt="" style="max-height:64px;max-width:min(220px,100%);object-fit:contain;justify-self:start;border:1px solid var(--line);border-radius:10px;padding:6px">` : ''}<div class="actions"><label class="btn sm" style="cursor:pointer">${s[k] ? 'Change' : 'Upload'}<input type="file" accept="image/*" class="brandpic" data-k="${k}" hidden></label>${s[k] ? `<button type="button" class="btn sm danger" data-act="brand-del" data-k="${k}">Remove</button>` : ''}</div><small>${hint}</small></div>`;
  return card('Shop name, logo and icon', `<form id="brandForm">${fld('Shop name', 'siteName', s.siteName, `placeholder="${e(c.CONFIG.siteName)}" maxlength="30"`)}<button class="btn primary" type="submit" style="margin-bottom:18px">Save name</button></form>
      <div style="display:grid;gap:18px">${brand('logo', 'Logo', 'Shown at the top of the shop. Best: one long picture with your mark, name and tag line (about 720×160, clear background). A square picture gets the shop name beside it.')}${brand('favicon', 'Icon', 'The small square picture on the browser tab.')}</div>`)
    + card('Home page banners', `<p class="muted">With no banner here the shop shows its starting banners. Wide pictures look best.</p>
    ${banners().map((b, i) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">${b.image ? `<img src="${e(b.image)}" alt="" style="width:72px;height:44px;object-fit:cover">` : ''}<b style="flex:1;min-width:0">${e(b.title || 'Picture only')}</b><button class="btn sm" data-act="bn-edit" data-i="${i}">Edit</button><button class="btn sm danger" data-act="bn-del" data-i="${i}">Delete</button></div>`).join('')}
    <div class="actions"><button class="btn primary" data-act="bn-edit" data-i="">+ Add banner</button></div>`)
    + card('Shop texts', `<form id="siteForm">${area('Footer text', 'footText', s.footText, '', 2)}
      ${area('Delivery and return lines on the product page', 'deliveryInfo', s.deliveryInfo, 'One line each. Empty keeps the starting text.')}
      ${[['terms', 'Terms and Conditions'], ['privacy', 'Privacy Policy'], ['shipping', 'Shipping Policy'], ['return', 'Return and Refund Policy']].map(([k, l]) => `<details><summary>${l}</summary>${area(l, 'pg_' + k, pages[k], 'Empty keeps the starting text. Start a heading line with ## ', 8)}</details>`).join('')}
      <button class="btn primary" type="submit">Save texts</button></form>`)
    + card('Search, old links and order limit', `<form id="toolsForm">
      ${area('Extra search words', 'synonyms', s.synonyms, 'One group per line, separated by commas. Example: cooler, fan, পাখা. Common words are already built in.')}
      ${area('Old links', 'redirects', s.redirects, 'One per line: old-page => new address. Example: watches.html => index.html?cat=Watch')}
      ${fld('Orders allowed per hour from one phone or browser', 'orderLimit', s.orderLimit, 'type="number" min="0" placeholder="0 = no limit"')}
      <p class="muted">This limit stops accidental repeats. A determined attacker can get around it until the server takes the orders.</p>
      <button class="btn primary" type="submit">Save</button></form>`);
}
function bannerSheet(i) {
  const b = i === '' ? {} : banners()[Number(i)];
  c.openSheet(i === '' ? 'New banner' : 'Edit banner', `<form id="bannerForm" data-i="${i}">${pic('Picture', 'image', b.image)}${fld('Headline', 'title', b.title, 'maxlength="60"')}${fld('Text', 'text', b.text, 'maxlength="120"')}${fld('Button label', 'button', b.button, 'maxlength="24"')}${fld('Where a tap goes', 'link', b.link, 'placeholder="product.html?id=… or index.html?cat=…"')}<button class="btn primary" type="submit">Save banner</button></form>`);
}

/* ---------- landing and collection pages ---------- */
const pages = () => st().landings || [];
const address = (slug) => new URL('../landing.html?p=' + encodeURIComponent(slug), location.href).href.replace('?demo=1', '');
function landings() {
  return `<section class="card p"><h2>Landing and collection pages <span class="muted">${pages().length}</span></h2><div class="tools"><span class="muted">One product with its own order form, or a set of products behind one link. Put the link in your ad.</span><button class="btn primary sm" data-act="lp-edit" data-i="">+ New page</button></div>
    ${pages().length ? `<div class="tw"><table class="rt"><thead><tr><th>Page</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${pages().map((p, i) => `<tr><td><b>${e(p.title)}</b><br><small class="muted">${e(p.slug)}</small></td><td data-l="Type">${p.type === 'collection' ? 'Collection' : 'One product'}</td><td><span class="pill ${p.active === false ? 'off' : 'on'}">${p.active === false ? 'Off' : 'Live'}</span></td><td class="r"><button class="btn sm" data-act="lp-copy" data-slug="${e(p.slug)}">Copy link</button> <button class="btn sm" data-act="lp-edit" data-i="${i}">Edit</button> <button class="btn sm danger" data-act="lp-del" data-i="${i}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No pages yet</b>Make one for your next ad.</div>'}</section>`;
}
function pageSheet(i) {
  const p = i === '' ? { type: 'product', active: true, showReviews: true } : pages()[Number(i)];
  const chosen = new Set(p.ids || []);
  const check = (name, label, on) => `<label class="toggle" style="padding:6px 0"><span>${label}</span><input type="checkbox" name="${name}"${on ? ' checked' : ''}></label>`;
  c.openSheet(i === '' ? 'New page' : 'Edit page', `<form id="lpForm" data-i="${i}">
    <label class="fld"><span>Page type</span><select name="type" id="lpType"><option value="product"${p.type !== 'collection' ? ' selected' : ''}>One product with order form</option><option value="collection"${p.type === 'collection' ? ' selected' : ''}>Several products</option></select></label>
    ${fld('Headline', 'title', p.title, 'required maxlength="90"')}${fld('Link name (English letters)', 'slug', p.slug, 'required pattern="[a-z0-9\\-]+" placeholder="smart-watch"')}
    <div data-only="product"${p.type === 'collection' ? ' hidden' : ''}>
      <label class="fld"><span>Product</span><select name="productId">${c.S.products.map((x) => `<option value="${e(x.id)}"${p.productId === x.id ? ' selected' : ''}>${e(x.name)}</option>`).join('')}</select></label>
      ${fld('Line under the headline', 'sub', p.sub, 'maxlength="160"')}${pic('Big picture (empty = product photo)', 'image', p.image)}
      ${area('Benefits, one per line', 'benefits', p.benefits)}${fld('Video link (MP4, or YouTube)', 'video', p.video)}
      ${area('Questions and answers', 'faq', p.faq, 'One per line: question | answer')}
      ${check('showReviews', 'Show published reviews', p.showReviews)}
      ${fld('Facebook Pixel ID for this page (optional)', 'pixel', p.pixel, 'inputmode="numeric"')}
    </div>
    <div data-only="collection"${p.type === 'collection' ? '' : ' hidden'}><div class="fld"><span>Products on this page</span>${c.S.products.map((x) => `<label class="toggle" style="padding:6px 0"><span>${e(x.name)}</span><input type="checkbox" name="ids" value="${e(x.id)}"${chosen.has(x.id) ? ' checked' : ''}></label>`).join('')}</div></div>
    ${check('active', 'Page is live', p.active !== false)}
    <button class="btn primary" type="submit">Save page</button></form>`);
}

/* ---------- SMS on status change ---------- */
const SMS_STATUS = [['confirmed', 'Order confirmed'], ['shipped', 'Order shipped'], ['delivered', 'Order delivered'], ['cancelled', 'Order cancelled']];
const SMS_START = { confirmed: '{name}, your order {order} is confirmed. Total Tk {total}.', shipped: 'Your order {order} has been shipped.', delivered: 'Your order {order} is delivered. Thank you.', cancelled: 'Your order {order} is cancelled.' };
function smsCard() {
  const s = st().sms || {}, t = s.text || SMS_START;
  return card('SMS to customers', `<form id="smsForm"><p class="muted">Connect your SMS company under "SMS company" on this page first. Use {name}, {order} and {total} in the text. An empty box sends nothing.</p>
    <label class="toggle" style="padding:6px 0"><span>Send SMS when the status changes</span><input type="checkbox" name="on"${s.on ? ' checked' : ''}></label>
    ${SMS_STATUS.map(([k, l]) => area(l, k, t[k], '', 2)).join('')}<button class="btn primary" type="submit">Save SMS</button></form>`);
}
async function sendSms(order, status) {
  const s = st().sms || {}, url = st().serverUrl, text = (s.text || SMS_START)[status];
  if (!s.on || !url || !text || c.db.isDemo) return;
  const message = text.replace('{name}', order.name || '').replace('{order}', order.orderId).replace('{total}', order.total);
  try {
    const token = await c.db.idToken();
    const r = await fetch(url + '/sms', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: order.phone, message }) });
    if (!r.ok) c.toast('SMS not sent: ' + ((await r.json().catch(() => ({}))).error || r.status), true);
  } catch { c.toast('SMS not sent: server did not answer', true); }
}

/* ---------- staff ---------- */
const ROLE_NAMES = { manager: 'Manager (everything except money setup, settings and staff)', orders: 'Order staff (orders, calls, customers)', content: 'Product staff (products, media, pages)' };
function staff() {
  const list = st().staff || [];
  return card('Staff logins', `<p class="muted"><b>1.</b> First make the login in Firebase Console &gt; Authentication &gt; Add user. <b>2.</b> Then add the same email here. <b>3.</b> To let them upload pictures, add the email to <code>STAFF_EMAILS</code> in Render.</p>
    <p class="muted">This hides menus. It does not protect the data until the final security rules are published.</p>
    ${list.map((m, i) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)"><b style="flex:1;min-width:0">${e(m.label)}</b><span class="pill">${e(m.role)}</span><button class="btn sm danger" data-act="staff-del" data-i="${i}">Remove</button></div>`).join('')}
    <form id="staffForm" style="margin-top:14px">${fld('Email', 'email', '', 'type="email" required autocomplete="off"')}<label class="fld"><span>Role</span><select name="role">${Object.entries(ROLE_NAMES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><button class="btn primary" type="submit">Add staff</button></form>`);
}

/* ---------- guide ---------- */
const GUIDE = [
  ['Add a product', 'Categories → add the category first. Then Products → + Add product → name, price, category, photos, video → Save product. Buying price gives you real profit.'],
  ['Colour and size', 'In the product form write the colours and sizes with commas. The customer must pick one before adding to cart.'],
  ['A new order', 'Orders → open it → call the customer → Mark as Confirmed → send to courier → Shipped → Delivered.'],
  ['Risky numbers', 'Inside an order, Customer risk shows that number’s history in your shop. Block the number there if needed.'],
  ['Lost carts', 'Lost carts lists people who typed a phone number but did not order. Call them and press Create order.'],
  ['Ads', 'Landing pages → + New page → Save → Copy link → use it in your ad. Add your Pixel ID in Integrations.'],
  ['Banners and texts', 'Site content changes banners, shop name, footer, policy pages, search words and old links.'],
  ['Profit', 'Profit and expenses: write ad cost, rent and salary there. Sales minus all costs is the real profit.'],
  ['Backup', 'Settings → Download backup. Do it every week and keep the file somewhere safe.']
];
const guide = () => card('How to use this panel', GUIDE.map(([t, d], i) => `<details${i ? '' : ' open'}><summary><b>${t}</b></summary><p class="muted">${d}</p></details>`).join(''));

// Small PNG (keeps a clear background), stored with the settings. An icon is made square.
async function brandImage(file, square) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let w = square ? 128 : 420;
    for (;;) {
      const cv = document.createElement('canvas'), k = Math.min(1, w / img.width, (square ? w : w / 3) / img.height);
      cv.width = square ? w : Math.max(1, Math.round(img.width * k));
      cv.height = square ? w : Math.max(1, Math.round(img.height * k));
      const s = square ? Math.min(w / img.width, w / img.height) : k;
      cv.getContext('2d').drawImage(img, (cv.width - img.width * s) / 2, (cv.height - img.height * s) / 2, img.width * s, img.height * s);
      const out = cv.toDataURL('image/png');
      if (out.length < 90000 || w < 100) return out;
      w = Math.round(w * 0.8);
    }
  } finally { URL.revokeObjectURL(url); }
}

const COLOR_START = { new: '#465fff', confirmed: '#f79009', shipped: '#7a5af8', delivered: '#12b76a', hold: '#667085', cancelled: '#f04438', returned: '#b42318' };
function colorsCard() {
  const saved = st().statusColors || {};
  return card('Order status colours', `<form id="colorForm"><div class="row2">${Object.entries(c.STATUS).map(([k, l]) => `<label class="fld"><span>${e(l)}</span><input type="color" name="${k}" value="${e(saved[k] || COLOR_START[k])}" style="height:42px;padding:4px"></label>`).join('')}</div>
    <div class="actions"><button class="btn primary" type="submit">Save colours</button><button class="btn" type="button" data-act="color-reset">Use the starting colours</button></div></form>`);
}

export function init(ctx) {
  c = ctx;
  c.X.extra.settings_colors = colorsCard;
  c.X.forms.colorForm = async (form, btn) => { c.busy(btn, true); await save({ statusColors: obj(form) }); c.toast('Colours saved'); c.render(); };
  c.X.acts['color-reset'] = async () => { await save({ statusColors: {} }); c.toast('Starting colours'); c.render(); };
  Object.assign(c.X.views, { content, landings, guide, staff });
  c.X.extra.integrations_b = smsCard;
  const prev = c.X.onStatus;
  c.X.onStatus = async (order, now, was) => { if (prev) await prev(order, now, was); if (now !== was) await sendSms(order, now); };
  c.X.forms.smsForm = async (form, btn) => {
    const v = obj(form), on = v.on === 'on'; delete v.on;
    c.busy(btn, true); await save({ sms: { on, text: v } }); c.toast('SMS saved'); c.render();
  };
  c.X.forms.staffForm = async (form, btn) => {
    const v = obj(form), email = v.email.toLowerCase(), hash = await c.hashEmail(email);
    const [name, host] = email.split('@');
    c.busy(btn, true);
    // only a fingerprint and a shortened form are stored, because the shop's settings can be read by anyone
    await save({ staff: [...(st().staff || []).filter((m) => m.hash !== hash), { hash, label: name.slice(0, 3) + '…@' + host, role: v.role }] });
    c.toast('Staff added'); c.render();
  };
  c.X.acts['staff-del'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again'; return; }
    await save({ staff: st().staff.filter((_, i) => i !== Number(el.dataset.i)) }); c.render();
  };
  Object.assign(c.X.acts, {
    'bn-edit': (el) => bannerSheet(el.dataset.i),
    'bn-del': async (el) => {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again'; return; }
      await save({ banners: banners().filter((_, i) => i !== Number(el.dataset.i)) }); c.render();
    },
    'lp-edit': (el) => pageSheet(el.dataset.i),
    'lp-del': async (el) => {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again'; return; }
      await save({ landings: pages().filter((_, i) => i !== Number(el.dataset.i)) }); c.render();
    },
    'lp-copy': async (el) => { const u = address(el.dataset.slug); try { await navigator.clipboard.writeText(u); c.toast('Link copied'); } catch { prompt('Copy this link', u); } }
  });
  c.X.forms.siteForm = async (form, btn) => {
    const v = obj(form);
    c.busy(btn, true);
    await save({ footText: v.footText, deliveryInfo: v.deliveryInfo, pages: { terms: v.pg_terms, privacy: v.pg_privacy, shipping: v.pg_shipping, return: v.pg_return } });
    c.toast('Saved'); c.render();
  };
  c.X.forms.brandForm = async (form, btn) => { c.busy(btn, true); await save({ siteName: obj(form).siteName }); c.toast('Name saved'); c.render(); };
  c.X.acts['brand-del'] = async (el) => { await save({ [el.dataset.k]: '' }); c.toast('Removed'); c.render(); };
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (!t.classList.contains('brandpic') || !t.files[0]) return;
    const k = t.dataset.k, file = t.files[0];
    t.value = '';
    try {
      await save({ [k]: await brandImage(file, k === 'favicon') });
      c.toast('Saved'); c.render();
    } catch { c.toast('Could not use that picture. Try a PNG or JPG.', true); }
  });
  c.X.forms.toolsForm = async (form, btn) => { const v = obj(form); c.busy(btn, true); await save({ synonyms: v.synonyms, redirects: v.redirects, orderLimit: Number(v.orderLimit) || 0 }); c.toast('Saved'); c.render(); };
  c.X.forms.bannerForm = async (form, btn) => {
    const v = obj(form);
    if (!v.image && !v.title) { c.toast('Add a picture or a headline', true); return; }
    const list = banners().slice(), i = form.dataset.i;
    if (i === '') list.push(v); else list[Number(i)] = v;
    c.busy(btn, true); await save({ banners: list }); c.toast('Banner saved'); c.closeSheet(); c.render();
  };
  c.X.forms.lpForm = async (form, btn) => {
    const v = obj(form), f = new FormData(form), i = form.dataset.i;
    const page = { ...v, ids: f.getAll('ids'), active: f.has('active'), showReviews: f.has('showReviews') };
    if (pages().some((p, n) => p.slug === page.slug && String(n) !== i)) { c.toast('Another page already uses that link name', true); return; }
    if (page.type === 'collection' && !page.ids.length) { c.toast('Choose at least one product', true); return; }
    if (page.type !== 'collection' && !page.productId) { c.toast('Add a product first', true); return; }
    const list = pages().slice();
    if (i === '') list.push(page); else list[Number(i)] = page;
    c.busy(btn, true); await save({ landings: list }); c.toast('Page saved'); c.closeSheet(); c.render();
  };
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.id === 'lpType') t.form.querySelectorAll('[data-only]').forEach((d) => (d.hidden = d.dataset.only !== t.value));
    if (!t.classList.contains('up') || !t.files[0]) return;
    const box = t.closest('.fld').querySelector(`[name="${t.dataset.for}"]`), file = t.files[0];
    const btn = t.form.querySelector('[type=submit]');
    t.value = '';
    if (btn) btn.disabled = true;
    c.toast('Uploading…');
    try {
      if (c.db.isDemo) { const { shrinkImage } = await import('../js/util.js?v=20261224211857'); box.value = await shrinkImage(file, 900, 0.75); }
      else box.value = await c.X.upload(file);
      c.toast('Picture added');
    } catch (ex) { c.toast(ex.message, true); }
    if (btn) btn.disabled = false;
  });
  if (/^#(content|landings|guide|staff)/.test(location.hash)) c.render();
}
