// Photos and videos in Cloudflare R2. The file goes from the browser straight to R2; our server only signs the address.
let c;
let files = null, err = '', loading = false, progress = '';
const MB = 1024 * 1024;
const size = (n) => (n >= MB ? (n / MB).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const isVideo = (k) => k.startsWith('videos/');

async function api(path, opt = {}) {
  const url = c.S.settings.serverUrl;
  if (!url) throw new Error('Save the Render server address in Integrations first.');
  const token = await c.db.idToken();
  let r;
  try { r = await fetch(url + path, { ...opt, headers: { ...opt.headers, ...(token ? { Authorization: 'Bearer ' + token } : {}) } }); }
  catch { throw new Error('Could not reach the server. Wait a minute if it was asleep, then try again.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Server error ' + r.status);
  return d;
}

const put = (url, blob, onProgress) => new Promise((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('Content-Type', blob.type);
  x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
  x.onload = () => (x.status < 300 ? ok() : fail(new Error('Upload refused (' + x.status + ')')));
  x.onerror = () => fail(new Error('Upload stopped. Check your connection and the bucket CORS rule.'));
  x.send(blob);
});

// Big phone photos are resized first. GIFs are sent as they are so they keep moving.
async function prepare(file) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const { shrinkImage } = await import('../js/util.js?v=20261224211114');
  return (await fetch(await shrinkImage(file, 1400, 0.82))).blob();
}

export async function upload(file, onProgress = () => {}) {
  const blob = await prepare(file);
  const d = await api('/media/sign', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: file.name, type: blob.type, size: blob.size }) });
  await put(d.url, blob, onProgress);
  files = null;
  return d.publicUrl;
}

const paint = () => { if (location.hash.startsWith('#media')) c.render(); };
async function load() {
  loading = true; err = '';
  try { files = (await api('/media')).files; } catch (e) { err = e.message; files = []; }
  loading = false; paint();
}
const used = (url) => c.S.products.filter((p) => [p.image, p.video, ...(p.images || [])].includes(url));

function view() {
  const e = c.esc;
  if (files === null && !loading) load();
  const total = (files || []).reduce((t, f) => t + f.size, 0);
  return `<section class="card p"><h2>Photos and videos ${files ? `<span class="muted">${files.length} file${files.length === 1 ? "" : "s"}, ${size(total)} used of 10 GB</span>` : ''}</h2>
  <div class="tools"><label class="btn primary sm" style="cursor:pointer">+ Upload<input id="mdFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" multiple hidden></label>
  <button class="btn sm" data-act="md-reload">Refresh</button><span class="muted" id="mdMsg">${e(progress)}</span></div>
  ${err ? `<div class="banner bad">${e(err)}</div>` : ''}
  ${files === null ? '<div class="empty"><span class="spin"></span></div>' : files.length ? `<div class="mgrid">${files.map((f) => `<figure>${isVideo(f.key) ? `<video src="${e(f.url)}" controls preload="metadata" playsinline></video>` : `<img src="${e(f.url)}" alt="" loading="lazy">`}<figcaption><small>${size(f.size)}${used(f.url).length ? ' · in use' : ''}</small><div class="actions"><button class="btn sm" data-act="md-copy" data-url="${e(f.url)}">Copy link</button><button class="btn sm danger" data-act="md-del" data-key="${e(f.key)}" data-url="${e(f.url)}">Delete</button></div></figcaption></figure>`).join('')}</div>` : err ? '' : '<div class="empty"><b>No files yet</b>Upload a photo or video to get its link.</div>'}</section>`;
}

export function init(ctx) {
  c = ctx;
  c.X.views.media = view;
  c.X.upload = upload;
  c.X.acts['md-reload'] = () => { files = null; c.render(); };
  c.X.acts['md-copy'] = async (el) => {
    try { await navigator.clipboard.writeText(el.dataset.url); c.toast('Link copied'); } catch { prompt('Copy this link', el.dataset.url); }
  };
  c.X.acts['md-del'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = used(el.dataset.url).length ? 'In use! Tap again' : 'Tap again'; return; }
    c.busy(el, true);
    try {
      await api('/media?key=' + encodeURIComponent(el.dataset.key), { method: 'DELETE' });
      files = files.filter((f) => f.key !== el.dataset.key); c.toast('Deleted'); c.render();
    } catch (e) { c.toast(e.message, true); c.busy(el, false); }
  };
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.id !== 'mdFile') return;
    const list = [...t.files];
    t.value = '';
    const say = (s) => { progress = s; const n = document.getElementById('mdMsg'); if (n) n.textContent = s; };
    let done = 0, failed = '';
    for (const f of list) {
      try { await upload(f, (p) => say(`Uploading ${done + 1} of ${list.length}: ${p}%`)); done++; } catch (e) { failed = e.message; }
    }
    say('');
    c.toast(failed || `${done} file${done === 1 ? '' : 's'} uploaded`, !!failed);
    files = null; paint();
  });
  if (location.hash.startsWith('#media')) c.render();
}
