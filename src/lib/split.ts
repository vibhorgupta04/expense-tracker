import { allocateProportional, formatINR, paiseToInput, parseRupees } from '@/lib/money';

export type SplitType = 'equal' | 'exact' | 'percent' | 'shares';

export const SPLIT_OPTIONS: { type: SplitType; label: string }[] = [
  { type: 'equal', label: 'Equally' },
  { type: 'exact', label: 'Amounts' },
  { type: 'percent', label: 'Percent' },
  { type: 'shares', label: 'Shares' },
];

/** What the API expects, minus the fields every expense has. */
export type SplitPayload =
  | { splitType: 'equal'; participants: string[] }
  | { splitType: 'exact'; amounts: { user: string; amountPaise: number }[] }
  | { splitType: 'percent'; percentages: { user: string; percent: number }[] }
  | { splitType: 'shares'; shares: { user: string; shares: number }[] };

export type SplitDraft = {
  type: SplitType;
  /** Who shares it, for an equal split. */
  participants: string[];
  /** Raw text typed per person, for the other split types. Blank = not included. */
  values: Record<string, string>;
};

type Member = { id: string; name: string };

type SavedSplit = { user: { id: string }; owedPaise: number; value?: number };

/**
 * Rebuilds a draft from a saved expense, for editing. Percent and shares expenses saved before
 * the entered values were stored come back as exact amounts, which gives the same result.
 */
export function draftFromSplits(splitType: SplitType, splits: SavedSplit[]): SplitDraft {
  if (splitType === 'equal') return { type: 'equal', participants: splits.map((s) => s.user.id), values: {} };

  // Blank means "not included", so people on 0 are left blank.
  const fill = (text: (s: SavedSplit) => string | null) =>
    Object.fromEntries(splits.flatMap((s) => (text(s) === null ? [] : [[s.user.id, text(s)!]])));

  if (splitType !== 'exact' && splits.every((s) => s.value != null)) {
    return { type: splitType, participants: [], values: fill((s) => (s.value! > 0 ? String(s.value) : null)) };
  }
  return { type: 'exact', participants: [], values: fill((s) => (s.owedPaise > 0 ? paiseToInput(s.owedPaise) : null)) };
}

export type SplitResult = {
  /** Present when the split is complete and adds up. */
  payload?: SplitPayload;
  /** Paise each person would owe, when it can be worked out. */
  owed?: Map<string, number>;
  /** Why the split can't be saved yet. */
  error?: string;
  /** Progress while typing, like "₹300 of ₹500 assigned". */
  summary?: string;
};

const PERCENT = /^\d+(\.\d{1,2})?$/;
const SHARES = /^\d+$/;

/** Checks a draft split against the expense total. Mirrors the server's rules; the server has the final say. */
export function evaluateSplit(draft: SplitDraft, totalPaise: number | null, members: Member[]): SplitResult {
  if (draft.type === 'equal') {
    if (draft.participants.length === 0) return { error: 'Pick at least one person to split with.' };
    const owed = new Map<string, number>();
    if (totalPaise) {
      const shares = allocateProportional(totalPaise, draft.participants.map(() => 1));
      draft.participants.forEach((id, i) => owed.set(id, shares[i]));
    }
    return { payload: { splitType: 'equal', participants: draft.participants }, owed };
  }

  // Parse what was typed, in member order, skipping blanks.
  const entries: { user: string; value: number }[] = [];
  let error: string | undefined;
  for (const m of members) {
    const text = (draft.values[m.id] ?? '').trim();
    if (!text) continue;

    let value: number | null = null;
    if (draft.type === 'exact') value = parseRupees(text);
    else if (draft.type === 'percent') value = PERCENT.test(text) && Number(text) > 0 && Number(text) <= 100 ? Number(text) : null;
    else value = SHARES.test(text) && Number(text) >= 1 && Number(text) <= 1000 ? Number(text) : null;

    if (value === null) {
      error ??= `${m.name}: ${
        draft.type === 'exact' ? 'enter a valid amount' : draft.type === 'percent' ? 'enter a percentage like 25 or 33.5' : 'enter a whole number of shares'
      }.`;
    } else {
      entries.push({ user: m.id, value });
    }
  }

  const sum = entries.reduce((a, e) => a + e.value, 0);
  let summary: string | undefined;
  if (draft.type === 'exact' && totalPaise) {
    const diff = totalPaise - sum;
    summary =
      diff === 0
        ? `All ${formatINR(totalPaise)} assigned`
        : diff > 0
          ? `${formatINR(sum)} of ${formatINR(totalPaise)} assigned · ${formatINR(diff)} left`
          : `${formatINR(-diff)} over ${formatINR(totalPaise)}`;
  } else if (draft.type === 'percent') {
    const bps = Math.round(sum * 100);
    summary = bps === 10000 ? '100% assigned' : bps < 10000 ? `${sum}% of 100% assigned · ${(10000 - bps) / 100}% left` : `${(bps - 10000) / 100}% over 100%`;
  }

  if (error) return { error, summary };
  if (entries.length === 0) return { error: 'Pick at least one person to split with.', summary };
  if (!totalPaise) return { error: 'Enter the amount first.', summary };

  let owedList: number[];
  if (draft.type === 'exact') {
    if (sum !== totalPaise) return { error: `The amounts must add up to ${formatINR(totalPaise)}.`, summary };
    owedList = entries.map((e) => e.value);
  } else if (draft.type === 'percent') {
    if (Math.round(sum * 100) !== 10000) return { error: 'The percentages must add up to 100%.', summary };
    owedList = allocateProportional(totalPaise, entries.map((e) => Math.round(e.value * 100)));
  } else {
    owedList = allocateProportional(totalPaise, entries.map((e) => e.value));
  }

  const owed = new Map(entries.map((e, i) => [e.user, owedList[i]]));
  const payload: SplitPayload =
    draft.type === 'exact'
      ? { splitType: 'exact', amounts: entries.map((e) => ({ user: e.user, amountPaise: e.value })) }
      : draft.type === 'percent'
        ? { splitType: 'percent', percentages: entries.map((e) => ({ user: e.user, percent: e.value })) }
        : { splitType: 'shares', shares: entries.map((e) => ({ user: e.user, shares: e.value })) };

  return { payload, owed, summary };
}
