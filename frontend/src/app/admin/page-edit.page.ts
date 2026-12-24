import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { of, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { WrittenPageDetail, WrittenPageForm } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { TextTabsComponent } from './text-tabs';

/** One written page. Legal pages carry the draft mark until someone qualified has read them. */
@Component({
  selector: 'soz-admin-page-edit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, TextTabsComponent, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ (isNew() ? 'admin.page.add' : 'admin.page.edit') | transloco }}</h1>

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
        <p class="mt-6 border border-ink px-3 py-2 text-sm font-medium" role="alert">
          {{ problem() | transloco }}
        </p>
      }

      <form class="mt-8 flex flex-col gap-8" (ngSubmit)="save()">
        <div class="grid gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.book.slug' | transloco }}</span>
            <input name="slug" dir="ltr" [(ngModel)]="form.slug" class="min-h-[44px] border border-line px-3 py-2" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'admin.post.status' | transloco }}</span>
            <select name="status" [(ngModel)]="form.status" class="min-h-[44px] border border-line px-3 py-2">
              @for (value of statuses; track value) {
                <option [value]="value">{{ 'contentStatus.' + value | transloco }}</option>
              }
            </select>
          </label>
          <label class="flex items-center gap-3">
            <input name="legal" type="checkbox" [(ngModel)]="form.legal" class="size-5" />
            <span class="font-medium">{{ 'admin.page.legal' | transloco }}</span>
          </label>
          <label class="flex items-start gap-3">
            <input name="concept" type="checkbox" [(ngModel)]="form.concept" class="mt-1 size-5" />
            <span>
              <span class="font-medium">{{ 'admin.page.concept' | transloco }}</span>
              <span class="block text-sm opacity-80">{{ 'admin.page.concept.text' | transloco }}</span>
            </span>
          </label>
        </div>

        <soz-text-tabs [label]="'admin.page.title' | transloco" name="title" [(values)]="title" />
        <soz-text-tabs
          [label]="'admin.page.body' | transloco"
          name="body"
          [multiline]="true"
          [rows]="16"
          [(values)]="body"
        />

        <div class="flex flex-wrap items-center gap-4">
          <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper" [disabled]="saving()">
            {{ 'action.save' | transloco }}
          </button>
          <button type="button" class="min-h-[44px] underline" (click)="back()">
            {{ 'action.cancel' | transloco }}
          </button>
        </div>
      </form>
    }
  `,
})
export class AdminPageEditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly statuses = ['DRAFT', 'PUBLISHED'];
  protected readonly title = signal<Record<string, string>>({});
  protected readonly body = signal<Record<string, string>>({});

  protected form: Omit<WrittenPageForm, 'title' | 'body'> = {
    slug: '',
    legal: false,
    concept: true,
    status: 'DRAFT',
  };

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly pageId = signal<number | null>(null);
  private filled = false;

  protected readonly isNew = computed(() => this.pageId() === null);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const raw = params.get('id');
        const id = raw === null || raw === 'new' ? null : Number(raw);
        this.pageId.set(id);
        return id === null ? of(null) : this.api.page(id);
      }),
    ),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.pages'), path: '/admin/pages', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const page = this.result.data();
      if (page && !this.filled) {
        this.filled = true;
        this.fill(page);
      }
    });
  }

  private fill(page: WrittenPageDetail): void {
    this.title.set({ ...page.title.values });
    this.body.set({ ...page.body.values });
    this.form = {
      slug: page.slug,
      legal: page.legal,
      concept: page.concept,
      status: page.status,
    };
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const body: WrittenPageForm = { ...this.form, title: this.title(), body: this.body() };
    const id = this.pageId();
    const call = id === null ? this.api.createPage(body) : this.api.updatePage(id, body);
    call.subscribe({
      next: (page) => {
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
        if (id === null) {
          void this.router.navigate(['/', this.language.code(), 'admin', 'pages', page.id]);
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

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'pages']);
  }
}
