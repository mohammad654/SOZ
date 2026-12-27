import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';

/** The period the finance screens work in: this year so far, unless the owner picks another. */
export interface Period {
  from: string;
  to: string;
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function thisYear(today = new Date()): Period {
  return { from: `${today.getFullYear()}-01-01`, to: isoDay(today) };
}

/** The month that is running, from its first day up to today. */
export function thisMonth(today = new Date()): Period {
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  return { from: `${month}-01`, to: isoDay(today) };
}

/**
 * The period every finance screen works in: two days and the button that applies them. It sits in
 * the bar above the table, where the other screens keep their filters.
 */
@Component({
  selector: 'soz-finance-period',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe],
  template: `
    <form class="d-flex flex-wrap align-items-center gap-2" (ngSubmit)="apply.emit()">
      <label class="d-flex align-items-center gap-2 fs-sm" [for]="fieldId() + '-from'">
        {{ 'finance.from' | transloco }}
      </label>
      <input
        [id]="fieldId() + '-from'"
        name="from"
        type="date"
        class="form-control form-control-sm w-auto"
        [ngModel]="from()"
        (ngModelChange)="from.set($event)"
      />
      <label class="d-flex align-items-center gap-2 fs-sm" [for]="fieldId() + '-to'">
        {{ 'finance.to' | transloco }}
      </label>
      <input
        [id]="fieldId() + '-to'"
        name="to"
        type="date"
        class="form-control form-control-sm w-auto"
        [ngModel]="to()"
        (ngModelChange)="to.set($event)"
      />
      <button type="submit" class="btn btn-primary btn-sm">{{ 'finance.apply' | transloco }}</button>
    </form>
  `,
  styles: [':host { display: contents; }'],
})
export class FinancePeriodComponent {
  readonly fieldId = input.required<string>();
  readonly from = model.required<string>();
  readonly to = model.required<string>();
  readonly apply = output<void>();
}
