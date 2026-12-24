import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A book cover. When a book has no cover image it gets a typographic cover made from its title,
 * its author and the cloth colour — never a grey box (§7).
 */
@Component({
  selector: 'soz-book-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (imageUrl()) {
      <img
        [src]="imageUrl()"
        [alt]="alt()"
        [width]="width()"
        [height]="height()"
        [attr.loading]="eager() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="eager() ? 'high' : null"
        decoding="async"
        class="block h-full w-full object-cover shadow-[0_1px_0_rgba(0,0,0,0.25)]"
      />
    } @else {
      <div
        class="on-cloth flex h-full w-full flex-col justify-between p-[8%] text-start"
        [style.aspect-ratio]="ratio()"
        role="img"
        [attr.aria-label]="alt()"
      >
        <span class="block text-[0.6rem] uppercase tracking-[0.18em] opacity-70">Soz</span>
        <span
          class="block font-[family-name:var(--font-display)] leading-tight"
          [style.font-size]="titleSize()"
          [attr.lang]="language()"
          dir="auto"
        >{{ title() }}</span>
        <span class="block text-[0.72rem] opacity-85" dir="auto">{{ author() }}</span>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ],
})
export class BookCoverComponent {
  readonly title = input.required<string>();
  readonly author = input('');
  readonly imageUrl = input<string | null>(null);
  readonly language = input('nl');
  readonly eager = input(false);
  readonly width = input(360);
  readonly height = input(540);

  protected readonly ratio = computed(() => `${this.width()} / ${this.height()}`);
  protected readonly alt = computed(() =>
    this.author() ? `${this.title()} — ${this.author()}` : this.title(),
  );
  protected readonly titleSize = computed(() => {
    const length = this.title().length;
    if (length > 60) {
      return 'clamp(0.8rem, 4.5cqw, 1.1rem)';
    }
    if (length > 28) {
      return 'clamp(1rem, 6cqw, 1.5rem)';
    }
    return 'clamp(1.2rem, 8cqw, 2rem)';
  });
}
