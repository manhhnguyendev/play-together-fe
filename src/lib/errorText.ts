import { ApiError } from '@/api/client';

/**
 * The reason to put on screen when a request fails.
 *
 * `ApiError` already carries a Vietnamese sentence: every code the API can answer with is keyed in
 * `lib/errorMessages.ts`, and `api/client.ts` falls back to the validation detail before that. Passing
 * the object through is therefore the difference between "Bạn còn lượt thuê chưa hoàn tất…" and the
 * generic line the contract forbids.
 *
 * Anything that is not an `ApiError` deliberately yields `undefined`: a raw axios message reads
 * "Request failed with status code 500", which is English, internal, and gives the user nothing to do.
 */
export function errorReason(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const text = error.message?.trim();
  return text ? text : undefined;
}
