import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { of, switchMap } from 'rxjs';
import { AdminApiService } from '../core/api/admin-api.service';
import { PostDetail, PostForm } from '../core/api/admin.models';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { ToastService } from '../ui/toast.service';
import { TextTabsComponent } from './text-tabs';
import { AdminHeaderComponent } from './admin-ui';

/** One news item or event, in four languages, with the date and place an event needs. */
@Component({
  selector: 'soz-admin-post-edit-page',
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
      [title]="(isNew() ? 'admin.post.add' : 'admin.post.edit') | transloco"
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
            <span class="form-label mb-0">{{ 'admin.book.slug' | transloco }}</span>
            <input name="slug" dir="ltr" [(ngModel)]="form.slug" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.type' | transloco }}</span>
            <select name="type" [(ngModel)]="form.type" class="form-select">
              @for (value of types; track value) {
                <option [value]="value">{{ 'news.type.' + value | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.eventAt' | transloco }}</span>
            <input
              name="eventAt"
              type="datetime-local"
              [(ngModel)]="form.eventAt"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.eventEndAt' | transloco }}</span>
            <input
              name="eventEndAt"
              type="datetime-local"
              [(ngModel)]="form.eventEndAt"
              class="form-control"
            />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.place' | transloco }}</span>
            <input name="place" [(ngModel)]="form.place" class="form-control" />
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.status' | transloco }}</span>
            <select name="status" [(ngModel)]="form.status" class="form-select">
              @for (value of statuses; track value) {
                <option [value]="value">{{ 'contentStatus.' + value | transloco }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.book' | transloco }}</span>
            <select name="bookId" [(ngModel)]="form.bookId" class="form-select">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (book of books(); track book.id) {
                <option [ngValue]="book.id">{{ book.title }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.author' | transloco }}</span>
            <select name="authorId" [(ngModel)]="form.authorId" class="form-select">
              <option [ngValue]="null">{{ 'admin.filter.none' | transloco }}</option>
              @for (author of authors.data() ?? []; track author.id) {
                <option [ngValue]="author.id">{{ author.name }}</option>
              }
            </select>
          </label>
          <label class="d-flex flex-column gap-1">
            <span class="form-label mb-0">{{ 'admin.post.image' | transloco }}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              (change)="uploadImage($event)"
              class="form-control"
            />
          </label>
        </div>

        <soz-text-tabs [label]="'admin.post.title' | transloco" name="title" [(values)]="title" />
        <soz-text-tabs
          [label]="'admin.post.intro' | transloco"
          name="intro"
          [multiline]="true"
          [(values)]="intro"
        />
        <soz-text-tabs
          [label]="'admin.post.body' | transloco"
          name="body"
          [multiline]="true"
          [rows]="12"
          [(values)]="body"
        />

        <div class="d-flex flex-wrap align-items-center gap-4">
          <button type="submit" class="btn btn-primary btn-sm" [disabled]="saving()">
            {{ 'action.save' | transloco }}
          </button>
          <button type="button" class="btn btn-quiet btn-sm" (click)="back()">
            {{ 'action.cancel' | transloco }}
          </button>
        </div>
      </form>
    }
  `,
})
export class AdminPostEditPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toasts = inject(ToastService);

  protected readonly types = ['NEWS', 'PRESENTATION', 'SIGNING', 'CULTURE', 'FAIR', 'INTERVIEW'];
  protected readonly statuses = ['DRAFT', 'PUBLISHED'];
  protected readonly title = signal<Record<string, string>>({});
  protected readonly intro = signal<Record<string, string>>({});
  protected readonly body = signal<Record<string, string>>({});

  protected form: Omit<PostForm, 'title' | 'intro' | 'body'> = {
    slug: '',
    type: 'NEWS',
    eventAt: null,
    eventEndAt: null,
    place: null,
    bookId: null,
    authorId: null,
    imageFileId: null,
    status: 'DRAFT',
  };

  protected readonly saving = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly postId = signal<number | null>(null);
  private filled = false;

  protected readonly isNew = computed(() => this.postId() === null);
  protected readonly authors = load(() => this.api.authors());
  private readonly bookList = load(() => this.api.books(null, null, 0, null));
  protected readonly books = computed(() => this.bookList.data()?.items ?? []);

  protected readonly result = load(() =>
    this.route.paramMap.pipe(
      switchMap((params) => {
        const raw = params.get('id');
        const id = raw === null || raw === 'new' ? null : Number(raw);
        this.postId.set(id);
        return id === null ? of(null) : this.api.post(id);
      }),
    ),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.posts'), path: '/admin/posts', noindex: true },
      this.language.code(),
    );
    effect(() => {
      const post = this.result.data();
      if (post && !this.filled) {
        this.filled = true;
        this.fill(post);
      }
    });
  }

  private fill(post: PostDetail): void {
    this.title.set({ ...post.title.values });
    this.intro.set({ ...post.intro.values });
    this.body.set({ ...post.body.values });
    this.form = {
      slug: post.slug,
      type: post.type,
      eventAt: post.eventAt,
      eventEndAt: post.eventEndAt,
      place: post.place,
      bookId: post.bookId,
      authorId: post.authorId,
      imageFileId: post.imageFileId,
      status: post.status,
    };
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    this.problem.set(null);
    const body: PostForm = {
      ...this.form,
      title: this.title(),
      intro: this.intro(),
      body: this.body(),
    };
    const id = this.postId();
    const call = id === null ? this.api.createPost(body) : this.api.updatePost(id, body);
    call.subscribe({
      next: (post) => {
        this.saving.set(false);
        this.toasts.show(this.transloco.translate('admin.saved'));
        if (id === null) {
          void this.router.navigate(['/', this.language.code(), 'admin', 'posts', post.id]);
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

  protected uploadImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.api.uploadImage(file).subscribe({
      next: (uploaded) => {
        this.form.imageFileId = uploaded.id;
        this.toasts.show(this.transloco.translate('admin.file.uploaded'));
      },
      error: (error: unknown) => this.problem.set(ApiError.from(error).messageKey),
    });
  }

  protected back(): void {
    void this.router.navigate(['/', this.language.code(), 'admin', 'posts']);
  }
}
