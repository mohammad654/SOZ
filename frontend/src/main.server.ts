import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app';
import { config } from './app/app.config.server';

/**
 * Starts the application for one rendered answer. The context belongs to that answer: without it
 * Angular has no platform to render on (NG0401).
 */
export default (context: BootstrapContext) => bootstrapApplication(AppComponent, config, context);
