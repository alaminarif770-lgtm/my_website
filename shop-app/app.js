// Runs inside the app only, after each page of the shop has loaded.
(() => {
  if (window.__app) return; window.__app = true;
  const css = document.createElement('style');
  css.textContent = '#googleBtn,.foot-bottom a[href="admin/"]{display:none!important}#appOff{position:fixed;left:0;right:0;top:0;z-index:99999;background:#b91c1c;color:#fff;text-align:center;font:600 13px/28px sans-serif}';
  document.head.appendChild(css);
  // the invoice is a file download on the website; here it goes to the phone's print / save as PDF
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && this.href.startsWith('blob:') && window.ShopApp) {
      const name = this.download.replace(/\.html$/, '');
      fetch(this.href).then((r) => r.text()).then((t) => window.ShopApp.print(name, t));
      return;
    }
    return click.call(this);
  };
  const net = () => {
    let b = document.getElementById('appOff');
    if (navigator.onLine) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'appOff'; b.textContent = 'No internet connection'; document.body.appendChild(b); }
  };
  addEventListener('online', net); addEventListener('offline', net); net();
})();
