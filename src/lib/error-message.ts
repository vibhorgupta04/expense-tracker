import { ApiError } from '@/lib/api';

/** Turns any thrown value into one readable line for the UI. */
export function errorMessage(e: unknown) {
  if (e instanceof ApiError) return e.details?.[0]?.message ?? e.message;
  return 'Something went wrong. Please try again.';
}
