import { HttpError } from "./httpError.js";
import { allocateProportional, splitEqual, type Split } from "./money.js";

export type SplitInput =
  | { splitType: "equal"; participants: string[] }
  | { splitType: "exact"; amounts: { user: string; amountPaise: number }[] }
  | { splitType: "percent"; percentages: { user: string; percent: number }[] }
  | { splitType: "shares"; shares: { user: string; shares: number }[] };

const rupees = (paise: number) => `₹${(paise / 100).toFixed(2)}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function assertUnique(users: string[]) {
  if (new Set(users).size !== users.length) throw new HttpError(400, "Each person can only appear once in a split");
}

/** A split, plus the percentage or shares it was worked out from (so the expense can be edited later). */
export type StoredSplit = Split & { value?: number };

/** Turns a split description into how many paise each person owes. Throws a 400 if it doesn't add up. */
export function computeSplits(totalPaise: number, input: SplitInput): StoredSplit[] {
  switch (input.splitType) {
    case "equal":
      return splitEqual(totalPaise, [...new Set(input.participants)]);

    case "exact": {
      assertUnique(input.amounts.map((a) => a.user));
      const total = sum(input.amounts.map((a) => a.amountPaise));
      if (total !== totalPaise) {
        throw new HttpError(400, `The amounts must add up to ${rupees(totalPaise)} (they add up to ${rupees(total)})`);
      }
      return input.amounts.map((a) => ({ user: a.user, owedPaise: a.amountPaise }));
    }

    case "percent": {
      assertUnique(input.percentages.map((p) => p.user));
      // Work in hundredths of a percent so there is no floating point error.
      const bps = input.percentages.map((p) => {
        const bp = Math.round(p.percent * 100);
        if (Math.abs(p.percent * 100 - bp) > 1e-6) throw new HttpError(400, "Percentages can have at most 2 decimal places");
        return bp;
      });
      const total = sum(bps);
      if (total !== 10000) throw new HttpError(400, `Percentages must add up to 100% (they add up to ${total / 100}%)`);
      const owed = allocateProportional(totalPaise, bps);
      return input.percentages.map((p, i) => ({ user: p.user, owedPaise: owed[i], value: p.percent }));
    }

    case "shares": {
      assertUnique(input.shares.map((s) => s.user));
      const weights = input.shares.map((s) => s.shares);
      if (sum(weights) <= 0) throw new HttpError(400, "Give at least one person a share");
      const owed = allocateProportional(totalPaise, weights);
      return input.shares.map((s, i) => ({ user: s.user, owedPaise: owed[i], value: s.shares }));
    }
  }
}

/** Everyone named in a split. */
export function splitUsers(input: SplitInput): string[] {
  switch (input.splitType) {
    case "equal":
      return input.participants;
    case "exact":
      return input.amounts.map((a) => a.user);
    case "percent":
      return input.percentages.map((p) => p.user);
    case "shares":
      return input.shares.map((s) => s.user);
  }
}
