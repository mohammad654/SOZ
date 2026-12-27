import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { BookSummary } from '../core/api/public.models';
import { LanguageService } from '../core/i18n/language.service';
import { BookCardComponent, toCardData } from './book-card';
import { IconComponent } from './icon';

/**
 * A shelf of books that scrolls sideways. It is the one such shelf on the site: a section either
 * lets it walk on by itself, a book at a time, or gives the reader an arrow on each side and a
 * dot per screenful. Both stand still for someone who has asked for less movement, and a hand or
 * a tab stop on the shelf holds it where it is.
 */
@Component({
  selector: 'soz-book-rail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, BookCardComponent, IconComponent],
  host: { class: 'd-block' },
  template: `
    @if (controls() && pages() > 1) {
      <div class="mt-6 d-flex align-items-center justify-content-end gap-3">
        <button
          type="button"
          class="rail-arrow"
          [attr.aria-label]="'action.previous' | transloco"
          (click)="turn(-1)"
        >
          <soz-icon name="chevron-left" [size]="18" />
        </button>
        <ul class="d-flex align-items-center gap-2" aria-hidden="true">
          @for (dot of dots(); track dot) {
            <li class="rail-dot" [class.is-here]="dot === here()"></li>
          }
        </ul>
        <button
          type="button"
          class="rail-arrow"
          [attr.aria-label]="'action.next' | transloco"
          (click)="turn(1)"
        >
          <soz-icon name="chevron-right" [size]="18" />
        </button>
      </div>
    }

    <ul
      #rail
      class="rail"
      [class.mt-4]="controls()"
      [class.mt-8]="!controls()"
      [attr.aria-label]="label()"
      (scroll)="measure()"
      (pointerenter)="hold(true)"
      (pointerleave)="hold(false)"
      (focusin)="hold(true)"
      (focusout)="hold(false)"
    >
      @for (book of books(); track book.slug) {
        <li><soz-book-card [book]="card(book)" [link]="link(book)" /></li>
      }
    </ul>
  `,
})
export class BookRailComponent {
  /** The books on the shelf, in the order the page wants them. */
  readonly books = input.required<readonly BookSummary[]>();

  /** What the shelf is called, already translated: a list of links needs its own name. */
  readonly label = input('');

  /** One book further every few seconds, until a hand comes near. */
  readonly autoplay = input(false);

  /** An arrow on each side and a dot per screenful. */
  readonly controls = input(false);

  private readonly language = inject(LanguageService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly rail = viewChild<ElementRef<HTMLUListElement>>('rail');

  private readonly held = signal(false);
  private readonly screenfuls = signal(1);
  protected readonly here = signal(0);
  protected readonly pages = computed(() => this.screenfuls());
  protected readonly dots = computed(() => Array.from({ length: this.pages() }, (_, at) => at));

  protected readonly card = toCardData;

  constructor() {
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) {
        return;
      }
      this.measure();
      const onResize = () => this.measure();
      view.addEventListener('resize', onResize, { passive: true });
      this.destroyRef.onDestroy(() => view.removeEventListener('resize', onResize));

      if (!this.autoplay() || view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      // Slowly enough to read a cover before the next one takes its place.
      const walk = view.setInterval(() => {
        if (!this.held() && !this.document.hidden) {
          this.step();
        }
      }, 3500);
      this.destroyRef.onDestroy(() => view.clearInterval(walk));
    });
  }

  protected link(book: BookSummary): unknown[] {
    return ['/', this.language.code(), 'books', book.slug];
  }

  protected hold(value: boolean): void {
    this.held.set(value);
  }

  /** How many screenfuls the shelf holds, and which one is in front of the reader. */
  protected measure(): void {
    const rail = this.rail()?.nativeElement;
    if (!rail || rail.clientWidth === 0) {
      return;
    }
    this.screenfuls.set(Math.max(1, Math.ceil(rail.scrollWidth / rail.clientWidth)));
    this.here.set(Math.round(Math.abs(rail.scrollLeft) / rail.clientWidth));
  }

  /** A screenful back or on, at the reader's own pace. */
  protected turn(by: number): void {
    const rail = this.rail()?.nativeElement;
    if (rail) {
      this.slide(rail, by * rail.clientWidth);
    }
  }

  /** One book further, and back to the first once the last has been shown. */
  private step(): void {
    const rail = this.rail()?.nativeElement;
    const first = rail?.firstElementChild;
    if (!rail || !(first instanceof HTMLElement)) {
      return;
    }
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap) || 0;
    const travelled = Math.abs(rail.scrollLeft);
    const end = travelled >= rail.scrollWidth - rail.clientWidth - 2;
    this.slide(rail, end ? -travelled : first.getBoundingClientRect().width + gap);
  }

  /** The sign of the move follows the reading direction, so Arabic walks the other way. */
  private slide(rail: HTMLElement, by: number): void {
    const rtl = getComputedStyle(rail).direction === 'rtl';
    rail.scrollBy({ left: rtl ? -by : by, behavior: 'smooth' });
  }
}
