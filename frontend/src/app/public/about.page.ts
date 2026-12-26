import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { LogoComponent } from '../ui/logo';
import { PageHeadComponent } from '../ui/page-head';

/** About Soz (R4.6): who the house is, what it stands for and in which languages it works. */
@Component({
  selector: 'soz-about-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LogoComponent, PageHeadComponent],
  template: `
    <soz-page-head
      [image]="'about-header'"
      [heading]="'about.title' | transloco"
      [intro]="'about.lead' | transloco"
      [eager]="true"
    >
      <div class="mt-8">
        <soz-logo [height]="90" [withSubtitle]="true" [label]="'about.logoLabel' | transloco" />
      </div>
    </soz-page-head>

    <div class="shell section mw-3xl">
      <div class="prose-soz text-preline fs-lg">{{ 'about.story' | transloco }}</div>

      <section class="mt-16">
        <div class="section-head"><h2>{{ 'about.values.title' | transloco }}</h2></div>
        <ul class="mt-6 d-flex flex-column">
          @for (value of values; track value) {
            <li class="border-bottom border-line py-5">
              <h3 class="fs-xl">{{ 'about.value.' + value | transloco }}</h3>
              <p class="mt-2 opacity-85">{{ 'about.value.' + value + '.text' | transloco }}</p>
            </li>
          }
        </ul>
      </section>

      <section class="mt-16">
        <div class="section-head"><h2>{{ 'about.languages.title' | transloco }}</h2></div>
        <p class="mt-4 opacity-85">{{ 'about.languages.text' | transloco }}</p>
        <ul class="mt-4 d-flex flex-wrap gap-3">
          @for (option of languages; track option.code) {
            <li class="chip" [attr.lang]="option.code">
              {{ 'language.' + option.code | transloco }}
            </li>
          }
        </ul>
      </section>

      <section class="mt-16">
        <div class="section-head"><h2>{{ 'about.work.title' | transloco }}</h2></div>
        <p class="measure mt-4 opacity-85">{{ 'about.work.text' | transloco }}</p>
        <div class="mt-6 d-flex flex-wrap gap-4">
          <a
            [routerLink]="['/', language.code(), 'publish']"
            class="btn btn-primary"
          >{{ 'about.work.publish' | transloco }}</a>
          <a
            [routerLink]="['/', language.code(), 'contact']"
            class="btn btn-outline border-ink"
          >{{ 'about.work.contact' | transloco }}</a>
        </div>
      </section>
    </div>
  `,
})
export class AboutPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGUAGES;
  protected readonly values = ['language', 'craft', 'openness'];

  constructor() {
    const transloco = inject(TranslocoService);
    inject(SeoService).set(
      {
        title: transloco.translate('about.seo.title'),
        description: transloco.translate('about.seo.description'),
        path: '/about',
      },
      this.language.code(),
    );
  }
}
