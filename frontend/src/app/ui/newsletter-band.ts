import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { NewsletterFormComponent } from './newsletter-form';

/**
 * The newsletter as a banner: one block of warm paper that says what the letter is for and asks
 * for an address. The same block on every page that carries it, so a reader meets it once.
 */
@Component({
  selector: 'soz-newsletter-band',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, NewsletterFormComponent],
  host: { class: 'd-block' },
  template: `
    <div class="newsletter-band">
      <div class="d-grid align-items-md-center gap-8 p-8 p-md-12 grid-md-2">
        <div>
          <h2>{{ 'home.newsletter.title' | transloco }}</h2>
          <p class="measure mt-3 opacity-90">{{ 'footer.newsletter.intro' | transloco }}</p>
        </div>
        <soz-newsletter-form [onBand]="true" />
      </div>
    </div>
  `,
})
export class NewsletterBandComponent {}
