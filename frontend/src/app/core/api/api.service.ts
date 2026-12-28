import { isPlatformServer } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { Observable, catchError, of, tap, throwError } from 'rxjs';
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
  private readonly state = inject(TransferState);
  /** Only the renderer writes into the page; in the browser a second ask must really ask. */
  private readonly rendering = isPlatformServer(inject(PLATFORM_ID));
  private readonly base = '/api/v1';

  /**
   * What the renderer read for an open page travels with the page itself, so the browser does
   * not ask the same question again the moment it takes over. Without it a server-rendered page
   * fetches its book, its writer and its shelves a second time, and the parts that depend on
   * them disappear and come back while the visitor is already reading: the book page jumped by
   * two screens that way. Angular's own answer store cannot do it here, because every call
   * carries the session cookie, and it keeps none of those.
   *
   * Only the open part of the API, never a page or an answer that belongs to one person.
   */
  get<T>(path: string, query?: QueryValues): Observable<T> {
    const key = handOver<T>(path, query);
    if (key && this.state.hasKey(key)) {
      const kept = this.state.get<T | null>(key, null);
      this.state.remove(key);
      if (kept !== null) {
        return of(kept);
      }
    }
    return this.http
      .get<T>(this.base + path, { params: toParams(query), withCredentials: true })
      .pipe(
        tap((answer) => {
          if (key && this.rendering) {
            this.state.set<T | null>(key, answer);
          }
        }),
        catchError(toApiError),
      );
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

/** The name an open answer is kept under, the same on both sides; anything else is not kept. */
function handOver<T>(path: string, query?: QueryValues) {
  return path.startsWith('/public/')
    ? makeStateKey<T | null>(`soz${path}?${toParams(query).toString()}`)
    : null;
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
