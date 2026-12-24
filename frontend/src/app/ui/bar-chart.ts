import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatMoney } from '../core/i18n/format';

export interface BarPoint {
  readonly label: string;
  readonly amount: number;
}

interface Bar {
  readonly label: string;
  readonly amount: number;
  readonly text: string;
  readonly up: number;
  readonly down: number;
}

/**
 * A bar per month, in cloth, on the paper the rest of the page uses. A month that cost more than it
 * brought in hangs under the line, so a loss is visible instead of missing. The numbers stay in the
 * table beside the chart, which is what a screen reader reads.
 */
@Component({
  selector: 'soz-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="m-0">
      <figcaption class="text-sm font-medium">{{ label() }}</figcaption>
      <div class="mt-3 flex items-stretch gap-1" [style.height.rem]="12" role="presentation">
        @for (bar of bars(); track bar.label) {
          <div class="flex min-w-0 flex-1 flex-col justify-end" [title]="bar.label + ': ' + bar.text">
            <div class="flex flex-1 flex-col justify-end">
              <div class="bg-cloth" [style.height.%]="bar.up"></div>
            </div>
            <div class="border-t border-ink"></div>
            <div class="flex flex-1 flex-col justify-start">
              <div class="bg-gold" [style.height.%]="bar.down"></div>
            </div>
          </div>
        }
      </div>
      <ol class="mt-2 flex gap-1 text-xs opacity-70">
        @for (bar of bars(); track bar.label) {
          <li class="min-w-0 flex-1 truncate text-center" dir="ltr">{{ short(bar.label) }}</li>
        }
      </ol>
    </figure>
  `,
})
export class BarChartComponent {
  readonly points = input.required<readonly BarPoint[]>();
  readonly label = input('');
  readonly locale = input('nl-NL');

  protected readonly bars = computed<Bar[]>(() => {
    const points = this.points();
    const largest = points.reduce((most, point) => Math.max(most, Math.abs(point.amount)), 0);
    return points.map((point) => {
      const share = largest === 0 ? 0 : (Math.abs(point.amount) / largest) * 100;
      return {
        label: point.label,
        amount: point.amount,
        text: formatMoney(point.amount, this.locale()),
        up: point.amount >= 0 ? share : 0,
        down: point.amount < 0 ? share : 0,
      };
    });
  });

  /** A month reads as 2027-03; on a narrow screen the year is the part that can go. */
  protected short(label: string): string {
    const parts = label.split('-');
    return parts.length === 2 ? parts[1] : label;
  }
}
