import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatMoney, formatNumber } from '../core/i18n/format';

export interface BarPoint {
  readonly label: string;
  readonly amount: number;
}

interface Bar {
  readonly label: string;
  readonly short: string;
  readonly amount: number;
  readonly text: string;
  readonly up: number;
  readonly down: number;
}

/**
 * A bar per month or per day, in cloth, on the paper the rest of the page uses. A bar that hangs
 * under the line is a loss, so a negative month is visible instead of missing. The same figures
 * stand once more in a table only a screen reader reads, which is the chart's text version (§7).
 */
@Component({
  selector: 'soz-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="m-0">
      <figcaption class="fs-sm fw-medium">
        {{ label() }}
        @if (unit()) {
          <span class="opacity-70">· {{ unit() }}</span>
        }
      </figcaption>
      <div class="mt-3 d-flex align-items-stretch gap-1" [style.height.rem]="height()" role="presentation">
        @for (bar of bars(); track bar.label) {
          <div class="d-flex min-w-0 flex-equal flex-column justify-content-end" [title]="bar.label + ': ' + bar.text">
            <div class="d-flex flex-fill flex-column justify-content-end">
              <div class="bg-cloth" [style.height.%]="bar.up"></div>
            </div>
            <div class="border-top border-ink"></div>
            <div class="d-flex flex-fill flex-column justify-content-start">
              <div class="bg-gold" [style.height.%]="bar.down"></div>
            </div>
          </div>
        }
      </div>
      <ol class="mt-2 d-flex gap-1 fs-xs opacity-70" aria-hidden="true">
        @for (bar of bars(); track bar.label) {
          <li class="min-w-0 flex-equal text-truncate text-center" dir="ltr">{{ bar.short }}</li>
        }
      </ol>
      <table class="visually-hidden">
        <caption>
          {{ label() }}
        </caption>
        <tbody>
          @for (bar of bars(); track bar.label) {
            <tr>
              <th scope="row">{{ bar.label }}</th>
              <td>{{ bar.text }}</td>
            </tr>
          }
        </tbody>
      </table>
    </figure>
  `,
})
export class BarChartComponent {
  readonly points = input.required<readonly BarPoint[]>();
  readonly label = input('');
  readonly locale = input('nl-NL');
  /** Money by default; a count of orders or copies is not money and is written as a plain number. */
  readonly kind = input<'money' | 'count'>('money');
  /** What the figures are, written beside the title: euros, orders, copies. */
  readonly unit = input('');
  readonly height = input(12);

  protected readonly bars = computed<Bar[]>(() => {
    const points = this.points();
    const money = this.kind() === 'money';
    const largest = points.reduce((most, point) => Math.max(most, Math.abs(point.amount)), 0);
    return points.map((point) => {
      const share = largest === 0 ? 0 : (Math.abs(point.amount) / largest) * 100;
      return {
        label: point.label,
        short: short(point.label),
        amount: point.amount,
        text: money
          ? formatMoney(point.amount, this.locale())
          : formatNumber(point.amount, this.locale()),
        up: point.amount >= 0 ? share : 0,
        down: point.amount < 0 ? share : 0,
      };
    });
  });
}

/** A month reads as 2027-03 and a day as 2027-03-18; the year is the part that can go. */
function short(label: string): string {
  const parts = label.split('-');
  if (parts.length === 3) {
    return parts[2];
  }
  return parts.length === 2 ? parts[1] : label;
}
