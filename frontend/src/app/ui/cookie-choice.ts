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
        class="position-fixed bottom-0 inset-inline-0 z-40 border-top border-line bg-paper-warm no-print"
        [attr.aria-label]="title()"
      >
        <div class="shell d-flex flex-column gap-3 py-4 flex-md-row align-items-md-center justify-content-md-between">
          <p class="measure fs-sm">
            {{ description() }}
            <a [routerLink]="policyLink()" class="link">{{ policyLabel() }}</a>
          </p>
          <div class="d-flex flex-wrap gap-3">
            <button
              type="button"
              class="min-h-44 border border-cloth px-4 py-2"
              (click)="consent.refuse()"
            >
              {{ refuseLabel() }}
            </button>
            <button
              type="button"
              class="min-h-44 bg-cloth px-4 py-2 text-on-cloth"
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
