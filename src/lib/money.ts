// Amounts are integer paise (₹1 = 100 paise) everywhere; only the UI deals in rupees.

/** "250", "1,250.5", "₹99.99" -> paise. Returns null for anything that isn't a valid positive amount. */
export function parseRupees(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [rupees, fraction = ''] = cleaned.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  return paise > 0 && paise <= 1_000_000_000 ? paise : null;
}

/** Paise -> text for an amount field, e.g. 3333 -> "33.33", 5000 -> "50". */
export function paiseToInput(paise: number) {
  const fraction = String(paise % 100).padStart(2, '0');
  return fraction === '00' ? String(Math.floor(paise / 100)) : `${Math.floor(paise / 100)}.${fraction}`;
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

/**
 * Splits `totalPaise` in proportion to `weights` (largest-remainder method), so the shares always add up exactly.
 * Keep in sync with server/src/utils/money.ts, which is what actually decides the amounts.
 */
export function allocateProportional(totalPaise: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const shares = weights.map((w) => Math.floor((totalPaise * w) / totalWeight));
  const remainders = weights.map((w, i) => ({ i, r: (totalPaise * w) % totalWeight }));

  let leftover = totalPaise - shares.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of remainders) {
    if (leftover <= 0) break;
    shares[i] += 1;
    leftover -= 1;
  }
  return shares;
}

/** Smallest and largest share when `totalPaise` is split equally between `people` (they differ by at most 1 paisa). */
export function equalShareRange(totalPaise: number, people: number) {
  const low = Math.floor(totalPaise / people);
  return { low, high: totalPaise % people === 0 ? low : low + 1 };
}
