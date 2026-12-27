import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PublicApiService } from '../core/api/public-api.service';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { HouseFiguresComponent } from '../ui/house-figures';
import { IconComponent, IconName } from '../ui/icon';
import { LogoComponent } from '../ui/logo';
import { NewsletterBandComponent } from '../ui/newsletter-band';
import { PageHeadComponent } from '../ui/page-head';
import { VoiceCardComponent } from '../ui/voice-card';

/** One of the three things the house watches over, with the mark and the page behind it. */
interface Value {
  readonly key: string;
  readonly icon: IconName;
  readonly path: string;
}

/**
 * About Soz (R4.6): who the house is, what it stands for and in which languages it works. It
 * reads as a page of its own: the house beside its pictures, what it watches over as three
 * cards, what readers wrote, what the house holds in figures, and the way to reach us.
 */
@Component({
  selector: 'soz-about-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    HouseFiguresComponent,
    IconComponent,
    LogoComponent,
    NewsletterBandComponent,
    PageHeadComponent,
    VoiceCardComponent,
  ],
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

    <!-- ---------------------------------------------------------- the house -->
    <section class="shell section">
      <div class="d-grid align-items-center gap-12 grid-md-even">
        <div class="position-relative">
          <div class="d-grid gap-4 grid-2">
            <div class="aspect-3x4 overflow-hidden">
              <img
                class="photo-plate"
                src="/images/home-about-1280.webp"
                srcset="/images/home-about-640.webp 640w, /images/home-about-1280.webp 1280w"
                sizes="(min-width: 768px) 24vw, 45vw"
                alt=""
                width="1280"
                height="1706"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div class="aspect-3x4 overflow-hidden mt-12">
              <img
                class="photo-plate"
                src="/images/home-writers-1280.webp"
                srcset="/images/home-writers-640.webp 640w, /images/home-writers-1280.webp 1280w"
                sizes="(min-width: 768px) 24vw, 45vw"
                alt=""
                width="1280"
                height="1706"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>

          @if (figures(); as count) {
            <!-- A figure counted in the database, never a round number written by hand. -->
            <span class="about-badge on-cloth text-center p-5">
              <span class="numeric d-block font-display fs-3xl lh-sm">{{ count.books }}</span>
              <span class="mt-1 d-block fs-sm">{{ 'about.badge.books' | transloco }}</span>
            </span>
          }
        </div>

        <div>
          <h2>{{ 'about.house.title' | transloco }}</h2>
          <div class="prose-soz text-preline mt-5 opacity-85">{{ 'about.story' | transloco }}</div>

          <ul class="mt-8 d-grid gap-3 grid-sm-2">
            @for (option of languages; track option.code) {
              <li class="d-flex align-items-center gap-3">
                <soz-icon class="text-cloth-text" [name]="'check'" [size]="18" />
                <span [attr.lang]="option.code">{{ 'language.' + option.code | transloco }}</span>
              </li>
            }
          </ul>
          <p class="measure mt-4 fs-sm opacity-80">{{ 'about.languages.text' | transloco }}</p>

          <a
            [routerLink]="['/', language.code(), 'publish']"
            class="btn btn-primary mt-8"
          >{{ 'about.work.publish' | transloco }}</a>
        </div>
      </div>
    </section>

    <!-- ---------------------------------------------------------- what we watch over -->
    <section class="panel">
      <div class="shell section">
        <div class="text-center">
          <h2>{{ 'about.values.title' | transloco }}</h2>
          <p class="measure mx-auto mt-4 opacity-85">{{ 'about.values.intro' | transloco }}</p>
        </div>

        <ul class="mt-10 d-grid gap-6 grid-md-3">
          @for (value of values; track value.key) {
            <li class="h-100 d-flex flex-column border border-line bg-paper p-6">
              <span class="promise-tile" aria-hidden="true">
                <soz-icon [name]="value.icon" [size]="24" />
              </span>
              <h3 class="mt-5 fs-xl">{{ 'about.value.' + value.key | transloco }}</h3>
              <p class="mt-3 flex-grow-1 opacity-85">
                {{ 'about.value.' + value.key + '.text' | transloco }}
              </p>
              <a [routerLink]="['/', language.code(), value.path]" class="link mt-5 fs-sm">
                {{ 'about.value.more' | transloco }}
                <soz-icon [name]="'arrow-right'" [size]="16" />
              </a>
            </li>
          }
        </ul>
      </div>
    </section>

    <!-- ---------------------------------------------------------- what readers wrote -->
    @if (voices().length > 0) {
      <section class="shell section">
        <div class="section-head">
          <div>
            <h2>{{ 'book.reviews' | transloco }}</h2>
            <p class="measure mt-2 fs-sm opacity-80">{{ 'about.voices.intro' | transloco }}</p>
          </div>
        </div>
        <ul class="mt-8 d-grid gap-6 grid-md-3">
          @for (said of voices(); track said.id; let first = $first) {
            <li><soz-voice-card [voice]="said" [lead]="first" /></li>
          }
        </ul>
      </section>
    }

    <!-- ---------------------------------------------------------- what the house holds -->
    @if (figures(); as count) {
      <section class="panel">
        <div class="shell section">
          <soz-house-figures [figures]="count" />
        </div>
      </section>
    }

    <!-- ---------------------------------------------------------- working together -->
    <section class="shell section text-center">
      <h2>{{ 'about.work.title' | transloco }}</h2>
      <p class="measure mx-auto mt-4 opacity-85">{{ 'about.work.text' | transloco }}</p>
      <div class="mt-8 d-flex flex-wrap justify-content-center gap-4">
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

    <!-- ---------------------------------------------------------- the newsletter -->
    <section class="shell section pt-0">
      <soz-newsletter-band />
    </section>
  `,
  styles: [
    `
      /* The figure sits on the corner of the pictures, half on the paper and half on the
         photograph, the way a stamp sits on a parcel. */
      .about-badge {
        position: absolute;
        inset-block-end: 1.5rem;
        inset-inline-start: 0;
        min-inline-size: 7.5rem;
        border-radius: var(--radius-sheet);
      }
    `,
  ],
})
export class AboutPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGUAGES;

  private readonly api = inject(PublicApiService);
  private readonly content = load(() => this.api.home());

  /** The figures and the voices the home page already counts; the about page shows no others. */
  protected readonly figures = computed(() => this.content.data()?.figures ?? null);
  protected readonly voices = computed(() => this.content.data()?.voices ?? []);

  /** What the house watches over, each with the page that shows it being done. */
  protected readonly values: readonly Value[] = [
    { key: 'language', icon: 'language', path: 'books' },
    { key: 'craft', icon: 'feather', path: 'publish' },
    { key: 'openness', icon: 'eye', path: 'authors' },
  ];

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
