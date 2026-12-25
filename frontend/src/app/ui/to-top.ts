import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent } from './icon';

/**
 * Back to the top of a long page. It appears only once there is something to come back from, and
 * it is a real button with a name of its own, so a keyboard and a screen reader reach it too.
 * The jump itself is left to the page: `scroll-behavior` is smooth in the stylesheet and turns
 * instant under prefers-reduced-motion, so this needs no second rule about movement.
 */
@Component({
  selector: 'soz-to-top',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, IconComponent],
  template: `
    @if (shown()) {
      <button
        type="button"
        class="to-top btn-icon no-print fixed bottom-20 end-4 z-30 shadow-[var(--shadow-lift)]"
        (click)="toTop()"
      >
        <span class="to-top-arrow"><soz-icon name="arrow" /></span>
        <span class="sr-only">{{ 'nav.toTop' | transloco }}</span>
      </button>
    }
  `,
  styles: [
    `
      .to-top-arrow {
        display: inline-flex;
        /* The arrow points up, whichever way the page reads. */
        transform: rotate(-90deg);
      }

      .to-top {
        animation: soz-fade 200ms ease both;
      }
    `,
  ],
})
export class ToTopComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly shown = signal(false);

  constructor() {
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) {
        return;
      }
      const onScroll = (): void => this.shown.set(view.scrollY > 600);
      onScroll();
      view.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => view.removeEventListener('scroll', onScroll));
    });
  }

  protected toTop(): void {
    this.document.defaultView?.scrollTo({ top: 0 });
  }
}
