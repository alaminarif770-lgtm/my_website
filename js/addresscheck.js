// Looks for signs that an order's address does not agree with itself, so the owner can call before sending.
// Nothing is refused: the customer orders as usual.
import { DISTRICTS } from './bd.js?v=20261224211857';
import { ENGLISH, upazilasOf } from './upazilas.js?v=20261224211857';

const OLD = { Cumilla: 'Comilla', Chattogram: 'Chittagong', Chittagong: 'Chattogram', Bogura: 'Bogra', Bogra: 'Bogura', Jashore: 'Jessore', Jessore: 'Jashore', Barishal: 'Barisal', Barisal: 'Barishal', Comilla: 'Cumilla' };
const plain = (s) => String(s || '').normalize('NFC');
// the name as its own word, and not as part of a road name ("Dhaka Road")
function mentions(text, name) {
  const word = plain(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const latin = /^[A-Za-z]/.test(name);
  const re = new RegExp(`(^|[^\\p{L}\\p{M}])${word}${latin ? '(?!\\p{L})' : '(?=$|[^\\p{L}\\p{M}]|র|ের|ে|তে)'}(?!(\\s*[-–]\\s*\\p{L}+)?\\s*-?\\s*(রোড|হাইওয়ে|মহাসড়ক|road|rd|highway|bus|বাস))`, 'iu');
  return re.test(text);
}

export function addressProblems(o) {
  const d = o?.district;
  if (!d || !DISTRICTS.includes(d)) return [];
  // the part we add ourselves (", জেলা: X") is left out
  const text = plain(o.address).replace(/,\s*জেলা:\s*[^,]*/g, '') + ' ' + plain(o.landmark) + ' ' + plain(o.postOffice);
  const out = [];
  for (const other of DISTRICTS) {
    // a district's name can also be an upazila here (Sherpur in Bogura)
    if (other === d || upazilasOf(d).some((u) => plain(u).startsWith(plain(other)))) continue;
    const names = [other, ENGLISH[other], OLD[ENGLISH[other]]].filter(Boolean);
    if (names.some((x) => mentions(text, x))) out.push(`The address mentions ${ENGLISH[other]}, but the district chosen is ${ENGLISH[d]}.`);
  }
  if (o.upazila && !upazilasOf(d).map(plain).includes(plain(o.upazila))) out.push(`"${o.upazila}" is not in the upazila list of ${ENGLISH[d]}.`);
  const mine = String(o.phone || '').slice(-10);
  const bn = text.replace(/[০-৯]/g, (x) => '০১২৩৪৫৬৭৮৯'.indexOf(x));
  const other = (bn.match(/01[3-9]\d{8}/g) || []).find((x) => x.slice(-10) !== mine);
  if (other) out.push(`Another phone number is written in the address: ${other}.`);
  return out;
}
