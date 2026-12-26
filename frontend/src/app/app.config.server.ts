import { ApplicationConfig, CSP_NONCE, REQUEST_CONTEXT, inject, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { API_ORIGIN } from './core/api/api-origin';

/** What server.ts hands to the renderer for this one answer. */
interface SozRequestContext {
  nonce?: string;
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // Rendering on the server needs the whole address: a path on its own has no host to go to.
    // docker-compose.yml sets http://api:8080; on a laptop the API is next door on 8080.
    { provide: API_ORIGIN, useValue: process.env['SOZ_API_ORIGIN'] ?? 'http://localhost:8080' },
    // The one-time number of this answer, so Angular stamps it on every script and style it
    // writes and the policy in server.ts can refuse everything else.
    {
      provide: CSP_NONCE,
      useFactory: () => (inject(REQUEST_CONTEXT, { optional: true }) as SozRequestContext)?.nonce ?? null,
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
