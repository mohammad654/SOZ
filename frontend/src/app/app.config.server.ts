import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';

import { API_BASE_URL } from './core/api/api';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverOnly: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // While rendering, the API is reached directly, not through the public address
    // (docker-compose.yml sets SOZ_API_ORIGIN to the API's own address).
    {
      provide: API_BASE_URL,
      useFactory: () => `${process.env['SOZ_API_ORIGIN'] ?? 'http://localhost:8080'}/api/v1`,
    },
  ],
};

export const serverConfig = mergeApplicationConfig(appConfig, serverOnly);
