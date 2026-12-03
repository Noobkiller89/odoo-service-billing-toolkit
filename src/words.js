// Amount in words (Spanish, USD) for printing on checks: 1234.56 -> "MIL DOSCIENTOS TREINTA Y CUATRO CON 56/100 DOLARES"
const UN = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE',
  'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUN', 'VEINTIDOS', 'VEINTITRES',
  'VEINTICUATRO', 'VEINTICINCO', 'VEINTISEIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

function below1000(n) {
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100), r = n % 100;
  const parts = [];
  if (c) parts.push(CEN[c]);
  if (r < 30) { if (r) parts.push(UN[r]); }
  else {
    const d = Math.floor(r / 10), u = r % 10;
    parts.push(u ? `${DEC[d]} Y ${UN[u]}` : DEC[d]);
  }
  return parts.join(' ');
}

function integerInWords(n) {
  if (n === 0) return 'CERO';
  const millions = Math.floor(n / 1e6), thousands = Math.floor((n % 1e6) / 1000), rest = n % 1000;
  const parts = [];
  if (millions) parts.push(millions === 1 ? 'UN MILLON' : `${integerInWords(millions)} MILLONES`);
  if (thousands) parts.push(thousands === 1 ? 'MIL' : `${below1000(thousands)} MIL`);
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
}

export function amountInWordsEs(amount) {
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isFinite(cents) || cents < 0) throw new Error('invalid amount: ' + amount);
  const whole = Math.floor(cents / 100), frac = String(cents % 100).padStart(2, '0');
  return `${integerInWords(whole)} CON ${frac}/100 DOLARES`;
}
