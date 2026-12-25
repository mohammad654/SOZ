import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type StatusTone = 'neutral' | 'progress' | 'done' | 'attention';

/**
 * A status, in ink with a mark and a word. Meaning is never carried by colour alone, so the
 * rule of at most two text colours per page (R2.3) also holds in the portals.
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
        return '\u25CB';
      case 'attention':
        return '!';
      default:
        return '\u2014';
    }
  });

  protected readonly classes = computed(() => {
    const base =
      'inline-flex items-center gap-1.5 border px-2 py-0.5 text-sm text-ink whitespace-nowrap';
    return this.tone() === 'attention'
      ? `${base} border-ink font-medium`
      : `${base} border-line`;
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
