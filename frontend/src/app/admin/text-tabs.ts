import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { LANGUAGES } from '../core/i18n/languages';

/**
 * One text in every language the site has, with a tab per language and a mark on the tabs that
 * are still empty (phase 10). Arabic is typed from the right, so each field carries its own
 * direction and its own lang instead of following the page. The field is named by the heading
 * above it, which is what a screen reader reads out (phase 22).
 */
@Component({
  selector: 'soz-text-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe],
  template: `
    <div class="flex flex-col gap-2">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <span [id]="name() + '-label'" class="text-sm font-medium">{{ label() }}</span>
        @if (missing().length > 0) {
          <span class="text-sm">
            {{ 'admin.text.missing' | transloco: { languages: missingNames() } }}
          </span>
        }
      </div>

      <div role="tablist" class="flex flex-wrap gap-px bg-line" [attr.aria-label]="label()">
        @for (code of codes; track code) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="code === open()"
            [attr.aria-controls]="name() + '-field'"
            class="min-h-[44px] bg-paper px-3 py-2 text-sm"
            [class.font-semibold]="code === open()"
            [class.underline]="code === open()"
            (click)="open.set(code)"
          >
            {{ 'language.' + code | transloco }}
            @if (!filled(code)) {
              <span aria-hidden="true"> ·</span>
            }
          </button>
        }
      </div>

      @if (multiline()) {
        <textarea
          [id]="name() + '-field'"
          [rows]="rows()"
          [dir]="direction()"
          [attr.lang]="open()"
          [attr.aria-labelledby]="name() + '-label'"
          [ngModel]="current()"
          (ngModelChange)="write($event)"
          [attr.name]="name() + '-' + open()"
          class="w-full border border-line px-3 py-2"
        ></textarea>
      } @else {
        <input
          [id]="name() + '-field'"
          [dir]="direction()"
          [attr.lang]="open()"
          [attr.aria-labelledby]="name() + '-label'"
          [ngModel]="current()"
          (ngModelChange)="write($event)"
          [attr.name]="name() + '-' + open()"
          class="min-h-[44px] w-full border border-line px-3 py-2"
        />
      }
    </div>
  `,
})
export class TextTabsComponent {
  readonly label = input.required<string>();
  readonly name = input('text');
  readonly multiline = input(false);
  readonly rows = input(8);
  readonly values = model.required<Record<string, string>>();

  protected readonly codes = LANGUAGES.map((language) => language.code);
  protected readonly open = model<string>(this.codes[0]);

  protected readonly current = computed(() => this.values()[this.open()] ?? '');

  protected readonly missing = computed(() =>
    this.codes.filter((code) => !this.filled(code)),
  );

  protected readonly missingNames = computed(() =>
    this.missing()
      .map((code) => LANGUAGES.find((language) => language.code === code)?.ownName ?? code)
      .join(', '),
  );

  protected readonly direction = computed(() => {
    const language = LANGUAGES.find((candidate) => candidate.code === this.open());
    return language?.dir ?? 'ltr';
  });

  protected filled(code: string): boolean {
    const value = this.values()[code];
    return value !== undefined && value.trim() !== '';
  }

  protected write(value: string): void {
    this.values.update((values) => ({ ...values, [this.open()]: value }));
  }
}
