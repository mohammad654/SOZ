import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsentService } from '../core/consent.service';

/**
 * The cookie question. It offers refusing as plainly as accepting, and nothing is measured
 * before the visitor has chosen (D-16).
 */
@Component({
  selector: 'soz-cookie-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (consent.mustAsk()) {
      <section
        class="fixed bottom-0 inset-inline-0 z-40 border-t border-line bg-paper-warm no-print"
        [attr.aria-label]="title()"
      >
        <div class="shell flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
          <p class="measure text-sm">
            {{ description() }}
            <a [routerLink]="policyLink()" class="underline">{{ policyLabel() }}</a>
          </p>
          <div class="flex flex-wrap gap-3">
            <button
              type="button"
              class="min-h-[44px] border border-cloth px-4 py-2"
              (click)="consent.refuse()"
            >
              {{ refuseLabel() }}
            </button>
            <button
              type="button"
              class="min-h-[44px] bg-cloth px-4 py-2 text-gold"
              (click)="consent.accept()"
            >
              {{ acceptLabel() }}
            </button>
          </div>
        </div>
      </section>
    }
  `,
  styles: [
    `
      .inset-inline-0 {
        inset-inline: 0;
      }
    `,
  ],
})
export class CookieChoiceComponent {
  readonly title = input('');
  readonly description = input('');
  readonly acceptLabel = input('');
  readonly refuseLabel = input('');
  readonly policyLabel = input('');
  readonly policyLink = input.required<unknown[]>();

  protected readonly consent = inject(ConsentService);
}
