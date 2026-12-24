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
  return card('Home page banners', `<p class="muted">With no banner here the shop shows its starting banners. Wide pictures look best.</p>
    ${banners().map((b, i) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">${b.image ? `<img src="${e(b.image)}" alt="" style="width:72px;height:44px;object-fit:cover">` : ''}<b style="flex:1;min-width:0">${e(b.title || 'Picture only')}</b><button class="btn sm" data-act="bn-edit" data-i="${i}">Edit</button><button class="btn sm danger" data-act="bn-del" data-i="${i}">Delete</button></div>`).join('')}
    <div class="actions"><button class="btn primary" data-act="bn-edit" data-i="">+ Add banner</button></div>`)
    + card('Shop name and texts', `<form id="siteForm">${fld('Shop name', 'siteName', s.siteName, `placeholder="${e(c.CONFIG.siteName)}" maxlength="30"`)}
      ${area('Footer text', 'footText', s.footText, '', 2)}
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

export function init(ctx) {
  c = ctx;
  Object.assign(c.X.views, { content, landings, guide });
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
    await save({ siteName: v.siteName, footText: v.footText, deliveryInfo: v.deliveryInfo, pages: { terms: v.pg_terms, privacy: v.pg_privacy, shipping: v.pg_shipping, return: v.pg_return } });
    c.toast('Saved'); c.render();
  };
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
      if (c.db.isDemo) { const { shrinkImage } = await import('../js/util.js?v=20261224130932'); box.value = await shrinkImage(file, 900, 0.75); }
      else box.value = await c.X.upload(file);
      c.toast('Picture added');
    } catch (ex) { c.toast(ex.message, true); }
    if (btn) btn.disabled = false;
  });
  if (/^#(content|landings|guide)/.test(location.hash)) c.render();
}
