// Reads a bKash, Nagad or Rocket message. Kept on the server so the rules can change without a new app.

// The sender's name has to be exactly the company's. A message from an ordinary number is never money.
export function walletOf(sender) {
  const s = String(sender || '').trim().toLowerCase();
  if (s === 'bkash') return 'bKash';
  if (s === 'nagad') return 'Nagad';
  if (s === '16216' || s === 'rocket') return 'Rocket';
  return '';
}

const money = (re, text) => {
  const m = re.exec(text);
  const n = m ? Number(m[1].replace(/,/g, '')) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function parseSms(sender, body) {
  const wallet = walletOf(sender);
  const text = String(body || '').replace(/\s+/g, ' ').trim();
  if (!wallet || !text) return null;
  const trx = /(?:TrxID|TxnID|TxnId|TxID)\s*[:.]?\s*([A-Za-z0-9]{6,20})/i.exec(text)?.[1]?.toUpperCase();
  if (!trx) return null;
  const out = /you have sent|send money|cash ?out|payment (of|to)\b|payment tk [\d,.]+ (to|is successful)|payment successful|recharge|bill pay|sent to|transferred to/i.test(text);
  const received = /you have received|money received|cash ?in\b|received from|tk ?[\d,.]+ received/i.test(text);
  if (!out && !received) return null;
  // the first amount that is not the fee or the balance
  const rest = text.replace(/(balance|fee|charge)\s*:?\s*(tk|bdt)?\.?\s*[\d,]+(\.\d+)?/gi, ' ');
  const amount = money(/(?:Tk|BDT)\.?\s*:?\s*([\d,]+(?:\.\d+)?)/i, rest);
  if (!(amount > 0)) return null;
  return {
    wallet, trx, amount,
    type: out ? 'out' : 'in',
    balance: money(/balance\s*:?\s*(?:tk|bdt)?\.?\s*([\d,]+(?:\.\d+)?)/i, text),
    from: /(?:from|sender)\s*(?:a\/c)?\s*:?\s*(?:\+?88)?(01[\d*Xx]{9})/i.exec(text)?.[1] || ''
  };
}
