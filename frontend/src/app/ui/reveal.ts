import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent } from './icon';

/**
 * Show or hide a password. It sits at the end of its own field and touches nothing the form
 * sends: only the field's type changes, so the value, the binding and the validation stay as
 * they are. A button with only a mark on it carries its own name (§7).
 */
@Component({
  selector: 'soz-reveal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, IconComponent],
  host: { class: 'd-contents' },
  template: `
    <button
      type="button"
      class="reveal"
      [attr.aria-pressed]="shown()"
      [attr.aria-label]="(shown() ? 'form.password.hide' : 'form.password.show') | transloco"
      [attr.title]="(shown() ? 'form.password.hide' : 'form.password.show') | transloco"
      (click)="toggle()"
    >
      <soz-icon [name]="shown() ? 'eye-off' : 'eye'" [size]="20" />
    </button>
  `,
  styles: [
    `
      .reveal {
        position: absolute;
        inset-block: 0;
        inset-inline-end: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        inline-size: 2.75rem;
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
    `,
  ],
})
export class RevealComponent {
  /** The field this button belongs to, handed over as a template reference. */
  readonly field = input.required<HTMLInputElement>();

  protected readonly shown = signal(false);
  protected readonly label = computed(() => (this.shown() ? 'form.password.hide' : 'form.password.show'));

  protected toggle(): void {
    const shown = !this.shown();
    this.shown.set(shown);
    this.field().type = shown ? 'text' : 'password';
  }
}
