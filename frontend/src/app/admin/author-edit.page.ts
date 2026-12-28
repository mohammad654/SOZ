import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { of, switchMap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { AdminApiService } from '../core/api/admin-api.service';
import { AdminAuthorDetail, AuthorForm } from '../core/api/admin.models';
import { COUNTRIES } from '../core/countries';
import { LanguageService } from '../core/i18n/language.service';
import { LANGUAGES } from '../core/i18n/languages';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { ToastService } from '../ui/toast.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { TextTabsComponent } from './text-tabs';
import { AdminHeaderComponent } from './admin-ui';

/** One writer: the name, the photo, the story in four languages, and the account behind it. */
@Component({
  selector: 'soz-admin-author-edit-page',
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
      [title]="(isNew() ? 'admin.author.add' : 'admin.author.edit') | transloco"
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

      <form class="mt-8 d-flex flex-column gap-8" (ngSubmit)="save()">
        <div class="panel panel-round border border-line p-4 d-grid gap-4 grid-md-2">
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.name' | transloco }}</span>
            <input name="name" [(ngModel)]="form.name" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.book.slug' | transloco }}</span>
            <input name="slug" dir="ltr" [(ngModel)]="form.slug" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.sortName' | transloco }}</span>
            <input
              name="sortName"
              [(ngModel)]="form.sortName"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.country' | transloco }}</span>
            <select name="country" [(ngModel)]="form.country" class="form-select">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (country of countries; track country) {
                <option [value]="country">{{ 'country.' + country | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.website' | transloco }}</span>
            <input
              name="website"
              type="url"
              dir="ltr"
              [(ngModel)]="form.website"
              class="form-control"
            />
          </label>
          @if (mayLinkAccount()) {
            <label class="d-flex flex-column gap-1">
              <span class="form-label mb-0">{{ 'admin.author.account' | transloco }}</span>
              <select name="userId" [(ngModel)]="form.userId" class="form-select">
                <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
                @for (user of writers(); track user.id) {
                  <option [ngValue]="user.id">{{ user.email }}</option>
                }
              </select>
            </label>
          }
          <div class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.languages' | transloco }}</span>
            <div class="d-flex flex-wrap gap-3 pt-1">
              @for (code of codes; track code) {
                <div class="form-check">
                  <input
                    id="author-language-{{ code }}"
                    type="checkbox"
                    class="form-check-input"
                    [checked]="form.languages.includes(code)"
                    (change)="toggleLanguage(code)"
                  />
                  <label class="form-check-label" for="author-language-{{ code }}">
                    {{ 'language.' + code | transloco }}
                  </label>
                </div>
              }
            </div>
          </div>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.author.photo' | transloco }}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              (change)="uploadPhoto($event)"
              class="form-control"
            />
          </label>
        </div>

        <soz-text-tabs
          [label]="'admin.author.bio' | transloco"
          name="bio"
          [multiline]="true"
          [(values)]="bio"
        />

        <label class="d-flex align-items-start gap-3">
          <input name="published" type="checkbox" [(ngModel)]="form.published" class="form-check-input mt-1" />
          <span class="fw-medium">{{ 'admin.author.onSite' | transloco }}</span>
        </label>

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
    }
  `,
})
export class AdminAuthorEditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly codes = LANGUAGES.map((item) => item.code);
  protected readonly countries = COUNTRIES.map((item) => item.code).filter((code) => code !== 'ZZ');
  protected readonly bio = signal<Record<string, string>>({});

  protected form: Omit<AuthorForm, 'bio'> = {
    slug: '',
    name: '',
    userId: null,
    photoFileId: null,
    languages: [],
    country: null,
    website: null,
    published: false,
    sortName: null,
  };

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly authorId = signal<string | null>(null);
  private filled = false;

  protected readonly isNew = computed(() => this.authorId() === null);

  /**
   * The list of accounts comes from an owner endpoint, so only the owner asks for it. For the
   * staff the field stays away instead of leaving a refusal in the console; the account the
   * author already has is kept, because it travels in the form.
   */
  protected readonly mayLinkAccount = inject(SessionService).isOwner;

  private readonly accounts = load(() =>
    this.mayLinkAccount() ? this.api.users(null, 'WRITER') : of([]),
  );
  protected readonly writers = computed(() => this.accounts.data() ?? []);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const raw = params.get('id');
        const id = raw === null || raw === 'new' ? null : raw;
        this.authorId.set(id);
        return id === null ? of(null) : this.api.author(id);
      }),
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.authors'),
        path: '/admin/authors',
        noindex: true,
      },
      this.language.code(),
    );
    effect(() => {
      const author = this.result.data();
      if (author && !this.filled) {
        this.filled = true;
        this.fill(author);
      }
    });
  }

  private fill(author: AdminAuthorDetail): void {
    this.bio.set({ ...author.bio.values });
    this.form = {
      slug: author.slug,
      name: author.name,
      userId: author.userId,
      photoFileId: author.photoFileId,
      languages: [...author.languages],
      country: author.country,
      website: author.website,
      published: author.published,
      sortName: author.sortName,
    };
  }

  /** One language on or off; the order of the list is kept, so the pages stay predictable. */
  protected toggleLanguage(code: string): void {
    this.form.languages = this.form.languages.includes(code)
      ? this.form.languages.filter((chosen) => chosen !== code)
      : this.codes.filter((known) => known === code || this.form.languages.includes(known));
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const body: AuthorForm = { ...this.form, bio: this.bio() };
    const id = this.authorId();
    const call = id === null ? this.api.createAuthor(body) : this.api.updateAuthor(id, body);
    call.subscribe({
      next: (author) => {
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
        if (id === null) {
          void this.router.navigate(['/', this.language.code(), 'admin', 'authors', author.id]);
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

  protected uploadPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.api.uploadImage(file).subscribe({
      next: (uploaded) => {
        this.form.photoFileId = uploaded.id;
        this.toasts.show(this.transloco.translate('admin.file.uploaded'));
      },
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'authors']);
  }
}
