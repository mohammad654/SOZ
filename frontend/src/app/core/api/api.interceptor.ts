import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { toApiError } from './api-error';

/**
 * Two things for every call to our own API: the session cookie travels with it, and a failure
 * arrives at the screen as an ApiError with a code, never as a raw HTTP answer.
 */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  const toOwnApi = request.url.includes('/api/v1');
  const sent = toOwnApi ? request.clone({ withCredentials: true }) : request;

  return next(sent).pipe(
    catchError((failure: unknown) =>
      throwError(() => (failure instanceof HttpErrorResponse ? toApiError(failure) : failure)),
    ),
  );
};
