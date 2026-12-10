// Amounts are integer paise (₹1 = 100 paise) everywhere; only the UI deals in rupees.

/** "250", "1,250.5", "₹99.99" -> paise. Returns null for anything that isn't a valid positive amount. */
export function parseRupees(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [rupees, fraction = ''] = cleaned.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  return paise > 0 && paise <= 1_000_000_000 ? paise : null;
}

export function formatINR(paise: number) {
  const whole = paise % 100 === 0;
  return (paise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** Smallest and largest share when `totalPaise` is split equally between `people` (they differ by at most 1 paisa). */
export function equalShareRange(totalPaise: number, people: number) {
  const low = Math.floor(totalPaise / people);
  return { low, high: totalPaise % people === 0 ? low : low + 1 };
}
