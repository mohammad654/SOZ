import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';
import { serverConfig } from './app/app.config.server';

/** The renderer hands over its platform; without that context Angular has nothing to render in. */
export default (context: BootstrapContext) => bootstrapApplication(App, serverConfig, context);
