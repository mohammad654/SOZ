import { Injectable, computed, inject, signal } from '@angular/core';
import { AccountApiService } from './api/account-api.service';
import { SessionService } from './session.service';

/**
 * Which books this reader keeps an eye on. The list is read once per page load, so every heart
 * on every card can show its state without a request of its own. The server owns the truth: a
 * change is sent straight away and taken back if it is refused.
 */
@Injectable({ providedIn: 'root' })
export class FavouritesService {
  private readonly api = inject(AccountApiService);
  private readonly session = inject(SessionService);
  private readonly ids = signal<ReadonlySet<number>>(new Set());
  private asked = false;

  readonly count = computed(() => this.ids().size);

  has(bookId: number): boolean {
    return this.ids().has(bookId);
  }

  /** Asked for once, and only for someone who is signed in. */
  load(): void {
    if (this.asked || !this.session.signedIn()) {
      return;
    }
    this.asked = true;
    this.api.favourites().subscribe({
      next: (books) => this.ids.set(new Set(books.map((book) => book.bookId))),
      error: () => this.ids.set(new Set()),
    });
  }

  /**
   * @returns true when the book was added, false when it was taken off the list
   */
  toggle(bookId: number): boolean {
    const adding = !this.has(bookId);
    this.write(bookId, adding);
    const request = adding ? this.api.addFavourite(bookId) : this.api.removeFavourite(bookId);
    request.subscribe({ error: () => this.write(bookId, !adding) });
    return adding;
  }

  /** Notes that a book is off the list, when another screen did the taking off. */
  forget(bookId: number): void {
    this.write(bookId, false);
  }

  private write(bookId: number, present: boolean): void {
    this.ids.update((current) => {
      const next = new Set(current);
      if (present) {
        next.add(bookId);
      } else {
        next.delete(bookId);
      }
      return next;
    });
  }
}
