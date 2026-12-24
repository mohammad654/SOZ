import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

export type ConsentChoice = 'unknown' | 'accepted' | 'refused';

const STORAGE_KEY = 'soz-consent';

/**
 * The cookie choice (D-16). Nothing goes to Google before the visitor says yes: without consent
 * the Analytics script is never loaded at all, and the choice is kept with the date and the
 * version of the text it was given for.
 */
@Injectable({ providedIn: 'root' })
export class ConsentService {
  /** Raise this when the cookie text changes, so the question is asked again. */
  static readonly TEXT_VERSION = 'v1';

  private readonly document = inject(DOCUMENT);
  private readonly state = signal<ConsentChoice>('unknown');

  readonly choice = this.state.asReadonly();
  readonly mustAsk = computed(() => this.state() === 'unknown');
  readonly analyticsAllowed = computed(() => this.state() === 'accepted');

  constructor() {
    this.state.set(this.read());
  }

  accept(): void {
    this.write('accepted');
  }

  refuse(): void {
    this.write('refused');
  }

  /** The visitor can change their mind from the cookie page. */
  reset(): void {
    this.storage()?.removeItem(STORAGE_KEY);
    this.state.set('unknown');
  }

  private write(choice: ConsentChoice): void {
    this.storage()?.setItem(
      STORAGE_KEY,
      JSON.stringify({ choice, at: new Date().toISOString(), version: ConsentService.TEXT_VERSION }),
    );
    this.state.set(choice);
  }

  private read(): ConsentChoice {
    const raw = this.storage()?.getItem(STORAGE_KEY);
    if (!raw) {
      return 'unknown';
    }
    try {
      const parsed = JSON.parse(raw) as { choice?: ConsentChoice; version?: string };
      if (parsed.version !== ConsentService.TEXT_VERSION) {
        return 'unknown';
      }
      return parsed.choice === 'accepted' || parsed.choice === 'refused' ? parsed.choice : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  /** On the server there is no storage; the question is then shown by the browser. */
  private storage(): Storage | null {
    const view = this.document.defaultView;
    try {
      return view?.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
