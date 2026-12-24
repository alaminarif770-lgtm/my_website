// Public shop data (products, settings, wish counts) kept in memory.
// A Firestore listener reads everything once, then only what changes. Orders and customers are never loaded here.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, onSnapshot } from 'firebase/firestore';

export function startCache({ projectId, apiKey, db }) {
  const store = {};
  let body = null;
  const fs = db || getFirestore(initializeApp({ projectId, apiKey }));

  const rebuild = () => {
    const { products, settings, wishCounts } = store;
    if (!products || !settings || !wishCounts) { body = null; return; }
    const json = JSON.stringify({ ok: true, products, settings, wishCounts });
    body = { json, gzip: gzipSync(json), etag: `"${createHash('sha1').update(json).digest('base64url')}"` };
  };

  const watch = (key, ref, read, listen = onSnapshot) => {
    listen(ref, { includeMetadataChanges: true }, (snap) => {
      // fromCache = not confirmed by Firebase right now: answer "not ready" so the site reads Firebase itself.
      const next = snap.metadata.fromCache ? undefined : read(snap);
      if (JSON.stringify(next) === JSON.stringify(store[key])) return;
      store[key] = next;
      rebuild();
    }, (err) => {
      console.error('cache', key, err.code || err.message);
      delete store[key];
      rebuild();
      setTimeout(() => watch(key, ref, read, listen), 5 * 60_000).unref();
    });
  };

  return {
    start(listen) {
      watch('products', listen ? 'products' : collection(fs, 'products'), (s) => s.docs.map((d) => {
        const { cost, ...p } = d.data(); // the buying price is not sent to shoppers
        return { ...p, id: d.id };
      }), listen);
      watch('settings', listen ? 'settings' : doc(fs, 'settings', 'site'), (s) => (s.exists() ? s.data() : {}), listen);
      watch('wishCounts', listen ? 'wishCounts' : collection(fs, 'wishCounts'), (s) => Object.fromEntries(s.docs.map((d) => [d.id, Math.max(0, Number(d.data().n) || 0)])), listen);
      return this;
    },
    get: () => body
  };
}
