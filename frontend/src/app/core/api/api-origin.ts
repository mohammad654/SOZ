import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';

/**
 * Where the API lives as seen from the renderer itself. In the browser nothing is provided, so a
 * call keeps its own address and travels over the same origin as the page. On the server a path on
 * its own has no host to go to, so the whole address is needed; it points straight at the API
 * (`http://api:8080`), which saves a trip back out through the web server and keeps rendering
 * working when the public name does not resolve inside the container network.
 */
export const API_ORIGIN = new InjectionToken<string>('soz.api.origin');

const API_PREFIX = '/api/';

/** Gives an API call the server-side address while a page is rendered on the server. */
export const apiOriginInterceptor: HttpInterceptorFn = (request, next) => {
  const origin = inject(API_ORIGIN, { optional: true });
  if (origin && request.url.startsWith(API_PREFIX)) {
    return next(request.clone({ url: origin.replace(/\/+$/, '') + request.url }));
  }
  return next(request);
};
