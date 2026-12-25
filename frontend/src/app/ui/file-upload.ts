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
    <div class="flex flex-col gap-2">
      <label [attr.for]="id" class="flex items-center gap-2 text-sm font-medium">
        <soz-icon name="upload" [size]="16" />
        {{ label() }}
      </label>
      <p class="text-sm opacity-75">{{ hint() }}</p>
      <input
        [id]="id"
        type="file"
        [attr.accept]="accept()"
        [required]="required()"
        class="block w-full border border-line bg-paper px-3 py-2 file:me-3 file:border-0
               file:bg-cloth file:px-3 file:py-1.5 file:text-gold"
        [attr.aria-describedby]="error() ? id + '-error' : null"
        (change)="onChoose($event)"
      />
      @if (chosenName()) {
        <p class="text-sm">{{ chosenName() }} ({{ chosenSize() }})</p>
      }
      @if (error()) {
        <p [id]="id + '-error'" class="flex items-center gap-2 text-sm font-medium" role="alert">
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
