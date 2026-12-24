// Small helpers for the database (REST), signed in as this server.
import { account, token } from './google.js';

const root = () => `https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents`;
const plain = (v) => ('stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue
  : 'timestampValue' in v ? v.timestampValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'mapValue' in v ? fields(v.mapValue.fields) : null);
export const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const value = (v) => (v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : typeof v === 'object' ? { mapValue: { fields: encode(v) } } : { stringValue: String(v) });
const encode = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, value(v)]));
const call = async (url, init = {}) => fetch(url, { ...init, headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000) });

export async function get(path) {
  const r = await call(`${root()}/${path}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Database read failed (' + r.status + ')');
  return fields((await r.json()).fields);
}
// Only the given fields change. With updateTime, nothing happens if someone else changed the record meanwhile.
export async function patch(path, data, updateTime) {
  const mask = Object.keys(data).map((k) => 'updateMask.fieldPaths=' + k).join('&');
  const only = updateTime ? 'currentDocument.updateTime=' + encodeURIComponent(updateTime) : 'currentDocument.exists=true';
  const r = await call(`${root()}/${path}?${mask}&${only}`, { method: 'PATCH', body: JSON.stringify({ fields: encode(data) }) });
  if (!r.ok) throw new Error('Database write failed (' + r.status + ')');
}
export async function where(collection, field, values) {
  const r = await call(root() + ':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], limit: 300,
    where: { fieldFilter: { field: { fieldPath: field }, op: 'IN', value: value(values) } } } }) });
  if (!r.ok) throw new Error('Database read failed (' + r.status + ')');
  return (await r.json()).filter((x) => x.document).map((x) => ({ id: x.document.name.split('/').pop(), updateTime: x.document.updateTime, ...fields(x.document.fields) }));
}
