import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { ApiError } from './api-error';

export type QueryValues = Record<string, string | number | boolean | null | undefined>;

/**
 * The one place that talks to the API. Every call returns either the answer or an {@link ApiError}
 * with a code the interface can translate. The CSRF token travels in the X-XSRF-TOKEN header,
 * which Angular reads from the cookie Spring Security sets.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1';

  get<T>(path: string, query?: QueryValues): Observable<T> {
    return this.http
      .get<T>(this.base + path, { params: toParams(query), withCredentials: true })
      .pipe(catchError(toApiError));
  }

  post<T>(path: string, body?: unknown, query?: QueryValues): Observable<T> {
    return this.http
      .post<T>(this.base + path, body ?? {}, { params: toParams(query), withCredentials: true })
      .pipe(catchError(toApiError));
  }

  put<T>(path: string, body?: unknown): Observable<T> {
    return this.http
      .put<T>(this.base + path, body ?? {}, { withCredentials: true })
      .pipe(catchError(toApiError));
  }

  patch<T>(path: string, body?: unknown): Observable<T> {
    return this.http
      .patch<T>(this.base + path, body ?? {}, { withCredentials: true })
      .pipe(catchError(toApiError));
  }

  delete<T>(path: string, query?: QueryValues): Observable<T> {
    return this.http
      .delete<T>(this.base + path, { params: toParams(query), withCredentials: true })
      .pipe(catchError(toApiError));
  }

  /** A multipart form, for a manuscript or a cover. */
  upload<T>(path: string, form: FormData): Observable<T> {
    return this.http
      .post<T>(this.base + path, form, { withCredentials: true })
      .pipe(catchError(toApiError));
  }

  /** A file the server decides the visitor may read. */
  download(path: string, query?: QueryValues): Observable<Blob> {
    return this.http
      .get(this.base + path, {
        params: toParams(query),
        responseType: 'blob',
        withCredentials: true,
      })
      .pipe(catchError(toApiError));
  }
}

function toParams(query?: QueryValues): HttpParams {
  let params = new HttpParams();
  if (!query) {
    return params;
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') {
      params = params.set(key, String(value));
    }
  }
  return params;
}

function toApiError(error: unknown): Observable<never> {
  return throwError(() => ApiError.from(error));
}
