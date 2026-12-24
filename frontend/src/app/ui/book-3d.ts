import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

/**
 * The 3D view of a book (R5.1), in CSS only: a cover, a spine and the block of pages. It turns
 * with the mouse, with touch and with the arrow keys, and it stands still when the visitor asks
 * for reduced motion. In a right-to-left page the book is mirrored, so the spine stays on the
 * reading side.
 */
@Component({
  selector: 'soz-book-3d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="scene"
      tabindex="0"
      role="img"
      [attr.aria-label]="label()"
      (pointermove)="onPointerMove($event)"
      (pointerleave)="reset()"
      (keydown)="onKey($event)"
    >
      <div class="book" [style.transform]="transform()">
        <div class="face front">
          @if (coverUrl()) {
            <img
              [src]="coverUrl()"
              [alt]="''"
              width="220"
              height="330"
              fetchpriority="high"
              decoding="async"
              class="h-full w-full object-cover"
            />
          } @else {
            <div class="on-cloth flex h-full w-full flex-col justify-between p-4 text-start">
              <span class="text-[0.6rem] uppercase tracking-[0.18em] opacity-70">Soz</span>
              <span class="font-[family-name:var(--font-display)] text-lg leading-tight" dir="auto">
                {{ title() }}
              </span>
              <span class="text-xs opacity-85" dir="auto">{{ author() }}</span>
            </div>
          }
        </div>
        <div class="face spine on-cloth">
          <span class="spine-text" dir="auto">{{ title() }}</span>
        </div>
        <div class="face pages"></div>
        <div class="face back on-cloth"></div>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .scene {
        perspective: 1600px;
        display: grid;
        place-items: center;
        padding: 1.5rem 0;
      }

      .book {
        position: relative;
        inline-size: 220px;
        block-size: 330px;
        transform-style: preserve-3d;
        transform: rotateY(-22deg) rotateX(4deg);
        transition: transform 400ms cubic-bezier(0.22, 0.61, 0.36, 1);
      }

      /* In a right-to-left page the whole book is mirrored. */
      :host-context([dir='rtl']) .book {
        transform: rotateY(22deg) rotateX(4deg);
      }

      .face {
        position: absolute;
        inset: 0;
        backface-visibility: hidden;
      }

      .front {
        transform: translateZ(14px);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
      }

      .back {
        transform: translateZ(-14px) rotateY(180deg);
      }

      .spine {
        inline-size: 28px;
        inset-inline-start: -14px;
        transform: rotateY(-90deg) translateZ(14px);
        transform-origin: center;
        display: grid;
        place-items: center;
        overflow: hidden;
      }

      .spine-text {
        writing-mode: vertical-rl;
        font-size: 0.7rem;
        white-space: nowrap;
        padding-block: 0.5rem;
      }

      .pages {
        inline-size: 26px;
        inset-inline-end: -13px;
        transform: rotateY(90deg) translateZ(207px);
        background: repeating-linear-gradient(
          to right,
          var(--paper-warm) 0 2px,
          color-mix(in srgb, var(--ink) 12%, var(--paper-warm)) 2px 3px
        );
      }

      @media (prefers-reduced-motion: reduce) {
        .book {
          transition: none;
        }
      }

      @media (max-width: 480px) {
        .book {
          inline-size: 170px;
          block-size: 255px;
        }
      }
    `,
  ],
})
export class Book3dComponent {
  readonly title = input.required<string>();
  readonly author = input('');
  readonly coverUrl = input<string | null>(null);
  readonly label = input('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly angleY = signal(-22);
  private readonly angleX = signal(4);

  protected readonly transform = computed(
    () => `rotateY(${this.angleY()}deg) rotateX(${this.angleX()}deg)`,
  );

  protected onPointerMove(event: PointerEvent): void {
    if (this.prefersReducedMotion()) {
      return;
    }
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const relativeX = (event.clientX - box.left) / box.width - 0.5;
    const relativeY = (event.clientY - box.top) / box.height - 0.5;
    this.angleY.set(Math.round(-22 + relativeX * 60));
    this.angleX.set(Math.round(4 - relativeY * 24));
  }

  protected onKey(event: KeyboardEvent): void {
    const step = 8;
    switch (event.key) {
      case 'ArrowLeft':
        this.angleY.update((value) => value - step);
        break;
      case 'ArrowRight':
        this.angleY.update((value) => value + step);
        break;
      case 'ArrowUp':
        this.angleX.update((value) => Math.min(value + step, 40));
        break;
      case 'ArrowDown':
        this.angleX.update((value) => Math.max(value - step, -40));
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected reset(): void {
    this.angleY.set(-22);
    this.angleX.set(4);
  }

  private prefersReducedMotion(): boolean {
    const view = this.host.nativeElement.ownerDocument?.defaultView;
    return view?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
  }
}
