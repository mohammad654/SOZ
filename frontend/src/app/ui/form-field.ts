import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { I18n } from '../core/i18n/i18n';
import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from './icon';

/**
 * One field for every form on the site: a label above the control, then a hint, or the reason it
 * was refused. The control itself is written by the page and carries `id` and
 * `aria-describedby`, so the label and the message really belong to it.
 */
@Component({
  selector: 'soz-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  template: `
    <div class="soz-field" [class.is-invalid]="errorCode() !== null">
      <label class="soz-field-label" [attr.for]="fieldId()">
        {{ labelKey() | t }}
        @if (optional()) {
          <span class="soz-field-optional">{{ 'form.optional' | t }}</span>
        }
      </label>

      <ng-content />

      @if (errorCode() !== null) {
        <p class="soz-field-error" [id]="fieldId() + '-error'">
          <soz-icon name="warning" [size]="14" />
          {{ errorText() }}
        </p>
      } @else if (hintKey() !== null) {
        <span class="soz-field-hint" [id]="fieldId() + '-hint'">{{ hintKey()! | t }}</span>
      }
    </div>
  `,
})
export class FormFieldComponent {
  private readonly i18n = inject(I18n);

  readonly fieldId = input.required<string>();
  readonly labelKey = input.required<string>();
  readonly hintKey = input<string | null>(null);
  /** The code the server sent for this field, such as `field.required`. */
  readonly errorCode = input<string | null>(null);
  readonly optional = input(false);

  protected readonly errorText = computed(() => this.i18n.errorText(this.errorCode() ?? ''));
}
