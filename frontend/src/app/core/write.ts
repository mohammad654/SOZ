import { WritableSignal } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiError } from './api/api-error';

/**
 * What a detail screen keeps while it is being changed: the flag that says a write is on its way,
 * the error as a translation key, the detail it last got back, and what to say when it worked.
 */
export interface DetailScreen<T> {
  readonly busy: WritableSignal<boolean>;
  readonly problem: WritableSignal<string | null>;
  readonly changed: WritableSignal<T | null>;
  readonly saved: () => void;
}

/**
 * One write on a detail screen. Two writes never run at once, a failure is shown as a key and
 * leaves the screen as it was, and an answer becomes the detail the screen shows from then on.
 * `after` runs on success, before the message, so a form can clear its own fields.
 */
export function writeDetail<T>(call: Observable<T>, screen: DetailScreen<T>,
                               after?: () => void): void {
  if (screen.busy()) {
    return;
  }
  screen.busy.set(true);
  screen.problem.set(null);
  call.subscribe({
    next: (detail) => {
      screen.changed.set(detail);
      screen.busy.set(false);
      after?.();
      screen.saved();
    },
    error: (error: unknown) => {
      screen.problem.set(ApiError.from(error).messageKey);
      screen.busy.set(false);
    },
  });
}
