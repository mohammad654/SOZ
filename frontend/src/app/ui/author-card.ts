import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The Arabic block and the forms that follow it, enough to know a name by its script. */
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

export interface AuthorCardData {
  readonly slug: string;
  readonly name: string;
  readonly photoUrl: string | null;
  readonly shortBio: string;
  readonly bookCount: number;
}

/** An author in a list: a portrait when there is one, otherwise the initials on cloth. */
@Component({
  selector: 'soz-author-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <a [routerLink]="link()" class="media-card no-grow d-flex align-items-start gap-4">
      <span class="media-shot rounded h-24 w-24 flex-shrink-0">
        @if (author().photoUrl) {
          <img
            [src]="author().photoUrl"
            alt=""
            width="96"
            height="96"
            loading="lazy"
            decoding="async"
            class="h-24 w-24 object-fit-cover"
          />
        } @else {
          <span
            class="on-cloth d-flex h-24 w-24 align-items-center justify-content-center
                   font-display fs-2xl"
            [attr.lang]="script()"
            aria-hidden="true"
          >{{ initials() }}</span>
        }
      </span>
      <span class="d-flex flex-column gap-1">
        <span class="font-display fs-xl" [attr.lang]="script()" dir="auto">
          {{ author().name }}
        </span>
        <span class="fs-sm opacity-80 text-clamp-3" dir="auto">{{ author().shortBio }}</span>
        <span class="fs-sm">{{ booksLabel() }}</span>
      </span>
    </a>
  `,
})
export class AuthorCardComponent {
  readonly author = input.required<AuthorCardData>();
  readonly link = input.required<unknown[]>();
  readonly booksLabel = input('');

  /**
   * The first letter of each of the first two words of a name. A letter is counted by what it
   * is, not by how it is stored, so a name outside the basic plane keeps its first letter.
   */
  protected initials(): string {
    return this.author()
      .name.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => [...part][0] ?? '')
      .join('');
  }

  /**
   * Arabic script in a name, so the letters are set in the Arabic face. Poppins and Open Sans
   * carry no Arabic, and without this the browser falls back to whatever it has (§7).
   */
  protected script(): string | null {
    return ARABIC.test(this.author().name) ? 'ar' : null;
  }
}
