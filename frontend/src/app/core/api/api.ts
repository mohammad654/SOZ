import { HttpClient, HttpParams } from '@angular/common/http';
import { InjectionToken, Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * Where the API lives. In the browser that is a path on the same host, so the session cookie and
 * the CSRF header travel with it; while the server renders a page it is the API's own address
 * (app.config.server.ts).
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

/** The language of this site. The other languages come later (INSTRUCTIONS §1). */
export const SITE_LANGUAGE = 'en';

export type ApiParams = Record<string, string | number | boolean | undefined | null>;

/**
 * The one way to the backend: every service goes through this, nothing calls the HttpClient on its
 * own. Session and CSRF are set up once in app.config.ts.
 */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  get<T>(path: string, params?: ApiParams): Observable<T> {
    return this.http.get<T>(this.url(path), { params: toHttpParams(params) });
  }

  /** For an endpoint that answers in a language: it is told which one. */
  getInLanguage<T>(path: string, params?: ApiParams): Observable<T> {
    return this.get<T>(path, { ...params, lang: SITE_LANGUAGE });
  }

  post<T>(path: string, body?: unknown, params?: ApiParams): Observable<T> {
    return this.http.post<T>(this.url(path), body ?? {}, { params: toHttpParams(params) });
  }

  put<T>(path: string, body?: unknown, params?: ApiParams): Observable<T> {
    return this.http.put<T>(this.url(path), body ?? {}, { params: toHttpParams(params) });
  }

  patch<T>(path: string, body?: unknown, params?: ApiParams): Observable<T> {
    return this.http.patch<T>(this.url(path), body ?? {}, { params: toHttpParams(params) });
  }

  delete<T>(path: string, params?: ApiParams): Observable<T> {
    return this.http.delete<T>(this.url(path), { params: toHttpParams(params) });
  }

  /** A file the API serves, for an <img> or a link. */
  fileUrl(path: string): string {
    return this.url(path);
  }

  private url(path: string): string {
    return `${this.base}${path.startsWith('/') ? path : `/${path}`}`;
  }
}

function toHttpParams(params?: ApiParams): HttpParams {
  let result = new HttpParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      result = result.set(key, String(value));
    }
  }
  return result;
}
