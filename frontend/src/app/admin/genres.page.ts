import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { GenreRow } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { TextTabsComponent } from './text-tabs';
import { IconComponent } from '../ui/icon';

/** The genres a book can sit in. Small enough to edit in the list itself. */
@Component({
  selector: 'soz-admin-genres-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, TextTabsComponent, LoadingComponent, ErrorStateComponent, IconComponent],
  template: `
    <h1>{{ 'admin.nav.genres' | transloco }}</h1>

    @if (problem()) {
      <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
        {{ problem() | transloco }}
      </p>
    }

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
      <table class="soz-table mt-8 w-full">
        <caption class="sr-only">{{ 'admin.nav.genres' | transloco }}</caption>
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ 'admin.genre.name' | transloco }}</th>
            <th scope="col" class="text-start">{{ 'admin.book.slug' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.sortOrder' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.author.books' | transloco }}</th>
            <th scope="col" class="text-end">{{ 'admin.genre.action' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (genre of genres(); track genre.id) {
            <tr>
              <td>{{ genre.name.values[language.code()] || genre.slug }}</td>
              <td dir="ltr">{{ genre.slug }}</td>
              <td class="numeric text-end">{{ genre.sortOrder }}</td>
              <td class="numeric text-end">{{ genre.books }}</td>
              <td class="text-end">
                <button type="button" class="link min-h-[44px]" (click)="edit(genre)">
                  <soz-icon name="edit" [size]="16" />
                  {{ 'action.edit' | transloco }}
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>

      <form class="mt-10 flex flex-col gap-6 border-t border-line pt-8" (ngSubmit)="save()">
        <h2>{{ (editing() === null ? 'admin.genre.add' : 'admin.genre.edit') | transloco }}</h2>

        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.slug' | transloco }}</span>
            <input
              name="slug"
              dir="ltr"
              [(ngModel)]="slug"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.genre.sortOrder' | transloco }}</span>
            <input
              name="sortOrder"
              type="number"
              min="0"
              [(ngModel)]="sortOrder"
              class="min-h-[44px] border border-line px-3 py-2"
            />
          </label>
        </div>

        <soz-text-tabs [label]="'admin.genre.name' | transloco" name="name" [(values)]="name" />

        <div class="flex flex-wrap items-center gap-4">
          <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper" [disabled]="saving()">
            {{ 'action.save' | transloco }}
          </button>
          @if (editing() !== null) {
            <button type="button" class="link min-h-[44px]" (click)="reset()">
              {{ 'action.cancel' | transloco }}
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class AdminGenresPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly result = load(() => this.api.genres());
  protected readonly genres = signal<readonly GenreRow[]>([]);
  protected readonly editing = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly name = signal<Record<string, string>>({});
  protected slug = '';
  protected sortOrder = 0;

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.genres'), path: '/admin/genres', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const rows = this.result.data();
      if (rows) {
        this.genres.set(rows);
      }
    });
  }

  protected edit(genre: GenreRow): void {
    this.editing.set(genre.id);
    this.slug = genre.slug;
    this.sortOrder = genre.sortOrder;
    this.name.set({ ...genre.name.values });
  }

  protected reset(): void {
    this.editing.set(null);
    this.slug = '';
    this.sortOrder = 0;
    this.name.set({});
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const form = { slug: this.slug, name: this.name(), sortOrder: this.sortOrder };
    const id = this.editing();
    const call = id === null ? this.api.createGenre(form) : this.api.updateGenre(id, form);
    call.subscribe({
      next: (rows) => {
        this.genres.set(rows);
        this.saving.set(false);
        this.reset();
        this.toasts.show(this.transloco.translate('admin.saved'));
      },
      error: (error: unknown) => {
        this.problem.set(ApiError.from(error).messageKey);
        this.saving.set(false);
      },
    });
  }
}
