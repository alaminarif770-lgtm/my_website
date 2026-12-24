// Analytics: real numbers from your orders, with date filters, profit and charts.
let c;
const DAY = 864e5;
const st = { range: '30d', from: '', to: '' };
const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['custom', 'Custom range']];
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

function bounds() {
  const now = Date.now(), t0 = startOfDay(now), d = new Date();
  switch (st.range) {
    case 'today': return [t0, now];
    case 'yesterday': return [t0 - DAY, t0 - 1];
    case '7d': return [t0 - 6 * DAY, now];
    case 'month': return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), now];
    case 'lastmonth': return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime() - 1];
    case 'year': return [new Date(d.getFullYear(), 0, 1).getTime(), now];
    case 'custom': {
      const a = st.from ? new Date(st.from + 'T00:00:00').getTime() : t0 - 29 * DAY;
      const b = st.to ? new Date(st.to + 'T23:59:59').getTime() : now;
      return [a, Math.max(a, b)];
    }
    default: return [t0 - 29 * DAY, now];
  }
}
const live = (o) => !['cancelled', 'returned', 'refunded'].includes(o.status) && o.paymentStatus !== 'refunded';
const costOf = (i) => (i.cost !== undefined ? Number(i.cost) : Number((c.S.products.find((p) => p.id === i.id) || {}).cost));

function stats(from, to) {
  const all = c.S.orders.filter((o) => Number(o.createdAt) >= from && Number(o.createdAt) <= to);
  const ok = all.filter(live);
  const revenue = ok.reduce((t, o) => t + (Number(o.total) || 0), 0);
  let profit = 0, known = 0, lines = 0, items = 0;
  ok.forEach((o) => {
    let p = -(Number(o.discount) || 0);
    (o.items || []).forEach((i) => {
      const q = Number(i.qty) || 0, cost = costOf(i);
      items += q; lines++;
      if (Number.isFinite(cost) && cost > 0) { known++; p += ((Number(i.price) || 0) - cost) * q; } else p += 0;
    });
    profit += p;
  });
  const firstSeen = {};
  c.S.orders.forEach((o) => { const k = (o.email || o.phone || '').toLowerCase(); if (k && (!firstSeen[k] || o.createdAt < firstSeen[k])) firstSeen[k] = Number(o.createdAt); });
  const newCust = Object.values(firstSeen).filter((t) => t >= from && t <= to).length;
  return { all, ok, revenue, orders: ok.length, aov: ok.length ? Math.round(revenue / ok.length) : 0, profit: Math.round(profit), coverage: lines ? known / lines : 0, items, newCust,
    cancelled: all.filter((o) => o.status === 'cancelled').length, refunded: all.filter((o) => o.status === 'refunded' || o.paymentStatus === 'refunded').length, pending: all.filter((o) => o.status === 'new').length, delivered: all.filter((o) => o.status === 'delivered').length };
}
const delta = (a, b) => (!b ? (a ? '+100%' : '0%') : (a >= b ? '+' : '') + Math.round(((a - b) / b) * 100) + '%');
const dcls = (a, b) => (a >= b ? 'up' : 'down');

