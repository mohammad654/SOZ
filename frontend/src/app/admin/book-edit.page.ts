import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminBookDetail, BookForm } from '../core/api/admin.models';
import { LanguageService } from '../core/i18n/language.service';
import { LANGUAGES } from '../core/i18n/languages';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ToastService } from '../ui/toast.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { TextTabsComponent } from './text-tabs';
import { AdminHeaderComponent } from './admin-ui';
import { Observable, of, switchMap } from 'rxjs';

/**
 * Adding or changing a book is one screen (R10.2): the texts in four languages, the cover, the
 * price, the preview and who wrote it. Stock is not typed here; it moves with a reason.
 */
@Component({
  selector: 'soz-admin-book-edit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslocoPipe,
    TextTabsComponent,
    LoadingComponent,
    ErrorStateComponent,
    AdminHeaderComponent,
  ],
  template: `
    <soz-admin-header
      [title]="(isNew() ? 'admin.book.add' : 'admin.book.edit') | transloco"
      (refresh)="result.reload()"
    >
      <button type="button" class="btn btn-secondary btn-sm" (click)="back()">
        {{ 'action.back' | transloco }}
      </button>
    </soz-admin-header>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else {
      @if (problem()) {
        <p class="mt-4 border border-bad px-3 py-2 fs-sm fw-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <form class="mt-8 d-flex flex-column gap-10" (ngSubmit)="save()">
        <section class="panel panel-round border border-line p-4 d-flex flex-column gap-4">
          <h2 class="fs-lg">{{ 'admin.book.texts' | transloco }}</h2>
          <soz-text-tabs [label]="'admin.book.title' | transloco" name="title" [(values)]="title" />
          <soz-text-tabs
            [label]="'admin.book.subtitle' | transloco"
            name="subtitle"
            [(values)]="subtitle"
          />
          <soz-text-tabs
            [label]="'admin.book.summaryShort' | transloco"
            name="summaryShort"
            [multiline]="true"
            [rows]="3"
            [(values)]="summaryShort"
          />
          <soz-text-tabs
            [label]="'admin.book.summaryLong' | transloco"
            name="summaryLong"
            [multiline]="true"
            [(values)]="summaryLong"
          />
          <soz-text-tabs
            [label]="'admin.book.metaDescription' | transloco"
            name="metaDescription"
            [multiline]="true"
            [rows]="2"
            [(values)]="metaDescription"
          />
        </section>

        <section class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <h2 class="fs-lg col-span-md-2">{{ 'admin.book.facts' | transloco }}</h2>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.slug' | transloco }}</span>
            <input name="slug" dir="ltr" [(ngModel)]="form.slug" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.language' | transloco }}</span>
            <select name="language" [(ngModel)]="form.language" class="form-select">
              @for (option of codes; track option) {
                <option [value]="option">{{ 'language.' + option | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.isbn' | transloco }}</span>
            <input name="isbn" dir="ltr" [(ngModel)]="form.isbn" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.pages' | transloco }}</span>
            <input
              name="pages"
              type="number"
              min="1"
              [(ngModel)]="form.pages"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.format' | transloco }}</span>
            <input name="format" [(ngModel)]="form.format" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.binding' | transloco }}</span>
            <select name="binding" [(ngModel)]="form.binding" class="form-select">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              <option value="PAPERBACK">{{ 'binding.PAPERBACK' | transloco }}</option>
              <option value="HARDCOVER">{{ 'binding.HARDCOVER' | transloco }}</option>
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.publishedOn' | transloco }}</span>
            <input
              name="publishedOn"
              type="date"
              [(ngModel)]="form.publishedOn"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.weight' | transloco }}</span>
            <input
              name="weightGrams"
              type="number"
              min="1"
              [(ngModel)]="form.weightGrams"
              class="form-control"
            />
          </label>
        </section>

        <section class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <h2 class="fs-lg col-span-md-2">{{ 'admin.book.money' | transloco }}</h2>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.price' | transloco }}</span>
            <input
              name="price"
              type="number"
              step="0.01"
              min="0"
              [(ngModel)]="form.price"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.salePrice' | transloco }}</span>
            <input
              name="salePrice"
              type="number"
              step="0.01"
              min="0"
              [(ngModel)]="form.salePrice"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.vatRate' | transloco }}</span>
            <input
              name="vatRate"
              type="number"
              step="0.01"
              min="0"
              [(ngModel)]="form.vatRate"
              class="form-control"
            />
          </label>
          <label class="d-flex align-items-start gap-3 py-2">
            <input
              name="fixedPrice"
              type="checkbox"
              [(ngModel)]="form.fixedPrice"
              class="form-check-input mt-1"
            />
            <span>
              <span class="fw-medium">{{ 'admin.book.fixedPrice' | transloco }}</span>
              <span class="d-block fs-sm opacity-80">
                {{ 'admin.book.fixedPrice.hint' | transloco }}
              </span>
            </span>
          </label>
        </section>

        <section class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <h2 class="fs-lg col-span-md-2">{{ 'admin.book.people' | transloco }}</h2>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.authors' | transloco }}</span>
            <select
              name="authorIds"
              multiple
              size="6"
              [(ngModel)]="form.authorIds"
              class="form-control"
            >
              @for (author of authors.data() ?? []; track author.id) {
                <option [ngValue]="author.id">{{ author.name }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.genres' | transloco }}</span>
            <select
              name="genreIds"
              multiple
              size="6"
              [(ngModel)]="form.genreIds"
              class="form-control"
            >
              @for (genre of genres.data() ?? []; track genre.id) {
                <option [ngValue]="genre.id">{{ genreName(genre.name.values) }}</option>
              }
            </select>
          </label>
        </section>

        <section class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <h2 class="fs-lg col-span-md-2">{{ 'admin.book.filesAndStatus' | transloco }}</h2>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.cover' | transloco }}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              (change)="uploadCover($event)"
              class="form-control"
            />
            @if (form.coverFileId) {
              <span class="fs-sm opacity-70">
                {{ 'admin.book.coverChosen' | transloco: { id: form.coverFileId } }}
              </span>
            }
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.previewPdf' | transloco }}</span>
            <input
              type="file"
              accept="application/pdf"
              (change)="uploadPdf($event)"
              class="form-control"
            />
            @if (form.previewPdfFileId) {
              <span class="fs-sm opacity-70">
                {{ 'admin.book.pdfChosen' | transloco: { id: form.previewPdfFileId } }}
              </span>
            }
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.filter.status' | transloco }}</span>
            <select name="status" [(ngModel)]="form.status" class="form-select">
              @for (option of statuses; track option) {
                <option [value]="option">{{ 'bookStatus.' + option | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex align-items-start gap-3 py-2">
            <input name="featured" type="checkbox" [(ngModel)]="form.featured" class="form-check-input mt-1" />
            <span class="fw-medium">{{ 'admin.book.featured' | transloco }}</span>
          </label>
        </section>

        <div class="d-flex flex-wrap align-items-center gap-4">
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            [disabled]="saving()"
          >{{ 'action.save' | transloco }}</button>
          <button type="button" class="btn btn-quiet btn-sm" (click)="back()">
            {{ 'action.cancel' | transloco }}
          </button>
        </div>
      </form>

      @if (!isNew() && result.data(); as book) {
        <section class="mt-8 panel panel-round border border-line p-4">
          <h2 class="fs-lg">{{ 'admin.book.preview' | transloco }}</h2>
          <p class="mt-2 opacity-80">{{ 'admin.book.preview.hint' | transloco }}</p>
          <p class="mt-3 fs-sm opacity-70">
            {{ 'admin.book.preview.pages' | transloco: { pages: book.previewPages.join(', ') || '-' } }}
          </p>
          <div class="mt-4 d-flex flex-wrap align-items-end gap-4">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.book.preview.choose' | transloco }}</span>
              <input
                name="previewPages"
                dir="ltr"
                [(ngModel)]="previewPages"
                placeholder="1,2,3"
                class="form-control"
              />
            </label>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              [disabled]="saving()"
              (click)="makePreview()"
            >{{ 'admin.book.preview.make' | transloco }}</button>
          </div>
        </section>

        <section class="mt-8 panel panel-round border border-line p-4">
          <h2 class="fs-lg">{{ 'admin.book.stock' | transloco }}</h2>
          <p class="mt-2 opacity-80">{{ 'admin.stock.onlyMovements' | transloco }}</p>
          <p class="numeric mt-3 fs-2xl">{{ book.stock }}</p>
          <div class="mt-4 d-flex flex-wrap align-items-end gap-4">
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.stock.quantity' | transloco }}</span>
              <input
                name="quantity"
                type="number"
                [(ngModel)]="movement.quantity"
                class="form-control w-auto"
              />
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.stock.reason' | transloco }}</span>
              <select
                name="reason"
                [(ngModel)]="movement.reason"
                class="form-select"
              >
                @for (reason of reasons; track reason) {
                  <option [value]="reason">{{ 'stockReason.' + reason | transloco }}</option>
                }
              </select>
            </label>
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.stock.note' | transloco }}</span>
              <input
                name="movementNote"
                [(ngModel)]="movement.note"
                class="form-control"
              />
            </label>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              [disabled]="saving()"
              (click)="moveStock(book.id)"
            >{{ 'admin.stock.book' | transloco }}</button>
          </div>
        </section>
      }
    }
  `,
})
export class AdminBookEditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly codes = LANGUAGES.map((item) => item.code);
  protected readonly statuses = ['DRAFT', 'PUBLISHED', 'COMING_SOON'];
  protected readonly reasons = [
    'PRINT_RUN',
    'RETURN',
    'CORRECTION',
    'DAMAGE',
    'GIFT',
    'INITIAL',
  ];

  protected readonly title = signal<Record<string, string>>({});
  protected readonly subtitle = signal<Record<string, string>>({});
  protected readonly summaryShort = signal<Record<string, string>>({});
  protected readonly summaryLong = signal<Record<string, string>>({});
  protected readonly metaDescription = signal<Record<string, string>>({});

  protected form: Omit<BookForm, 'title' | 'subtitle' | 'summaryShort' | 'summaryLong' | 'metaDescription'> = {
    slug: '',
    language: this.language.code(),
    pages: null,
    format: null,
    binding: null,
    isbn: null,
    publishedOn: null,
    price: 0,
    salePrice: null,
    vatRate: 9,
    fixedPrice: true,
    weightGrams: 400,
    status: 'DRAFT',
    featured: false,
    coverFileId: null,
    previewPdfFileId: null,
    authorIds: [] as string[],
    genreIds: [] as string[],
  };

  protected previewPages = '';
  protected movement = { quantity: 0, reason: 'PRINT_RUN', note: '' };

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly bookId = signal<string | null>(null);
  private filled = false;

  protected readonly isNew = computed(() => this.bookId() === null);

  protected readonly authors = load(() => this.api.authors());
  protected readonly genres = load(() => this.api.genres());

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const raw = params.get('id');
        const id = raw === null || raw === 'new' ? null : raw;
        this.bookId.set(id);
        return id === null ? of(null) : this.api.book(id);
      }),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.books'),
        path: '/admin/books',
        noindex: true,
      },
      this.language.code(),
    );
    effect(() => {
      const book = this.result.data();
      if (book && !this.filled) {
        this.filled = true;
        this.fill(book);
      }
    });
  }

  private fill(book: AdminBookDetail): void {
    this.title.set({ ...book.title.values });
    this.subtitle.set({ ...book.subtitle.values });
    this.summaryShort.set({ ...book.summaryShort.values });
    this.summaryLong.set({ ...book.summaryLong.values });
    this.metaDescription.set({ ...book.metaDescription.values });
    this.form = {
      slug: book.slug,
      language: book.language,
      pages: book.pages,
      format: book.format,
      binding: book.binding,
      isbn: book.isbn,
      publishedOn: book.publishedOn,
      price: book.price,
      salePrice: book.salePrice,
      vatRate: book.vatRate,
      fixedPrice: book.fixedPrice,
      weightGrams: book.weightGrams,
      status: book.status,
      featured: book.featured,
      coverFileId: book.coverFileId,
      previewPdfFileId: book.previewPdfFileId,
      authorIds: [...book.authorIds],
      genreIds: [...book.genreIds],
    };
  }

  protected genreName(values: Record<string, string>): string {
    return values[this.language.code()] ?? values['nl'] ?? Object.values(values)[0] ?? '';
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    // A book without a writer is refused by the server, which only names the field in the body.
    // Saying so here names it on the screen, the way the stock screen names a missing quantity.
    if (this.form.authorIds.length === 0) {
      this.problem.set('admin.book.needAuthor');
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const body: BookForm = {
      ...this.form,
      title: this.title(),
      subtitle: this.subtitle(),
      summaryShort: this.summaryShort(),
      summaryLong: this.summaryLong(),
      metaDescription: this.metaDescription(),
    };
    const id = this.bookId();
    const call = id === null ? this.api.createBook(body) : this.api.updateBook(id, body);
    call.subscribe({
      next: (book) => {
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
        if (id === null) {
          void this.router.navigate(['/', this.language.code(), 'admin', 'books', book.id]);
        } else {
          this.result.reload();
        }
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected makePreview(): void {
    const id = this.bookId();
    if (id === null) {
      return;
    }
    const pages = this.previewPages
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((page) => Number.isInteger(page) && page > 0);
    if (pages.length === 0) {
      this.problem.set('admin.book.preview.needPages');
      return;
    }
    this.saving.set(true);
    this.api.makePreview(id, pages).subscribe({
      next: () => {
        this.saving.set(false);
        this.previewPages = '';
        this.toasts.show(this.transloco.translate('admin.book.preview.made'));
        this.result.reload();
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }

  protected moveStock(bookId: string): void {
    if (this.movement.quantity === 0) {
      this.problem.set('admin.stock.needQuantity');
      return;
    }
    this.saving.set(true);
    this.api
      .moveStock({
        bookId,
        quantity: this.movement.quantity,
        reason: this.movement.reason,
        note: this.movement.note.trim() === '' ? null : this.movement.note.trim(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.movement = { quantity: 0, reason: 'PRINT_RUN', note: '' };
          this.toasts.show(this.transloco.translate('admin.stock.booked'));
          this.result.reload();
        },
        error: (error: unknown) => {
          this.problem.set(ApiError.from(error).messageKey);
          this.saving.set(false);
        },
      });
  }

  protected uploadCover(event: Event): void {
    this.upload(event, (file) => this.api.uploadImage(file), (id) => (this.form.coverFileId = id));
  }

  protected uploadPdf(event: Event): void {
    this.upload(event, (file) => this.api.uploadPdf(file), (id) => (this.form.previewPdfFileId = id));
  }

  private upload(
    event: Event,
    send: (file: File) => Observable<{ id: string }>,
    keep: (id: string) => void,
  ): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    send(file).subscribe({
      next: (uploaded) => {
        keep(uploaded.id);
        this.toasts.show(this.transloco.translate('admin.file.uploaded'));
      },
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'books']);
  }
}
