// Support ID: a short code each account gets once, so support can find the right person.
// First 8 letters come from the exact millisecond it was made, last 4 are random.
// Two IDs can only match if made in the same millisecond AND the random part also matches (1 in 1,048,576),
// so there is no need to look through existing IDs before making a new one.
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O, U: easy to read out on the phone
export function newSupportId(at = Date.now()) {
  let t = at - Date.UTC(2024, 0, 1), time = '';
  for (let i = 0; i < 8; i++) { time = ABC[t % 32] + time; t = Math.floor(t / 32); }
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % 32]).join('');
  return `${time.slice(0, 4)}-${time.slice(4)}-${rnd}`;
}
