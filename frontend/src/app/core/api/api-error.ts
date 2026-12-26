import { HttpErrorResponse } from '@angular/common/http';

/**
 * What the API says went wrong. The server sends a ProblemDetail with a stable {@code code} and,
 * for a form, a code per field. The browser shows the text of that code and never the server's own
 * message (CLAUDE.md §3).
 */
export interface ApiError {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly retryAfterSeconds?: number;
}

interface ProblemBody {
  code?: string;
  fieldErrors?: { field?: string; code?: string }[];
  retryAfter?: number;
}

/** The key of the text that belongs to an error code. */
export function errorTextKey(code: string): string {
  return `error.${code}`;
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'code' in value && 'status' in value;
}

/** Turns anything the HttpClient throws into one shape the screens can read. */
export function toApiError(failure: unknown): ApiError {
  if (!(failure instanceof HttpErrorResponse)) {
    return { status: 0, code: 'internal.error', fieldErrors: {} };
  }

  const body: ProblemBody = typeof failure.error === 'object' && failure.error !== null
    ? (failure.error as ProblemBody)
    : {};

  const fieldErrors: Record<string, string> = {};
  for (const problem of body.fieldErrors ?? []) {
    if (problem.field) {
      fieldErrors[problem.field] = problem.code ?? 'field.invalid';
    }
  }

  return {
    status: failure.status,
    code: body.code ?? codeForStatus(failure.status),
    fieldErrors,
    retryAfterSeconds: body.retryAfter,
  };
}

function codeForStatus(status: number): string {
  switch (status) {
    case 0:
      return 'network';
    case 401:
      return 'auth.required';
    case 403:
      return 'auth.forbidden';
    case 404:
      return 'not.found';
    case 409:
      return 'conflict';
    case 413:
      return 'payload.too.large';
    case 422:
      return 'validation.failed';
    case 429:
      return 'rate.limited';
    default:
      return 'internal.error';
  }
}
