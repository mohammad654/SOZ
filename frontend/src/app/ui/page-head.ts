import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * The band at the top of a public page: a photograph under a burgundy veil with the title on
 * it. One component for every page, so the corners, the veil and the spacing are the same
 * everywhere. The photograph is decoration — it says nothing the heading does not already say —
 * so its alt text is empty unless the caller gives one, and the cloth colour underneath keeps
 * the words readable when the picture does not arrive.
 */
@Component({
  selector: 'soz-page-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="photo-band on-cloth">
      <img
        [class]="pictureClass()"
        [src]="source()"
        [srcset]="sources()"
        sizes="100vw"
        [alt]="alt()"
        [width]="1920"
        [height]="720"
        [attr.loading]="eager() ? null : 'lazy'"
        [attr.fetchpriority]="eager() ? 'high' : null"
        decoding="async"
      />
      <div class="photo-veil"></div>
      <div class="photo-words shell section-tight">
        @if (eyebrow()) {
          <p class="eyebrow">{{ eyebrow() }}</p>
        }
        <h1 [class.mt-3]="eyebrow()">{{ heading() }}</h1>
        @if (intro()) {
          <p class="measure mt-5 text-lg opacity-90">{{ intro() }}</p>
        }
        <ng-content />
      </div>
    </section>
  `,
})
export class PageHeadComponent {
  /** The name of the picture in `public/images`, without its width and its extension. */
  readonly image = input.required<string>();
  readonly heading = input.required<string>();
  readonly eyebrow = input('');
  readonly intro = input('');
  /** Empty for decoration; a short English line when the picture carries meaning (§7). */
  readonly alt = input('');
  /** Where the picture is held when it is cropped: one of Tailwind's object-position classes. */
  readonly focus = input('object-center');
  readonly widths = input<readonly number[]>([640, 1280, 1920]);
  /** Only the first picture of a page is loaded first; everything below it waits. */
  readonly eager = input(false);

  /** One string, because Angular refuses a class binding beside an interpolated class. */
  protected readonly pictureClass = computed(() => 'photo ' + this.focus());

  protected readonly sources = computed(() =>
    this.widths()
      .map((width) => `/images/${this.image()}-${width}.webp ${width}w`)
      .join(', '),
  );

  protected readonly source = computed(() => `/images/${this.image()}-${this.widest()}.webp`);

  private widest(): number {
    return this.widths().reduce((largest, width) => (width > largest ? width : largest), 0);
  }
}