/* ---------- tiny SVG charts ---------- */
const nice = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n)));
function buckets(from, to, list, pick) {
  const days = Math.max(1, Math.round((to - from) / DAY));
  const monthly = days > 62;
  const keys = [], map = new Map();
  const key = (t) => { const d = new Date(t); return monthly ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') : d.toISOString().slice(0, 10); };
  if (monthly) { const d = new Date(from); d.setDate(1); while (d.getTime() <= to) { keys.push(key(d)); d.setMonth(d.getMonth() + 1); } } else { for (let t = startOfDay(from); t <= to; t += DAY) keys.push(key(t)); }
  keys.forEach((k) => map.set(k, 0));
  list.forEach((o) => { const k = key(Number(o.createdAt)); if (map.has(k)) map.set(k, map.get(k) + pick(o)); });
  const label = (k) => (monthly ? new Date(k + '-01').toLocaleDateString('en-GB', { month: 'short' }) : new Date(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  return keys.map((k) => ({ k, v: map.get(k), l: label(k) }));
}
function area(b, color, fmt) {
  const W = 640, H = 220, L = 46, B = 26, T = 10, R = 10, max = Math.max(1, ...b.map((x) => x.v));
  const x = (i) => L + (b.length === 1 ? (W - L - R) / 2 : (i / (b.length - 1)) * (W - L - R));
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const pts = b.map((p, i) => [x(i), y(p.v)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const gid = 'a' + Math.random().toString(36).slice(2, 7);
  const grid = (max < 4 ? [0, 1] : [0, 0.5, 1]).map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}" class="gl"/><text x="${L - 6}" y="${y(max * f) + 4}" text-anchor="end" class="gt">${nice(max * f)}</text>`).join('');
  const step = Math.ceil(b.length / 7);
  const xl = b.map((p, i) => (i % step === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="gt">${p.l}</text>` : '')).join('');
  const dots = b.length <= 31 ? pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${color}" stroke-width="2"><title>${b[i].l}: ${fmt(b[i].v)}</title></circle>`).join('') : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${line} L${x(b.length - 1)} ${H - B} L${x(0)} ${H - B} Z" fill="url(#${gid})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>${dots}${xl}</svg>`;
}
function bars(b, color) {
  const W = 640, H = 200, L = 34, B = 26, T = 10, R = 6, max = Math.max(1, ...b.map((x) => x.v));
  const bw = (W - L - R) / b.length;
  const step = Math.ceil(b.length / 8);
  const grid = [0, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${T + (1 - f) * (H - T - B)}" y2="${T + (1 - f) * (H - T - B)}" class="gl"/><text x="${L - 6}" y="${T + (1 - f) * (H - T - B) + 4}" text-anchor="end" class="gt">${nice(max * f)}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${grid}${b.map((p, i) => { const h = (p.v / max) * (H - T - B); return `<rect x="${L + i * bw + bw * 0.15}" y="${H - B - h}" width="${bw * 0.7}" height="${Math.max(h, p.v ? 2 : 0)}" fill="${color}"><title>${p.l}: ${p.v}</title></rect>${i % step === 0 ? `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle" class="gt">${p.l}</text>` : ''}`; }).join('')}</svg>`;
}
const PAL = ['#5b3fd9', '#4680ff', '#3aa76d', '#ffa62b', '#ff5370', '#7a5cf0', '#14b8a6'];
function donut(parts) {
  const total = parts.reduce((t, p) => t + p.v, 0);
  if (!total) return '<div class="empty" style="padding:24px"><b>No data</b>for this period</div>';
  let a0 = -Math.PI / 2;
  const R = 62, r = 38, cx = 80, cy = 80;
  const arcs = parts.map((p, i) => {
    const a1 = a0 + (p.v / total) * Math.PI * 2 - (parts.length > 1 ? 0.02 : 0);
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const pt = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
    const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, r), [x3, y3] = pt(a0, r);
    const d = parts.length === 1 ? `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}L${cx - 0.01} ${cy - r}A${r} ${r} 0 1 0 ${cx} ${cy - r}Z` : `M${x0} ${y0}A${R} ${R} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${big} 0 ${x3} ${y3}Z`;
    a0 += (p.v / total) * Math.PI * 2;
    return `<path d="${d}" fill="${PAL[i % PAL.length]}"><title>${p.l}: ${p.v}</title></path>`;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 160 160" role="img">${arcs}<text x="80" y="78" text-anchor="middle" class="dn">${total}</text><text x="80" y="94" text-anchor="middle" class="gt">total</text></svg><ul>${parts.map((p, i) => `<li><i style="background:${PAL[i % PAL.length]}"></i>${p.l}<b>${p.v}</b></li>`).join('')}</ul></div>`;
}
function hbars(list, fmt) {
  const max = Math.max(1, ...list.map((x) => x.v));
  return list.length ? list.map((x, i) => `<div class="bar-row"><span>${c.esc(x.l)}</span><span>${fmt(x.v)}</span><div class="tr"><i style="width:${Math.round((x.v / max) * 100)}%;background:${PAL[i % PAL.length]}"></i></div></div>`).join('') : '<div class="empty" style="padding:24px"><b>No data</b>for this period</div>';
}

// What customers are interested in right now (all time, one count per visit).
let seen = null;
function interest(field, title, unit) {
  const list = (seen || []).map((x) => ({ l: (c.S.products.find((p) => p.id === x.id) || {}).name, v: Number(x[field]) || 0 })).filter((x) => x.l && x.v).sort((a, b) => b.v - a.v).slice(0, 6);
  return `<section class="card"><h2>${title} <span class="muted">${unit}, all time</span></h2>${hbars(list, c.num).replace('for this period', 'yet')}</section>`;
}

function view() {
  if (seen === null) {
    seen = [];
    c.db.colList('stats').then((l) => { seen = l; if (l.length) c.render(); }).catch(() => {});
  }
  const { money, num, esc } = c;
  const [from, to] = bounds();
  const len = to - from;
  const cur = stats(from, to), prev = stats(from - len - 1, from - 1);
  const profitTxt = cur.coverage === 0 ? '—' : money(cur.profit);
  const now = Date.now(), t0 = startOfDay(now), d = new Date();
  const quick = [['Today', t0], ['This week', t0 - 6 * DAY], ['This month', new Date(d.getFullYear(), d.getMonth(), 1).getTime()], ['This year', new Date(d.getFullYear(), 0, 1).getTime()]].map(([l, t]) => `<div class="qs"><span>${l}</span><b>${money(c.S.orders.filter((o) => live(o) && Number(o.createdAt) >= t).reduce((s, o) => s + (Number(o.total) || 0), 0))}</b></div>`).join('');
  const cat = {}, prod = {}, pay = {}, stat = {};
  cur.ok.forEach((o) => {
    (o.items || []).forEach((i) => {
      const p = c.S.products.find((x) => x.id === i.id);
      const k = (p && p.category) || 'Other';
      cat[k] = (cat[k] || 0) + (Number(i.price) || 0) * (Number(i.qty) || 0);
      prod[i.name] = prod[i.name] || { q: 0, r: 0 };
      prod[i.name].q += Number(i.qty) || 0; prod[i.name].r += (Number(i.price) || 0) * (Number(i.qty) || 0);
    });
    const m = o.payment === 'cod' || !o.payment ? 'Cash on delivery' : o.payMethod || 'Online';
    pay[m] = (pay[m] || 0) + 1;
  });
  cur.all.forEach((o) => { stat[c.STATUS[o.status] || o.status] = (stat[c.STATUS[o.status] || o.status] || 0) + 1; });
  const topP = Object.entries(prod).sort((a, b) => b[1].r - a[1].r).slice(0, 6);
  const rev = buckets(from, to, cur.ok, (o) => Number(o.total) || 0);
  const ord = buckets(from, to, cur.ok, () => 1);
  const firstSeen = {};
  c.S.orders.forEach((o) => { const k = (o.email || o.phone || '').toLowerCase(); if (k && (!firstSeen[k] || o.createdAt < firstSeen[k])) firstSeen[k] = Number(o.createdAt); });
  const cust = buckets(from, to, Object.values(firstSeen).map((t) => ({ createdAt: t })), () => 1);
  let run = Object.values(firstSeen).filter((t) => t < from).length;
  const grow = cust.map((p) => ({ ...p, v: (run += p.v) }));
  const kp = (label, val, a, b, extra) => `<div class="kp"><span>${label}</span><b>${val}</b>${b === undefined ? '' : `<em class="${dcls(a, b)}">${delta(a, b)} <small>vs previous</small></em>`}${extra || ''}</div>`;
  const cov = cur.orders && cur.coverage < 1 ? `<div class="banner" style="margin-bottom:16px;box-shadow:none">Profit uses the <b>buying price</b> of each product. ${cur.coverage === 0 ? 'No buying prices are set yet.' : Math.round(cur.coverage * 100) + '% of sold items have one.'} Add it when you edit a product.</div>` : '';
  return `<section class="card"><div class="tools" style="border:0"><select id="anRange">${RANGES.map(([k, l]) => `<option value="${k}"${st.range === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    ${st.range === 'custom' ? `<input type="date" id="anFrom" value="${esc(st.from)}"><input type="date" id="anTo" value="${esc(st.to)}">` : ''}
    <span class="muted" style="align-self:center;flex:2 1 160px">${new Date(from).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} – ${new Date(to).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
    <button class="btn sm" data-act="an-csv">Export CSV</button><button class="btn sm" data-act="an-print">Print</button></div></section>
  <div class="qrow">${quick}</div>${cov}
  <div class="kps">${kp('Revenue', money(cur.revenue), cur.revenue, prev.revenue)}${kp('Orders', num(cur.orders), cur.orders, prev.orders)}${kp('Average order', money(cur.aov), cur.aov, prev.aov)}${kp('Profit', profitTxt, cur.profit, prev.profit)}${kp('New customers', num(cur.newCust), cur.newCust, prev.newCust)}${kp('Items sold', num(cur.items), cur.items, prev.items)}${kp('Cancelled', num(cur.cancelled), cur.cancelled, prev.cancelled)}${kp('Refunded', num(cur.refunded), cur.refunded, prev.refunded)}</div>
  <div class="dg mid"><section class="card"><h2>Revenue</h2><div class="cb">${area(rev, '#5b3fd9', money)}</div></section><section class="card"><h2>Order status</h2><div class="cb">${donut(Object.entries(stat).map(([l, v]) => ({ l, v })))}</div></section></div>
  <div class="dg mid"><section class="card"><h2>Orders per ${rev.length > 62 ? 'month' : 'day'}</h2><div class="cb">${bars(ord, '#4680ff')}</div></section><section class="card"><h2>Payment methods</h2><div class="cb">${donut(Object.entries(pay).map(([l, v]) => ({ l, v })))}</div></section></div>
  <div class="dg mid"><section class="card"><h2>Customer growth <span class="muted">total customers</span></h2><div class="cb">${area(grow, '#3aa76d', num)}</div></section><section class="card"><h2>Sales by category</h2>${hbars(Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l, v]) => ({ l, v })), money)}</section></div>
  <div class="dg mid">${interest('v', 'Most looked at', 'views')}${interest('c', 'Most added to cart', 'times')}</div>
  <section class="card"><h2>Top products</h2>${topP.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th>Sold</th><th class="r">Revenue</th></tr></thead><tbody>${topP.map(([n, v]) => `<tr><td><b>${esc(n)}</b></td><td data-l="Sold">${v.q}</td><td class="r" data-l="Revenue"><b>${money(v.r)}</b></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No sales in this period</b>Pick another date range.</div>'}</section>`;
}

export function csv(name, rows) {
  const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function init(ctx) {
  c = ctx;
  c.csv = csv;
  c.X.views.analytics = view;
  c.X.acts['an-csv'] = () => {
    const [from, to] = bounds();
    csv('orders-' + new Date().toISOString().slice(0, 10) + '.csv', [['Order', 'Date', 'Customer', 'Phone', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Total', 'Payment', 'Status'], ...c.S.orders.filter((o) => Number(o.createdAt) >= from && Number(o.createdAt) <= to).map((o) => [o.orderId, new Date(Number(o.createdAt)).toISOString(), o.name, o.phone, (o.items || []).map((i) => i.name + ' x' + i.qty).join('; '), o.subtotal, o.discount || 0, o.delivery, o.total, o.payMethod || o.payment, o.status])]);
  };
  c.X.acts['an-print'] = () => window.print();
  document.addEventListener('change', (e) => {
    if (e.target.id === 'anRange') { st.range = e.target.value; c.render(); }
    else if (e.target.id === 'anFrom') { st.from = e.target.value; c.render(); }
    else if (e.target.id === 'anTo') { st.to = e.target.value; c.render(); }
  });
  c.render();
}
