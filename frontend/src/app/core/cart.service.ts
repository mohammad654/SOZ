import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { isUuid } from './favourites.service';

export interface CartLine {
  /** The book's public uuid; the number that links the tables never leaves the server (§11). */
  readonly bookId: string;
  readonly quantity: number;
}

const STORAGE_KEY = 'soz-cart';
const MAX_PER_BOOK = 99;

/**
 * The basket lives in the browser and holds nothing but book ids and quantities (§7 of the
 * shop rules). Every price, every total and every check on stock comes from the server.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<readonly CartLine[]>([]);

  readonly lines = this.state.asReadonly();
  readonly count = computed(() => this.state().reduce((total, line) => total + line.quantity, 0));
  readonly isEmpty = computed(() => this.state().length === 0);

  constructor() {
    this.state.set(this.read());
  }

  add(bookId: string, quantity = 1): void {
    this.state.update((lines) => {
      const existing = lines.find((line) => line.bookId === bookId);
      const next = existing
        ? lines.map((line) =>
            line.bookId === bookId
              ? { bookId, quantity: clamp(line.quantity + quantity) }
              : line,
          )
        : [...lines, { bookId, quantity: clamp(quantity) }];
      return next;
    });
    this.write();
  }

  setQuantity(bookId: string, quantity: number): void {
    if (quantity <= 0) {
      this.remove(bookId);
      return;
    }
    this.state.update((lines) =>
      lines.map((line) => (line.bookId === bookId ? { bookId, quantity: clamp(quantity) } : line)),
    );
    this.write();
  }

  remove(bookId: string): void {
    this.state.update((lines) => lines.filter((line) => line.bookId !== bookId));
    this.write();
  }

  clear(): void {
    this.state.set([]);
    this.write();
  }

  quantityOf(bookId: string): number {
    return this.state().find((line) => line.bookId === bookId)?.quantity ?? 0;
  }

  private write(): void {
    this.storage()?.setItem(STORAGE_KEY, JSON.stringify(this.state()));
  }

  private read(): readonly CartLine[] {
    const raw = this.storage()?.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    try {
      /* A basket from before the books were named by uuid holds numbers. Such a line is
         dropped, so the basket opens empty instead of asking the server about a number. */
      const parsed = JSON.parse(raw) as CartLine[];
      return parsed
        .filter((line) => isUuid(line.bookId) && line.quantity > 0)
        .map((line) => ({ bookId: line.bookId, quantity: clamp(line.quantity) }));
    } catch {
      return [];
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

function clamp(quantity: number): number {
  return Math.max(1, Math.min(Math.trunc(quantity), MAX_PER_BOOK));
}
