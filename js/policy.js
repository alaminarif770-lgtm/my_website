import * as db from './db.js?v=20261224213325';
import { CONFIG } from './config.js?v=20261224213325';
import { $, esc, money } from './util.js?v=20261224213325';
import { mountChrome, hideBoot } from './common.js?v=20261224213325';
import { icon } from './icons.js?v=20261224213325';

mountChrome({ page: 'policy' });

const D = CONFIG.delivery;
const NAME = CONFIG.siteName;
const UPDATED = '19 December 2026';

// Plain starting texts. Review them with your own business rules before real customers rely on them.
const PAGES = {
  terms: {
    title: 'Terms and Conditions',
    intro: `By using ${NAME} and placing an order you agree to the terms below. Please read them before you order.`,
    sections: [
      ['Orders', ['An order is confirmed when our team accepts it. We may call or message you on the phone number you give to confirm the order.', 'Please enter your name, phone number and full address correctly. We cannot deliver an order with wrong or missing details.']],
      ['Prices and payment', ['Prices are shown in Bangladeshi Taka (Tk) and may change without notice. The price shown at checkout is the price you pay.', `The delivery charge is ${money(D.dhaka)} inside Dhaka and ${money(D.outside)} outside Dhaka.`, 'You can pay by Cash on Delivery. Online payment through bKash, Nagad or Rocket needs the correct TrxID. We confirm the payment before shipping.']],
      ['Cancellation', ['You can cancel an order from My orders while it is still new. After it is shipped, please follow the Return and Refund Policy.']],
      ['Your account', ['Keep your password private. You are responsible for what happens under your account.']],
      ['Changes', ['We may update these terms from time to time. The date at the top shows the latest version.']]
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    intro: `${NAME} respects your privacy. This page explains what we collect and why.`,
    sections: [
      ['What we collect', ['Your name, phone number, email address and delivery addresses.', 'Your orders, cart, wishlist and messages you send us.', 'Which products you look at or search for, so that we can show you similar ones first.']],
      ['How we use it', ['To confirm and deliver your orders, to contact you about them, and to give you support.', 'To keep your cart and wishlist in your account on every device you use.']],
      ['Sharing', ['We share your name, phone number and address with delivery partners only to deliver your order.', 'We do not sell your personal information.']],
      ['Security', ['Your account is protected by a password. Please choose a strong one and do not share it.']],
      ['Your choices', ['You can edit your profile and addresses from your account at any time. To delete your account, contact us from the Contact page.']]
    ]
  },
  shipping: {
    title: 'Shipping Policy',
    intro: `We deliver all over Bangladesh. Here is how delivery works at ${NAME}.`,
    sections: [
      ['Delivery charge', [`Inside Dhaka: ${money(D.dhaka)}.`, `Outside Dhaka: ${money(D.outside)}.`, 'The charge is added at checkout, after you choose your district.']],
      ['Delivery time', ['Inside Dhaka: usually 1 to 3 working days.', 'Outside Dhaka: usually 3 to 5 working days.', 'Holidays, bad weather and courier delays can add some time.']],
      ['Cash on Delivery', ['You pay the courier in cash when the order arrives. Please keep the exact amount ready.']],
      ['When your parcel arrives', ['Check the parcel in front of the delivery person. If it is damaged or wrong, tell us right away and see the Return and Refund Policy.']]
    ]
  },
  return: {
    title: 'Return, Replacement and Refund Policy',
    intro: `We want you to be happy with every order. If something is wrong, this is what you can do.`,
    sections: [
      ['When you can return', ['The product is wrong, damaged or defective when it arrives.', 'The product is very different from its description or pictures.', 'Please tell us within 3 days of delivery, with clear photos or a short video of the parcel and the product.']],
      ['When we cannot accept a return', ['The product was used, washed or damaged after delivery.', 'The original packaging, tags or accessories are missing.', 'Personal care items that have been opened.']],
      ['Replacement', ['After we check your request, we send a replacement if the product is available. Delivery charge for a replacement caused by our mistake is on us.']],
      ['Refund', ['If a replacement is not possible, we refund the product price.', 'Refunds are sent to your bKash, Nagad or Rocket number within 7 working days after we receive the product.']],
      ['How to ask', ['Open the Contact page and send us your order number and photos. You can also reach us on WhatsApp when it is available.']]
    ]
  }
};

const key = new URLSearchParams(location.search).get('p');
const pg = { ...(PAGES[key] || PAGES.terms) };
// Text written in Admin > Site content replaces the starting text. "## " starts a new heading.
const own = String((db.cachedSettings().pages || {})[PAGES[key] ? key : 'terms'] || '').trim();
if (own) {
  pg.intro = '';
  pg.sections = [];
  own.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
    if (l.startsWith('## ')) pg.sections.push([l.slice(3), []]);
    else if (pg.sections.length) pg.sections[pg.sections.length - 1][1].push(l);
    else pg.intro += l + ' ';
  });
}
document.title = `${pg.title} | ${NAME}`;

$('#policyMain').innerHTML = `
  <section class="pol-hero"><h1>${esc(pg.title)}</h1><i></i></section>
  <div class="wrap pol">
    <nav class="crumb" aria-label="Breadcrumb"><a href="index.html">Home</a>${icon('right', 14)}<span>${esc(pg.title)}</span></nav>
    <p class="pol-date">Last updated: ${UPDATED}</p>
    <p class="pol-intro">${esc(pg.intro)}</p>
    ${pg.sections.map(([h, items], i) => `<section><h2>${i + 1}. ${esc(h)}</h2><ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`).join('')}
    <div class="pol-links">${Object.entries(PAGES).map(([k, v]) => `<a class="btn ghost small" href="policy.html?p=${k}" ${PAGES[key] ? (k === key ? 'aria-current="page"' : '') : k === 'terms' ? 'aria-current="page"' : ''}>${esc(k==='return'?'Return & Refund':v.title)}</a>`).join('')}</div>
  </div>`;
hideBoot();
