import { HttpErrorResponse } from '@angular/common/http';

export interface FieldProblem {
  readonly field: string;
  readonly code: string;
}

/**
 * What the API answers when something goes wrong (§12): a stable code the browser translates,
 * and the fields that were refused. The message from the server is never shown to a visitor.
 */
export class ApiError {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fieldErrors: readonly FieldProblem[] = [],
    readonly retryAfter: number | null = null,
  ) {}

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) {
      return error;
    }
    if (error instanceof HttpErrorResponse) {
      const body = (error.error ?? {}) as {
        code?: string;
        fieldErrors?: FieldProblem[];
        retryAfter?: number;
      };
      return new ApiError(
        error.status,
        body.code ?? fallbackCode(error.status),
        body.fieldErrors ?? [],
        body.retryAfter ?? null,
      );
    }
    return new ApiError(0, 'internal.error');
  }

  /** The translation key for the message shown to the visitor. */
  get messageKey(): string {
    return `error.${this.code}`;
  }

  fieldKey(field: string): string | null {
    const found = this.fieldErrors.find((problem) => problem.field === field);
    return found ? `error.field.${found.code}` : null;
  }
}

function fallbackCode(status: number): string {
  switch (status) {
    case 0:
      return 'network';
    case 401:
      return 'auth.required';
    case 403:
      return 'auth.forbidden';
    case 404:
      return 'not.found';
    case 429:
      return 'rate.limited';
    default:
      return 'internal.error';
  }
}
