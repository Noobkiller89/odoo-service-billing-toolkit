// Illustrative severance (finiquito) calculator for household employees, parameterized and simplified.
// NOT legal advice: the rules below are a teaching model of Ecuadorian-style labor rules; verify before real use.
const r2 = n => Math.round(n * 100) / 100;
const dayMs = 86400000;
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / dayMs) + 1;

export const DEFAULTS = { basicSalary: 482, vacationDaysPerYear: 15 };

export function calcSeverance({ startDate, endDate, baseSalary, cause = 'VOLUNTARY', reserveFunds = 0, loans = 0 }, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const days = daysBetween(startDate, endDate);
  if (days <= 0) throw new Error('endDate must be on or after startDate');
  const years = days / 365;
  // 13th salary: one twelfth of earnings since the last Dec 1.
  const end = new Date(endDate), lastDec1 = new Date(end.getFullYear() - (end.getMonth() < 11 ? 1 : 0), 11, 1);
  const from = new Date(startDate) > lastDec1 ? new Date(startDate) : lastDec1;
  const d13days = Math.max(0, Math.round((end - from) / dayMs) + 1);
  const decimoTercero = r2(baseSalary / 360 * d13days);
  // 14th salary: basic salary / 360 per day since the last Aug 1 (simplified single period).
  const lastAug1 = new Date(end.getFullYear() - (end.getMonth() < 7 ? 1 : 0), 7, 1);
  const from14 = new Date(startDate) > lastAug1 ? new Date(startDate) : lastAug1;
  const decimoCuarto = r2(o.basicSalary / 360 * Math.max(0, Math.round((end - from14) / dayMs) + 1));
  const vacations = r2(baseSalary / 30 * o.vacationDaysPerYear * years);
  const desahucio = cause === 'DESAHUCIO' || cause === 'DESPIDO_INTEMPESTIVO' ? r2(baseSalary * 0.25 * Math.ceil(years)) : 0;
  const despido = cause === 'DESPIDO_INTEMPESTIVO' ? r2(years < 3 ? baseSalary * 3 : baseSalary * Math.min(25, Math.ceil(years))) : 0;
  const income = r2(decimoTercero + decimoCuarto + vacations + desahucio + despido + reserveFunds);
  const deductions = r2(loans); // monthly social-security contributions are already paid, so only loans are deducted here
  return { days, years: r2(years), decimoTercero, decimoCuarto, vacations, desahucio, despidoIntempestivo: despido, reserveFunds, totalIncome: income, totalDeductions: deductions, totalToPay: r2(income - deductions) };
}
