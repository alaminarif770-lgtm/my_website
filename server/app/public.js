// What a customer who is not signed in may ask: where is my order. Needs both the order number and the phone on it.
import { get } from './firestore.js';

const digits = (v) => String(v || '').replace(/\D/g, '').replace(/^88/, '');
const NOT_FOUND = { code: 404, error: 'No order found with this number and phone.' };

export async function trackOrder(b) {
  const id = String(b.orderId || '').trim().toUpperCase(), phone = digits(b.phone);
  if (!/^[\w-]{4,30}$/.test(id) || !/^01\d{9}$/.test(phone)) return NOT_FOUND;
  const o = await get('orders/' + id);
  if (!o || digits(o.phone) !== phone) return NOT_FOUND;
  // only what the parcel's owner needs: no address, no name, no payment details
  return { code: 200, order: { orderId: id, status: o.status, createdAt: o.createdAt, total: o.total,
    items: (o.items || []).slice(0, 30).map((i) => ({ name: i.name, qty: i.qty })),
    courier: o.courier?.trackingCode ? { name: o.courier.name || '', trackingCode: o.courier.trackingCode } : null } };
}
