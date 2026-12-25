import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatNumber } from '../core/i18n/format';

export interface DonutSlice {
  readonly label: string;
  readonly value: number;
}

interface Arc {
  readonly label: string;
  readonly value: string;
  readonly colour: string;
  readonly share: number;
  readonly length: number;
  readonly offset: number;
}

/** The ring is drawn once around a circle of this radius; the sums below follow from it. */
const RADIUS = 60;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A ring of the house colours with the total in the middle, and the same figures written out as a
 * list beside it. No charting library: it is six arcs on one circle, and a dependency that ships a
 * rendering engine to every admin page is a poor trade.
 *
 * The list is the chart, not a caption: every slice states its name, its figure and its share in
 * words, so the ring never carries a meaning on colour alone (§7).
 */
@Component({
  selector: 'soz-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="m-0 flex flex-wrap items-center gap-6">
      <figcaption class="sr-only">{{ label() }}</figcaption>
      <div class="relative shrink-0">
        <svg viewBox="0 0 160 160" class="block h-[160px] w-[160px]" role="presentation">
          <circle
            cx="80"
            cy="80"
            [attr.r]="radius"
            fill="none"
            stroke="var(--color-line)"
            stroke-width="18"
          />
          @for (arc of arcs(); track arc.label) {
            <circle
              cx="80"
              cy="80"
              [attr.r]="radius"
              fill="none"
              [attr.stroke]="arc.colour"
              stroke-width="18"
              [attr.stroke-dasharray]="arc.length + ' ' + (circumference - arc.length)"
              [attr.stroke-dashoffset]="-arc.offset"
              transform="rotate(-90 80 80)"
            >
              <title>{{ arc.label }}: {{ arc.value }}</title>
            </circle>
          }
        </svg>
        <div
          class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          <span class="numeric text-2xl">{{ totalText() }}</span>
          <span class="text-xs opacity-70">{{ totalLabel() }}</span>
        </div>
      </div>

      <ul class="min-w-[9rem] flex-1 flex-col text-sm">
        @for (arc of arcs(); track arc.label) {
          <li class="flex items-center gap-2 py-1">
            <span
              class="inline-block h-2.5 w-2.5 shrink-0"
              [style.background]="arc.colour"
              aria-hidden="true"
            ></span>
            <span class="min-w-0 flex-1 truncate">{{ arc.label }}</span>
            <span class="numeric">{{ arc.value }}</span>
            <span class="numeric w-12 text-end opacity-70">{{ arc.share }}%</span>
          </li>
        }
      </ul>
    </figure>
  `,
})
export class DonutChartComponent {
  readonly slices = input.required<readonly DonutSlice[]>();
  readonly label = input('');
  readonly totalText = input('');
  readonly totalLabel = input('');
  readonly locale = input('nl-NL');

  protected readonly radius = RADIUS;
  protected readonly circumference = CIRCUMFERENCE;

  /**
   * Six marks that stay apart on paper in every language's cloth. The ring never carries the
   * meaning on its own, so a seventh slice may repeat the quietest ink.
   */
  private readonly colours = [
    'var(--color-cloth-text)',
    'var(--color-sun)',
    'var(--color-leaf)',
    'color-mix(in srgb, var(--color-cloth-text) 45%, var(--color-paper))',
    'color-mix(in srgb, var(--color-ink) 55%, var(--color-paper))',
    'color-mix(in srgb, var(--color-ink) 25%, var(--color-paper))',
  ];

  protected readonly arcs = computed<Arc[]>(() => {
    const slices = this.slices().filter((slice) => slice.value > 0);
    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    let used = 0;
    return slices.map((slice, index) => {
      const share = total === 0 ? 0 : slice.value / total;
      const arc: Arc = {
        label: slice.label,
        value: formatNumber(slice.value, this.locale()),
        colour: this.colours[index] ?? this.colours[this.colours.length - 1],
        share: Math.round(share * 100),
        length: share * CIRCUMFERENCE,
        offset: used,
      };
      used += arc.length;
      return arc;
    });
  });
}
