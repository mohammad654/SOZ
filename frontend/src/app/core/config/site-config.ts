import { Injectable, inject, signal } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';

import { Api } from '../api/api';

/** What /public/config answers (content/PublicSiteController.java). */
export interface SiteConfig {
  readonly languages: string[];
  readonly defaultLanguage: string;
  readonly paymentMethods: string[];
  readonly freeShippingFrom: number;
  readonly quoteValidDays: number;
  readonly analyticsId: string | null;
  readonly demoData: boolean;
  readonly contact: ContactDetails;
}

export interface ContactDetails {
  readonly email: string;
  readonly phone: string;
  readonly whatsapp: string;
  readonly facebook: string;
  readonly instagram: string;
}

/** The settings of the house: how to reach Soz, how it ships and what it accepts. */
@Injectable({ providedIn: 'root' })
export class SiteConfigService {
  private readonly api = inject(Api);
  private readonly state = signal<SiteConfig | null>(null);
  private request?: Observable<SiteConfig>;

  readonly config = this.state.asReadonly();

  load(): Observable<SiteConfig> {
    this.request ??= this.api.get<SiteConfig>('/public/config').pipe(
      tap((config) => this.state.set(config)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.request;
  }
}
