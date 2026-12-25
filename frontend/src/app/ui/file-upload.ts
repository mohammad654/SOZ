import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { IconComponent } from './icon';

/**
 * Choosing a file. The browser check is only for comfort: the server decides the type from the
 * first bytes and the size from what really arrives.
 */
@Component({
  selector: 'soz-file-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="d-flex flex-column gap-2">
      <label [attr.for]="id" class="d-flex align-items-center gap-2 fs-sm fw-medium">
        <soz-icon name="upload" [size]="16" />
        {{ label() }}
      </label>
      <p class="fs-sm opacity-75">{{ hint() }}</p>
      <input
        [id]="id"
        type="file"
        [attr.accept]="accept()"
        [required]="required()"
        class="file-field d-block w-100 border border-line bg-paper px-3 py-2"
        [attr.aria-describedby]="error() ? id + '-error' : null"
        (change)="onChoose($event)"
      />
      @if (chosenName()) {
        <p class="fs-sm">{{ chosenName() }} ({{ chosenSize() }})</p>
      }
      @if (error()) {
        <p [id]="id + '-error'" class="d-flex align-items-center gap-2 fs-sm fw-medium" role="alert">
          <soz-icon name="error" [size]="16" />
          {{ error() }}
        </p>
      }
    </div>
  `,
})
export class FileUploadComponent {
  readonly label = input.required<string>();
  readonly hint = input('');
  readonly accept = input('.pdf,.doc,.docx,.odt');
  readonly required = input(false);
  readonly error = input<string | null>(null);
  readonly chosen = output<File | null>();

  protected readonly id = `soz-upload-${Math.random().toString(36).slice(2, 9)}`;
  protected readonly chosenName = signal<string | null>(null);
  protected readonly chosenSize = signal<string>('');

  protected onChoose(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.chosenName.set(file?.name ?? null);
    this.chosenSize.set(file ? `${Math.round(file.size / 1024)} kB` : '');
    this.chosen.emit(file);
  }
}
