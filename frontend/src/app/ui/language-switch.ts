import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';

/**
 * The language switch (R3.3). It keeps the visitor on the same page: only the first part of
 * the address changes, and the query stays as it was.
 *
 * In the header row it stands short, as NL KU AR EN, so the search over the catalogue has the
 * room; everywhere else it gives each language its own name in full. The short form still
 * carries the full name for a screen reader and under the pointer.
 */
@Component({
  selector: 'soz-language-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav [attr.aria-label]="label()">
      <ul class="d-flex align-items-center gap-1">
        @for (option of languages; track option.code) {
          <li>
            <!-- Short, the link shows the code and the own name follows for ears only, so what
                 is read out begins with the word that is seen (WCAG 2.5.3, label in name). -->
            <a
              [href]="urlFor(option.code)"
              [attr.lang]="option.code"
              [attr.dir]="option.dir"
              [attr.hreflang]="option.code"
              [attr.aria-current]="option.code === active() ? 'true' : null"
              [attr.title]="short() ? option.ownName : null"
              class="d-inline-flex min-h-32 align-items-center px-2 py-1 fs-sm"
              [class.is-here]="option.code === active()"
              [class.fw-semibold]="option.code === active()"
              (click)="switch($event, option.code)"
            >{{ short() ? option.code.toUpperCase() : option.ownName
            }}@if (short()) {<span class="visually-hidden">&nbsp;{{ option.ownName }}</span>}</a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class LanguageSwitchComponent {
  readonly label = input('');
  /** Short: the code alone, for the one row where every pixel is spoken for. */
  readonly short = input(false);

  protected readonly languages = LANGUAGES;
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  protected readonly active = computed(() => this.language.code());

  /** A real link, so it works without JavaScript and can be opened in a new tab. */
  protected urlFor(code: string): string {
    const url = this.router.url || '/';
    const [path, query] = url.split('?');
    const parts = path.split('/').filter(Boolean);
    parts[0] = code;
    return '/' + parts.join('/') + (query ? '?' + query : '');
  }

  protected switch(event: MouseEvent, code: string): void {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    void this.router.navigateByUrl(this.urlFor(code));
  }
}
