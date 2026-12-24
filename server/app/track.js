// Automatic courier mode: asks Steadfast about parcels on the way and marks delivered orders.
// Works only while "Update order status automatically" is on in Integrations.
import { read, vaultReady } from './vault.js';
import { get, patch, where } from './firestore.js';
import { news, sms } from './notify.js';

const SMS_DELIVERED = 'Your order {order} is delivered. Thank you.';
const PROBLEM = { cancelled: 'cancelled', partial_delivered: 'only partly delivered', hold: 'on hold' };
let running = false;

export async function syncCouriers() {
  if (!vaultReady) return { code: 503, error: 'The server key is not set up.' };
  const settings = (await get('settings/site')) || {};
  if (!settings.courierAuto) return { code: 400, error: 'Turn on automatic update in Integrations first.' };
  const k = await read('steadfast');
  if (!k) return { code: 400, error: 'Add your Steadfast keys in Integrations first.' };
  if (running) return { code: 429, error: 'Already checking, wait a moment.' };
  running = true;
  let checked = 0, delivered = 0, problems = 0, failed = 0;
  try {
    const orders = (await where('orders', 'status', ['confirmed', 'shipped'])).filter((o) => o.courier?.name === 'Steadfast' && /^\d{1,20}$/.test(String(o.courier.consignmentId || '')));
    for (const o of orders) {
      try {
        const r = await fetch('https://portal.packzy.com/api/v1/status_by_cid/' + o.courier.consignmentId, { headers: { 'Api-Key': k.apiKey, 'Secret-Key': k.secret }, signal: AbortSignal.timeout(15000) });
        const state = String((await r.json()).delivery_status || '').slice(0, 40);
        if (!r.ok || !state) { failed++; continue; }
        checked++;
        if (state === o.courier.state) continue;
        const change = { courier: { ...o.courier, state } };
        if (state === 'delivered') {
          change.status = 'delivered';
          change.timeline = [...(o.timeline || []), { t: 'Delivered (told by Steadfast)', at: Date.now() }];
        }
        await patch('orders/' + o.id, change, o.updateTime);
        if (state === 'delivered') {
          delivered++;
          await news('courier', `✅ Delivered: order ${o.id} (${o.name || ''})`).catch(() => {});
          const s = settings.sms || {}, text = s.text ? s.text.delivered : SMS_DELIVERED;
          if (s.on && text) await sms({ phone: o.phone, message: text.replace('{name}', o.name || '').replace('{order}', o.id).replace('{total}', o.total) }).catch(() => {});
        } else if (PROBLEM[state]) {
          problems++;
          await news('courier', `⚠️ Order ${o.id} (${o.name || ''}) is ${PROBLEM[state]} at Steadfast. Please check it.`).catch(() => {});
        }
      } catch (e) { failed++; console.error('courier', o.id, e.message); }
    }
  } finally { running = false; }
  return { code: 200, checked, delivered, problems, failed };
}

export function startTracking() {
  if (!vaultReady) return;
  const run = () => syncCouriers().catch((e) => console.error('courier', e.message));
  setTimeout(run, 30000).unref();
  setInterval(run, 30 * 60000).unref();
}
