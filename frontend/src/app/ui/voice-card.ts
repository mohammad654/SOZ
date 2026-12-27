import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ReaderVoice } from '../core/api/public.models';
import { IsolatePipe, NumberPipe } from '../core/i18n/i18n.pipes';
import { LanguageService } from '../core/i18n/language.service';
import { IconComponent } from './icon';

/** The five steps of a rating, for the row of stars. */
const STARS = [1, 2, 3, 4, 5];

/**
 * What one reader wrote, as a card in a row of them: the rating, the words, and who wrote them
 * over which book. No face is fetched or invented — the initials stand in a circle instead.
 * The first card of a row may wear the cloth, so the eye has somewhere to land.
 */
@Component({
  selector: 'soz-voice-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, IsolatePipe, NumberPipe, IconComponent],
  host: { class: 'd-block h-100' },
  template: `
    <figure
      class="h-100 d-flex flex-column border border-line p-6"
      [class.on-cloth]="lead()"
      [class.border-cloth]="lead()"
    >
      <span class="d-flex align-items-center gap-1" [class.text-cloth-text]="!lead()">
        @for (step of stars; track step) {
          <soz-icon [name]="step <= voice().rating ? 'star-filled' : 'star'" [size]="16" />
        }
        <span class="visually-hidden">
          {{ 'book.reviewStars' | transloco: { rating: voice().rating | num } }}
        </span>
      </span>

      <blockquote class="mt-4 flex-grow-1 text-clamp-5" dir="auto">{{ voice().body }}</blockquote>

      <figcaption class="mt-6 d-flex align-items-center gap-3">
        <span class="avatar flex-shrink-0" aria-hidden="true">{{ initials() }}</span>
        <span class="min-w-0">
          <span class="d-block fw-semibold">{{ voice().reader | bidi }}</span>
          <a
            [routerLink]="['/', language.code(), 'books', voice().bookSlug]"
            class="d-block fs-sm opacity-80 text-clamp-1"
            [attr.lang]="voice().bookTitleLanguage"
            [attr.dir]="voice().rtl ? 'rtl' : 'ltr'"
          >{{ voice().bookTitle }}</a>
        </span>
      </figcaption>
    </figure>
  `,
})
export class VoiceCardComponent {
  readonly voice = input.required<ReaderVoice>();
  /** The one card of the row that carries the cloth. */
  readonly lead = input(false);

  protected readonly language = inject(LanguageService);
  protected readonly stars = STARS;

  /** The first letter of each of the first two words of a name, in the reader's own script. */
  protected readonly initials = computed(() =>
    this.voice()
      .reader.split(/\s+/)
      .filter((part) => part.length > 0)
      .slice(0, 2)
      .map((part) => [...part][0]?.toLocaleUpperCase(this.language.locale()) ?? '')
      .join(''),
  );
}
