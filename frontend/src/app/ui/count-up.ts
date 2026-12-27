import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** How long a figure takes to reach itself. */
const CLIMB = 1200;

/**
 * A figure that counts up to itself once it comes into view. The server renders the number in
 * full, so a page without scripts, a search engine and a reader who has asked for less movement
 * all see the figure straight away; only in the browser, and only once, does it climb.
 */
@Component({
  selector: 'soz-count-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumberPipe],
  host: { class: 'd-inline-block' },
  template: `{{ (shown() ?? value()) | num }}`,
})
export class CountUpComponent {
  /** The figure itself, as it is to be read when the climb is over. */
  readonly value = input.required<number>();

  /** Nothing while the figure simply stands there; a number while it climbs. */
  protected readonly shown = signal<number | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      if (!('IntersectionObserver' in view)) {
        this.climb(view);
        return;
      }
      const watcher = new view.IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          watcher.disconnect();
          this.climb(view);
        }
      });
      watcher.observe(this.host.nativeElement);
      this.destroyRef.onDestroy(() => watcher.disconnect());
    });
  }

  /** From nought to the figure, quickly at first and slowly at the end. */
  private climb(view: Window): void {
    const target = this.value();
    if (target <= 0) {
      return;
    }
    let frame = 0;
    const started = view.performance.now();
    const step = (now: number) => {
      const part = Math.min(1, (now - started) / CLIMB);
      const eased = 1 - Math.pow(1 - part, 3);
      this.shown.set(part < 1 ? Math.round(target * eased) : null);
      if (part < 1) {
        frame = view.requestAnimationFrame(step);
      }
    };
    this.shown.set(0);
    frame = view.requestAnimationFrame(step);
    this.destroyRef.onDestroy(() => view.cancelAnimationFrame(frame));
  }
}
