import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookCoverComponent } from './book-cover';

export interface BookCardData {
  readonly slug: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly authors: string;
  readonly coverUrl: string | null;
  readonly price: string | null;
  readonly availability: 'IN_STOCK' | 'SOLD_OUT' | 'COMING_SOON';
}

/**
 * A book in a list: cover, title, author, price and what the visitor can do with it. The whole
 * card is one link, so one tab stop reaches the book.
 */
@Component({
  selector: 'soz-book-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BookCoverComponent],
  template: `
    <a
      [routerLink]="link()"
      class="group flex h-full flex-col gap-3 focus-visible:outline-offset-4"
    >
      <soz-book-cover
        class="w-full transition-transform duration-300 group-hover:-translate-y-1"
        [title]="book().title"
        [author]="book().authors"
        [imageUrl]="book().coverUrl"
        [language]="book().titleLanguage"
        [eager]="eager()"
      />
      <div class="flex flex-col gap-0.5">
        <h3
          class="text-base leading-snug"
          [attr.lang]="book().titleLanguage"
          dir="auto"
        >{{ book().title }}</h3>
        <p class="text-sm opacity-80" dir="auto">{{ book().authors }}</p>
        <p class="mt-1 flex items-baseline gap-2 text-sm">
          @if (book().price) {
            <span class="numeric font-medium">{{ book().price }}</span>
          }
          @if (book().availability !== 'IN_STOCK') {
            <span class="opacity-80">{{ availabilityLabel() }}</span>
          }
        </p>
      </div>
    </a>
  `,
})
export class BookCardComponent {
  readonly book = input.required<BookCardData>();
  readonly link = input.required<unknown[]>();
  readonly availabilityLabel = input('');
  readonly eager = input(false);
}
