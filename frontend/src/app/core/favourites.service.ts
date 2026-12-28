import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { Observable, forkJoin, of } from 'rxjs';
import { AccountApiService } from './api/account-api.service';
import { SessionService } from './session.service';

const STORAGE_KEY = 'soz-favourites';

/** A book is named by a version 4 uuid. Anything else in a kept list is from before that. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/**
 * Which books this reader keeps an eye on. Nobody has to sign in first: while there is no
 * account the list lives in the browser, the way the basket does, and the moment someone signs
 * in or registers the books they kept are added to their account, so they find both. After
 * that the server owns the truth: a change is sent straight away and taken back if it is
 * refused. The list is read once per page load, so every heart on every card can show its
 * state without a request of its own.
 */
@Injectable({ providedIn: 'root' })
export class FavouritesService {
  private readonly document = inject(DOCUMENT);
  private readonly api = inject(AccountApiService);
  private readonly session = inject(SessionService);
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly ids = signal<ReadonlySet<string>>(new Set());
  private asked = false;

  readonly count = computed(() => this.ids().size);

  constructor() {
    this.ids.set(this.read());
    if (!this.inBrowser) {
      return;
    }
    /* The account may arrive long after the page did: someone signs in or registers without
       the page ever being loaded again. Whenever it arrives, the books kept in the browser go
       with it. Only the signing in is watched: before the session is known nobody is signed
       in, and a list kept in the browser must not be thrown away over that. */
    effect(() => {
      if (this.session.signedIn()) {
        this.load();
      }
    });
  }

  has(bookId: string): boolean {
    return this.ids().has(bookId);
  }

  /**
   * Asked for once, as soon as it is known who is asking. Without an account there is nothing
   * to ask: what the browser kept is already here.
   */
  load(): void {
    if (this.asked || !this.session.signedIn()) {
      return;
    }
    this.asked = true;
    this.adopt().subscribe({
      next: () => this.pull(),
      error: () => this.pull(),
    });
  }

  /**
   * @returns true when the book was added, false when it was taken off the list
   */
  toggle(bookId: string): boolean {
    const adding = !this.has(bookId);
    this.write(bookId, adding);
    if (!this.session.signedIn()) {
      this.store();
      return adding;
    }
    const request = adding ? this.api.addFavourite(bookId) : this.api.removeFavourite(bookId);
    request.subscribe({ error: () => this.write(bookId, !adding) });
    return adding;
  }

  /** Notes that a book is off the list, when another screen did the taking off. */
  forget(bookId: string): void {
    this.write(bookId, false);
  }

  /** On signing out the list goes with the account: what is left is nobody's. */
  release(): void {
    this.asked = false;
    this.ids.set(new Set());
    this.store();
  }

  /** What the browser kept while nobody was signed in now belongs to the account. */
  private adopt(): Observable<unknown> {
    const kept = [...this.ids()];
    if (kept.length === 0) {
      return of(null);
    }
    return forkJoin(kept.map((bookId) => this.api.addFavourite(bookId)));
  }

  private pull(): void {
    this.api.favourites().subscribe({
      next: (books) => {
        this.ids.set(new Set(books.map((book) => book.bookId)));
        // The account holds them now, so the browser need not keep a second copy.
        this.store();
      },
      /* A request that does not arrive says nothing about what the account holds. The list
         stays as it is, so a heart does not go empty and a count does not fall to nought over
         a lost connection; the next page load asks again. */
      error: () => {
        this.asked = false;
      },
    });
  }

  private write(bookId: string, present: boolean): void {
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

  /** Only a reader without an account keeps a list of their own in the browser. */
  private store(): void {
    const storage = this.storage();
    if (!storage) {
      return;
    }
    if (this.session.signedIn()) {
      storage.removeItem(STORAGE_KEY);
      return;
    }
    storage.setItem(STORAGE_KEY, JSON.stringify([...this.ids()]));
  }

  /**
   * What the browser kept. A book is named by its uuid (§11); a list from before that change
   * holds numbers, and those are quietly dropped instead of being sent to the server.
   */
  private read(): ReadonlySet<string> {
    const raw = this.storage()?.getItem(STORAGE_KEY);
    if (!raw) {
      return new Set();
    }
    try {
      const parsed = JSON.parse(raw) as unknown[];
      return new Set(parsed.filter((bookId): bookId is string => isUuid(bookId)));
    } catch {
      return new Set();
    }
  }

  private storage(): Storage | null {
    try {
      return this.document.defaultView?.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
