import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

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
      <span class="media-shot h-24 w-24 flex-shrink-0">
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
            aria-hidden="true"
          >{{ initials() }}</span>
        }
      </span>
      <span class="d-flex flex-column gap-1">
        <span class="font-display fs-xl" dir="auto">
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

  protected initials(): string {
    return this.author()
      .name.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('');
  }
}
