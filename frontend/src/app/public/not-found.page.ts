import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/** A page that does not exist. The server answers with a real 404 for this route (Phase 14). */
@Component({
  selector: 'soz-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="shell section grid gap-12 md:grid-cols-[minmax(0,32rem)_minmax(0,20rem)] md:items-center">
      <div class="max-w-2xl">
      <h1>{{ 'notfound.title' | transloco }}</h1>
      <p class="mt-4 measure opacity-80">{{ 'notfound.description' | transloco }}</p>
      <div class="mt-8 flex flex-wrap gap-4">
        <a
          [routerLink]="['/', language.code()]"
          class="btn btn-primary btn-sm"
        >{{ 'notfound.home' | transloco }}</a>
        <a
          [routerLink]="['/', language.code(), 'books']"
          class="btn btn-outline btn-sm border-cloth"
        >{{ 'nav.books' | transloco }}</a>
      </div>
      </div>

      <img
        class="photo-plate aspect-[4/3]"
        src="/images/notfound-1280.webp"
        srcset="/images/notfound-640.webp 640w, /images/notfound-1280.webp 1280w"
        sizes="(min-width: 768px) 20rem, 100vw"
        alt=""
        width="1280"
        height="960"
        loading="lazy"
        decoding="async"
      />
    </div>
  `,
})
export class NotFoundPageComponent {
  protected readonly language = inject(LanguageService);

  constructor() {
    const transloco = inject(TranslocoService);
    inject(SeoService).set(
      { title: transloco.translate('notfound.title'), path: '/404', noindex: true, status: 404 },
      this.language.code(),
    );
  }
}
