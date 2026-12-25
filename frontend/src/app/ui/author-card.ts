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
    <a [routerLink]="link()" class="media-card no-grow flex items-start gap-4">
      <span class="media-shot h-24 w-24 flex-none">
        @if (author().photoUrl) {
          <img
            [src]="author().photoUrl"
            alt=""
            width="96"
            height="96"
            loading="lazy"
            decoding="async"
            class="h-24 w-24 object-cover"
          />
        } @else {
          <span
            class="on-cloth flex h-24 w-24 items-center justify-center
                   font-[family-name:var(--font-display)] text-2xl"
            aria-hidden="true"
          >{{ initials() }}</span>
        }
      </span>
      <span class="flex flex-col gap-1">
        <span class="font-[family-name:var(--font-display)] text-xl" dir="auto">
          {{ author().name }}
        </span>
        <span class="text-sm opacity-80 line-clamp-3" dir="auto">{{ author().shortBio }}</span>
        <span class="text-sm">{{ booksLabel() }}</span>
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
