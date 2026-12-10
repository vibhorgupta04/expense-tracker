// All amounts are integer paise (₹1 = 100 paise). Never use floating point for money.

export type Split = { user: string; owedPaise: number };
export type Debt = { from: string; to: string; amountPaise: number };

/**
 * Splits `totalPaise` in proportion to `weights` using the largest-remainder method:
 * everyone gets the rounded-down share, then the leftover paise go one each to the people
 * with the biggest fractional remainders (ties: earlier in the list). Shares always add up exactly.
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

/** Splits `totalPaise` equally. The leftover paise go one each to the first participants. */
export function splitEqual(totalPaise: number, userIds: string[]): Split[] {
  const owed = allocateProportional(totalPaise, userIds.map(() => 1));
  return userIds.map((user, i) => ({ user, owedPaise: owed[i] }));
}

type ExpenseLike = { paidBy: unknown; amountPaise: number; splits: { user: unknown; owedPaise: number }[] };

type SettlementLike = { from: unknown; to: unknown; amountPaise: number };

/**
 * Net balance per user: positive = is owed money, negative = owes money. Always sums to zero.
 * A settlement (from paid to) moves both people towards zero.
 */
export function netBalances(expenses: ExpenseLike[], settlements: SettlementLike[] = []): Map<string, number> {
  const nets = new Map<string, number>();
  const add = (user: unknown, delta: number) => nets.set(String(user), (nets.get(String(user)) ?? 0) + delta);
  for (const e of expenses) {
    add(e.paidBy, e.amountPaise);
    for (const s of e.splits) add(s.user, -s.owedPaise);
  }
  for (const s of settlements) {
    add(s.from, s.amountPaise);
    add(s.to, -s.amountPaise);
  }
  return nets;
}

/** Turns net balances into a short list of payments by repeatedly matching the biggest debtor with the biggest creditor. */
export function simplifyDebts(nets: Map<string, number>): Debt[] {
  const creditors = [...nets].filter(([, n]) => n > 0).map(([user, n]) => ({ user, left: n }));
  const debtors = [...nets].filter(([, n]) => n < 0).map(([user, n]) => ({ user, left: -n }));
  const debts: Debt[] = [];

  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.left - a.left);
    debtors.sort((a, b) => b.left - a.left);
    const c = creditors[0];
    const d = debtors[0];
    const amountPaise = Math.min(c.left, d.left);
    debts.push({ from: d.user, to: c.user, amountPaise });
    c.left -= amountPaise;
    d.left -= amountPaise;
    if (c.left === 0) creditors.shift();
    if (d.left === 0) debtors.shift();
  }
  return debts;
}
