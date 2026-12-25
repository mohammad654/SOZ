import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { IconComponent } from './icon';
import { LogoComponent } from './logo';

/**
 * The footer: who Soz is, the way around the site, customer service, and how to reach the house.
 * The newsletter has its own block on the home page, so the sign-up form lives in one place
 * (soz-newsletter-form) and is not asked for twice on the same screen.
 */
@Component({
  selector: 'soz-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, IconComponent, LogoComponent],
  template: `
    <footer class="on-cloth no-print mt-24">
      <div class="shell grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4 lg:gap-12">
        <div class="flex flex-col gap-4">
          <soz-logo [height]="64" [withSubtitle]="true" />
          <p class="measure text-sm opacity-90">{{ 'footer.tagline' | transloco }}</p>
          <p class="measure text-sm opacity-80">{{ 'footer.about' | transloco }}</p>
        </div>

        <nav [attr.aria-label]="'footer.links' | transloco">
          <h2 class="mb-4 text-lg">{{ 'footer.links' | transloco }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            @for (item of links; track item.key) {
              <li>
                <a
                  [routerLink]="['/', language.code(), ...item.path]"
                  class="inline-flex min-h-[32px] items-center hover:underline"
                >{{ item.key | transloco }}</a>
              </li>
            }
          </ul>
        </nav>

        <nav [attr.aria-label]="'footer.service' | transloco">
          <h2 class="mb-4 text-lg">{{ 'footer.service' | transloco }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            <li>
              <a
                [routerLink]="['/', language.code(), 'withdrawal']"
                class="inline-flex min-h-[32px] items-center hover:underline"
              >{{ 'footer.withdrawal' | transloco }}</a>
            </li>
            @for (page of legalPages; track page) {
              <li>
                <a
                  [routerLink]="['/', language.code(), 'pages', page]"
                  class="inline-flex min-h-[32px] items-center hover:underline"
                >{{ 'page.' + page | transloco }}</a>
              </li>
            }
          </ul>
        </nav>

        <div>
          <h2 class="mb-4 text-lg">{{ 'footer.contact' | transloco }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            <li>
              <a href="mailto:info@sozpublishing.nl" class="inline-flex min-h-[32px] items-center hover:underline">
                info&#64;sozpublishing.nl
              </a>
            </li>
            <li>
              <a href="tel:+31618255346" class="ltr-number inline-flex min-h-[32px] items-center hover:underline">
                +31 6 18255346
              </a>
            </li>
            <li>
              <a
                href="https://wa.me/31618255346"
                rel="noopener noreferrer"
                target="_blank"
                class="inline-flex min-h-[32px] items-center hover:underline"
              >{{ 'footer.whatsapp' | transloco }}</a>
            </li>
          </ul>
          <ul class="mt-4 flex items-center gap-3">
            <li>
              <a
                href="https://www.facebook.com/share/1K9tsdnD3W/"
                rel="noopener noreferrer"
                target="_blank"
                class="inline-flex min-h-[44px] items-center gap-2 text-sm hover:underline"
              >Facebook</a>
            </li>
            <li aria-hidden="true" class="opacity-50">·</li>
            <li>
              <a
                href="https://www.instagram.com/sozpublishing"
                rel="noopener noreferrer"
                target="_blank"
                class="inline-flex min-h-[44px] items-center gap-2 text-sm hover:underline"
              >Instagram</a>
            </li>
          </ul>
          <a
            [routerLink]="['/', language.code(), 'contact']"
            class="btn btn-outline btn-sm mt-4"
          >
            {{ 'nav.contact' | transloco }}
            <soz-icon name="arrow" [size]="16" />
          </a>
        </div>
      </div>

      <div class="shell rule-top flex flex-wrap items-center justify-between gap-3 py-5 text-sm">
        <p>{{ 'footer.rights' | transloco }}</p>
        <p class="opacity-85">{{ 'footer.company' | transloco }}</p>
      </div>
    </footer>
  `,
  styles: [
    `
      .rule-top {
        border-top: 1px solid currentColor;
        opacity: 0.95;
      }
    `,
  ],
})
export class FooterComponent {
  protected readonly language = inject(LanguageService);

  protected readonly links = [
    { key: 'nav.books', path: ['books'] },
    { key: 'nav.store', path: ['store'] },
    { key: 'nav.authors', path: ['authors'] },
    { key: 'nav.news', path: ['news'] },
    { key: 'nav.publish', path: ['publish'] },
    { key: 'nav.about', path: ['about'] },
  ];

  protected readonly legalPages = [
    'algemene-voorwaarden',
    'privacyverklaring',
    'cookiebeleid',
    'retour-en-verzending',
    'betalen-en-leveren',
    'bedrijfsgegevens',
  ];
}
