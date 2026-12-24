// Needed so that browsers offer to install the shop. It keeps nothing: every page and file
// comes fresh from the internet, so an update of the site is seen at once.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
