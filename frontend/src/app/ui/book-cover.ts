import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A book cover. When a book has no cover image it gets a typographic cover made from its title,
 * its author and the cloth colour — never a grey box (§7). Nothing is drawn outside the cloth,
 * whatever the size: gold letters on white paper are forbidden (D-05).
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
        class="cover block h-full w-full object-cover shadow-[0_1px_0_rgba(0,0,0,0.25)]"
      />
    } @else {
      <div
        class="cover on-cloth flex h-full w-full flex-col justify-between overflow-hidden p-[8%] text-start"
        role="img"
        [attr.aria-label]="alt()"
      >
        <span class="cover-eyebrow block uppercase tracking-[0.18em] opacity-70">Soz</span>
        <span
          class="block font-[family-name:var(--font-display)] leading-tight {{ titleSize() }}"
          [attr.lang]="language()"
          dir="auto"
        >{{ title() }}</span>
        <span class="cover-author block" dir="auto">{{ author() }}</span>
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
  /** The alternative text the catalogue carries; without one the title and the writer do. */
  readonly altText = input<string | null>(null);

  protected readonly alt = computed(
    () => this.altText() || (this.author() ? `${this.title()} — ${this.author()}` : this.title()),
  );
  /**
   * The cover carries its own size: every size is a share of the cover's own width, so the same
   * component works as a 80 px thumbnail and as a 360 px cover. The lower end of each clamp is
   * small on purpose - a thumbnail that falls back to a reading size overflows its cloth, and gold
   * letters outside the cloth land on white paper, which D-05 forbids.
   */
  protected readonly titleSize = computed(() => {
    const length = this.title().length;
    if (length > 60) {
      return 'cover-title-long';
    }
    if (length > 28) {
      return 'cover-title-middle';
    }
    return 'cover-title-short';
  });
}
