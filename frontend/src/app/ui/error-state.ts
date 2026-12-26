import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { ApiError } from '../core/api/api-error';
import { I18n } from '../core/i18n/i18n';
import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from './icon';

/**
 * Something went wrong. The reader sees the text that belongs to the error code, never the
 * server's own message, and can try again.
 */
@Component({
  selector: 'soz-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  template: `
    <div class="soz-state soz-state-bad" role="alert">
      <span class="soz-state-mark">
        <soz-icon name="warning" [size]="20" />
      </span>
      <p class="soz-state-title">{{ 'state.error.title' | t }}</p>
      <p class="soz-state-text">{{ text() }}</p>
      <button type="button" class="btn-outline-cloth btn-sm-soz mt-2" (click)="retry.emit()">
        <soz-icon name="retry" [size]="14" />
        {{ 'action.retry' | t }}
      </button>
    </div>
  `,
})
export class ErrorStateComponent {
  private readonly i18n = inject(I18n);

  /** The error the API sent, if there is one; otherwise the general text. */
  readonly error = input<ApiError | null>(null);

  readonly retry = output<void>();

  protected readonly text = computed(() => {
    const failure = this.error();
    return failure === null ? this.i18n.t('state.error.description') : this.i18n.errorText(failure);
  });
}
