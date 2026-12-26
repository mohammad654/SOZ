import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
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

  use(code: string): void {
    const language = languageOrDefault(code);
    if (language.code === this.state().code && this.transloco.getActiveLang() === language.code) {
      this.apply(language);
      return;
    }
    this.state.set(language);
    this.transloco.setActiveLang(language.code);
    this.apply(language);
  }

  private apply(language: Language): void {
    const html = this.document.documentElement;
    html.setAttribute('lang', language.code);
    html.setAttribute('dir', language.dir);
    html.setAttribute('data-theme', language.theme);
  }
}
