import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type StatusTone = 'neutral' | 'wait' | 'progress' | 'done' | 'attention';

/**
 * A status, as a pill: a sign, a word, and a soft ground in the colour of the state. The colour
 * is the quickest of the three to read but never the only one, so the rule that meaning is not
 * carried by colour alone (§7) still holds, in print and for a reader who cannot tell the
 * colours apart.
 */
@Component({
  selector: 'soz-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="classes()">
      <span aria-hidden="true" class="text-[0.9em] leading-none">{{ mark() }}</span>
      <span>{{ label() }}</span>
    </span>
  `,
})
export class StatusLabelComponent {
  readonly label = input.required<string>();
  readonly tone = input<StatusTone>('neutral');

  protected readonly mark = computed(() => {
    switch (this.tone()) {
      case 'done':
        return '\u2713';
      case 'progress':
        return '\u25D1';
      case 'wait':
        return '\u25CB';
      case 'attention':
        return '!';
      default:
        return '\u2014';
    }
  });

  protected readonly classes = computed(() => {
    switch (this.tone()) {
      case 'done':
        return 'pill pill-ok';
      case 'progress':
        return 'pill pill-info';
      case 'wait':
        return 'pill pill-wait';
      case 'attention':
        return 'pill pill-bad';
      default:
        return 'pill';
    }
  });
}

/**
 * The tone an order's status reads in. It lives here, beside the label, because the shop, the
 * account and the admin all show the same status and must not disagree about it.
 */
export function orderStatusTone(status: string): StatusTone {
  switch (status) {
    case 'PAID':
    case 'DELIVERED':
      return 'done';
    case 'PENDING_PAYMENT':
      return 'wait';
    case 'PACKED':
    case 'SHIPPED':
      return 'progress';
    case 'CANCELLED':
    case 'EXPIRED':
    case 'REFUNDED':
      return 'attention';
    default:
      return 'neutral';
  }
}
