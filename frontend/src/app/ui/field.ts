import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let fieldCounter = 0;

/**
 * A labelled field. The label is always there (never only a placeholder), the error is shown in
 * words and ink, and the field is tied to its error with aria-describedby.
 */
@Component({
  selector: 'soz-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FieldComponent), multi: true },
  ],
  template: `
    <div class="flex flex-col gap-1.5">
      <label [attr.for]="id" class="text-sm font-medium text-ink">
        {{ label() }}
        @if (required()) {
          <span aria-hidden="true">*</span>
        }
      </label>

      @if (hint()) {
        <p [id]="id + '-hint'" class="text-sm opacity-75">{{ hint() }}</p>
      }

      @if (multiline()) {
        <textarea
          [id]="id"
          [rows]="rows()"
          [value]="value()"
          [attr.name]="name()"
          [attr.maxlength]="maxlength()"
          [attr.placeholder]="placeholder() || null"
          [attr.dir]="dir()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [attr.autocomplete]="autocomplete() || null"
          [disabled]="disabled()"
          [required]="required()"
          class="w-full border border-line bg-paper px-3 py-2 text-ink focus:border-cloth"
          (input)="onInput($event)"
          (blur)="onTouched()"
        ></textarea>
      } @else {
        <input
          [id]="id"
          [type]="type()"
          [value]="value()"
          [attr.name]="name()"
          [attr.maxlength]="maxlength()"
          [attr.inputmode]="inputmode() || null"
          [attr.placeholder]="placeholder() || null"
          [attr.dir]="dir()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [attr.autocomplete]="autocomplete() || null"
          [disabled]="disabled()"
          [required]="required()"
          class="w-full border border-line bg-paper px-3 py-2 text-ink focus:border-cloth min-h-[44px]"
          (input)="onInput($event)"
          (blur)="onTouched()"
        />
      }

      @if (error()) {
        <p [id]="id + '-error'" class="text-sm font-medium text-ink flex items-start gap-1.5">
          <span aria-hidden="true">!</span>
          <span>{{ error() }}</span>
        </p>
      }
    </div>
  `,
})
export class FieldComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password' | 'tel' | 'number' | 'date' | 'url'>('text');
  readonly name = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly multiline = input(false);
  readonly rows = input(5);
  readonly maxlength = input<number | null>(null);
  readonly inputmode = input<string | null>(null);
  readonly autocomplete = input<string | null>(null);
  /** User text in another language keeps its own direction. */
  readonly dir = input<'ltr' | 'rtl' | 'auto'>('auto');

  protected readonly id = `soz-field-${++fieldCounter}`;
  protected readonly value = signal('');
  protected readonly disabled = signal(false);

  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  protected describedBy(): string | null {
    const parts: string[] = [];
    if (this.hint()) {
      parts.push(`${this.id}-hint`);
    }
    if (this.error()) {
      parts.push(`${this.id}-error`);
    }
    return parts.length ? parts.join(' ') : null;
  }

  protected onInput(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    this.value.set(target.value);
    this.onChange(target.value);
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
