// Parcel booking with the owner's own courier accounts. The keys stay on this server (locked in the vault).
import { read } from './vault.js';

const bad = (error, code = 400) => ({ code, error });
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const kg = (v) => Math.min(20, Math.max(0.1, Number(v) || 0.5));
const money = (v) => Math.max(0, Math.round(Number(v) || 0));
const send = async (url, headers, body) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', redirect: 'error', headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
};
// couriers say what is wrong in different places
const why = (j, name) => s(j?.message, 160) + (j?.errors ? ' ' + s(Object.values(j.errors).flat().join(' '), 160) : '') || name + ' refused the request';

async function steadfast(o) {
  const k = await read('steadfast');
  if (!k) return bad('Add your Steadfast keys in Integrations first.');
  const { ok, j } = await send('https://portal.packzy.com/api/v1/create_order', { 'Api-Key': k.apiKey, 'Secret-Key': k.secret },
    { invoice: s(o.orderId, 40), recipient_name: s(o.name, 100), recipient_phone: s(o.phone, 20), recipient_address: s(o.address, 250), cod_amount: money(o.cod), note: s([o.weight ? `Weight ${kg(o.weight)} kg` : '', o.note].filter(Boolean).join('. '), 200) });
  if (!ok || !j.consignment) return bad(why(j, 'Steadfast'), 502);
  return { code: 200, trackingCode: String(j.consignment.tracking_code), consignmentId: String(j.consignment.consignment_id) };
}

const PATHAO = 'https://api-hermes.pathao.com/aladdin/api/v1';
async function pathao(o) {
  const k = await read('pathao');
  if (!k?.email || !k?.storeId) return bad('Add your Pathao details (with email, password and Store ID) in Integrations first.');
  const login = await send(PATHAO + '/issue-token', {}, { client_id: k.clientId, client_secret: k.secret, username: k.email, password: k.password, grant_type: 'password' });
  if (!login.ok || !login.j.access_token) return bad('Pathao refused the login. Check the details in Integrations.', 502);
  const { ok, j } = await send(PATHAO + '/orders', { Authorization: 'Bearer ' + login.j.access_token }, {
    store_id: Number(k.storeId), merchant_order_id: s(o.orderId, 40), recipient_name: s(o.name, 100), recipient_phone: s(o.phone, 20), recipient_address: s(o.address, 220),
    delivery_type: 48, item_type: 2, item_quantity: Math.max(1, money(o.quantity)), item_weight: kg(o.weight), amount_to_collect: money(o.cod), item_description: s(o.items, 200), special_instruction: s(o.note, 200) });
  if (!ok || !j.data?.consignment_id) return bad(why(j, 'Pathao'), 502);
  return { code: 200, trackingCode: String(j.data.consignment_id), consignmentId: String(j.data.consignment_id) };
}

const REDX = 'https://openapi.redx.com.bd/v1.0.0-beta';
const redxHead = (k) => ({ 'API-ACCESS-TOKEN': 'Bearer ' + k.token.replace(/^Bearer\s+/i, '') });
let areas = null;
export async function redxAreas(word) {
  const k = await read('redx');
  if (!k) return bad('Add your RedX token in Integrations first.');
  const q = s(word, 40).toLowerCase();
  if (q.length < 3) return bad('Write at least 3 letters of the area or district, in English.');
  if (!areas || Date.now() - areas.at > 86400000) {
    const { ok, j } = await send(REDX + '/areas', redxHead(k));
    if (!ok || !Array.isArray(j.areas)) return bad(why(j, 'RedX'), 502);
    areas = { at: Date.now(), list: j.areas };
  }
  const hit = areas.list.filter((a) => `${a.name} ${a.district_name || ''} ${a.post_code || ''}`.toLowerCase().includes(q));
  return { code: 200, areas: hit.slice(0, 60).map((a) => ({ id: a.id, name: s(a.name, 80), district: s(a.district_name, 40) })) };
}
async function redx(o) {
  const k = await read('redx');
  if (!k) return bad('Add your RedX token in Integrations first.');
  if (!Number(o.areaId)) return bad('Choose the RedX delivery area.');
  const { ok, j } = await send(REDX + '/parcel', redxHead(k), {
    customer_name: s(o.name, 100), customer_phone: s(o.phone, 20), delivery_area: s(o.areaName, 80), delivery_area_id: Number(o.areaId), customer_address: s(o.address, 250),
    merchant_invoice_id: s(o.orderId, 40), cash_collection_amount: String(money(o.cod)), parcel_weight: Math.round(kg(o.weight) * 1000), value: String(money(o.value)), instruction: s(o.note, 200) });
  if (!ok || !j.tracking_id) return bad(why(j, 'RedX'), 502);
  return { code: 200, trackingCode: String(j.tracking_id), consignmentId: String(j.tracking_id) };
}

export const BOOK = { steadfast, pathao, redx };
