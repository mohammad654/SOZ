import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { Observable, map } from 'rxjs';
import { DEFAULT_LANGUAGE, Language, languageOrDefault } from './languages';

/**
 * The active language: it sets <html lang dir data-theme>, tells Transloco which file to use,
 * and gives the locale for Intl. The language always comes from the address, so a page can be
 * shared and server-rendered in the right language.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly state = signal<Language>(languageOrDefault(DEFAULT_LANGUAGE));

  readonly current = this.state.asReadonly();
  readonly code = computed(() => this.state().code);
  readonly dir = computed(() => this.state().dir);
  readonly locale = computed(() => this.state().locale);
  readonly isRtl = computed(() => this.state().dir === 'rtl');

  /**
   * Switches the whole application to a language and answers once its words are in memory. The
   * guard waits for that answer, so a page is never rendered with the keys instead of the words:
   * on the server there is no second chance, and in the browser the keys would flash by.
   */
  use(code: string): Observable<true> {
    const language = languageOrDefault(code);
    if (language.code !== this.state().code || this.transloco.getActiveLang() !== language.code) {
      this.state.set(language);
      this.transloco.setActiveLang(language.code);
    }
    this.apply(language);
    return this.transloco.load(language.code).pipe(map(() => true as const));
  }

  private apply(language: Language): void {
    const html = this.document.documentElement;
    html.setAttribute('lang', language.code);
    html.setAttribute('dir', language.dir);
    html.setAttribute('data-theme', language.theme);
  }
}
