import { CONFIG } from './config.js?v=20261224184925';
import * as db from './db.js?v=20261224184925';
import { $, esc, bn, money, toast, isValidPhone, normalizePhone } from './util.js?v=20261224184925';
import { mountChrome, hydrate, hideBoot, state, whenUser } from './common.js?v=20261224184925';
import { icon } from './icons.js?v=20261224184925';

mountChrome({ page: 'help' });
document.title = 'সহায়তা | ' + CONFIG.siteName;

const FAQ = [
  ['অর্ডার করতে কি অ্যাকাউন্ট লাগবে?', 'না। অ্যাকাউন্ট ছাড়াই অর্ডার করা যায়। তবে অ্যাকাউন্ট থাকলে অর্ডারের অবস্থা দেখা, ঠিকানা সেভ রাখা আর উইশলিস্ট সব ডিভাইসে পাওয়া যায়।'],
  ['পেমেন্ট কীভাবে করব?', 'এখন শুধু ক্যাশ অন ডেলিভারি। জিনিস হাতে পেয়ে, দেখে টাকা দেবেন।'],
  ['ডেলিভারি চার্জ কত?', `ঢাকার ভেতরে ${money(CONFIG.delivery.dhaka)}, ঢাকার বাইরে ${money(CONFIG.delivery.outside)}। জেলা বাছলে চেকআউটে নিজে থেকে হিসাব হয়।`],
  ['কত দিনে পণ্য পৌঁছাবে?', 'অর্ডার কনফার্ম হলে ঢাকার ভেতরে সাধারণত ১–২ দিন, ঢাকার বাইরে ৩–৫ দিন।'],
  ['সাইজ বা মডেল না মিললে?', 'ডেলিভারির পর ৭ দিনের মধ্যে জানালে বদলে দেওয়া হবে।'],
  ['অর্ডার বাতিল করতে চাই', 'অ্যাকাউন্ট থেকে অর্ডার দিলে "আমার অর্ডার" পাতা থেকে নতুন অবস্থায় থাকা অর্ডার নিজেই বাতিল করা যায়। পাঠানো হয়ে গেলে আমাদের জানান।']
];

function render() {
  const contacts = [];
  if (CONFIG.hotline) contacts.push(`<a class="ct" href="tel:${esc(CONFIG.hotline)}">${icon('phone', 24)}<strong>কল করুন</strong><span>${esc(bn(CONFIG.hotline))}</span></a>`);
  if (CONFIG.whatsapp) contacts.push(`<a class="ct" href="https://wa.me/${esc(CONFIG.whatsapp)}" target="_blank" rel="noopener">${icon('chat', 24)}<strong>WhatsApp</strong><span>সরাসরি মেসেজ</span></a>`);
  if (CONFIG.messenger) contacts.push(`<a class="ct" href="${esc(CONFIG.messenger)}" target="_blank" rel="noopener">${icon('chat', 24)}<strong>মেসেঞ্জার</strong><span>পেজে মেসেজ</span></a>`);
  if (CONFIG.email) contacts.push(`<a class="ct" href="mailto:${esc(CONFIG.email)}">${icon('mail', 24)}<strong>ইমেইল</strong><span>${esc(CONFIG.email)}</span></a>`);
  contacts.push(`<a class="ct" href="account.html#orders">${icon('package', 24)}<strong>আমার অর্ডার</strong><span>অবস্থা দেখুন</span></a>`);

  $('#helpMain').innerHTML = `
    <div class="cp-head"><h1>সহায়তা ও যোগাযোগ</h1></div>
    <div class="ct-grid">${contacts.join('')}</div>

    <div class="help-cols">
      <section id="faq" aria-labelledby="faqT">
        <h2 id="faqT" class="mini-h">সাধারণ প্রশ্ন</h2>
        <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}${icon('down', 18)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
      </section>

      <section id="message" aria-labelledby="msgT">
        <form class="form card-form" id="msgForm" novalidate>
          <h2 id="msgT" class="mini-h">আমাদের মেসেজ পাঠান</h2>
          <div class="field"><label for="mName">আপনার নাম</label><input id="mName" autocomplete="name" required></div>
          <div class="field"><label for="mPhone">মোবাইল নম্বর</label><input id="mPhone" type="tel" inputmode="numeric" placeholder="01XXXXXXXXX" autocomplete="tel" required></div>
          <div class="field"><label for="mText">কী জানতে চান?</label><textarea id="mText" rows="4" maxlength="800" required></textarea></div>
          <span class="err hide" id="mErr" role="alert"></span>
          <button class="btn" id="mBtn" type="submit">${icon('mail', 19)} মেসেজ পাঠান</button>
        </form>
      </section>
    </div>`;
  hydrate();
  prefill();
  if (location.hash === '#message' || location.hash === '#faq') setTimeout(() => $(location.hash)?.scrollIntoView(), 60);
}

function prefill() {
  if (!$('#mName')) return;
  if (state.user) {
    if (!$('#mName').value) $('#mName').value = state.profile.name || state.user.name || '';
    if (!$('#mPhone').value) $('#mPhone').value = state.profile.phone || '';
  }
}

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'msgForm') return;
  e.preventDefault();
  const err = $('#mErr');
  const name = $('#mName').value.trim();
  const phone = $('#mPhone').value;
  const text = $('#mText').value.trim();
  err.classList.add('hide');
  if (!name || !isValidPhone(phone) || text.length < 5) {
    err.textContent = 'নাম, ১১ অঙ্কের মোবাইল নম্বর আর আপনার প্রশ্ন লিখুন।';
    err.classList.remove('hide');
    return;
  }
  const btn = $('#mBtn');
  btn.disabled = true;
  try {
    await db.sendMessage({ name, phone: normalizePhone(phone), text, ...(state.user ? { uid: state.user.uid } : {}), status: 'new' });
    $('#msgForm').reset();
    toast('মেসেজ পাঠানো হয়েছে। আমরা শীঘ্রই জানাব।');
  } catch (ex) {
    console.error(ex);
    err.textContent = 'মেসেজ যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।';
    err.classList.remove('hide');
  } finally {
    btn.disabled = false;
  }
});

render();
hideBoot();
whenUser(prefill);
