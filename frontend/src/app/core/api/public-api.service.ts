import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { LanguageService } from '../i18n/language.service';
import { ApiService } from './api.service';
import { Paged } from './page';
import {
  AuthorDetail,
  AuthorSummary,
  BookDetail,
  BookFilters,
  BookSummary,
  GenreRef,
  HomeContent,
  NewsletterSignUp,
  NewsletterSubscription,
  PostDetail,
  PostSummary,
  SiteConfig,
  WrittenPage,
} from './public.models';

/** Everything the public site reads. The active language travels with every request. */
@Injectable({ providedIn: 'root' })
export class PublicApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);
  private config$: Observable<SiteConfig> | null = null;

  /** The settings change rarely, so they are read once per page load. */
  config(): Observable<SiteConfig> {
    this.config$ ??= this.api.get<SiteConfig>('/public/config').pipe(shareReplay(1));
    return this.config$;
  }

  home(): Observable<HomeContent> {
    return this.api.get<HomeContent>('/public/home', { lang: this.language.code() });
  }

  books(filters: BookFilters): Observable<Paged<BookSummary>> {
    return this.api.get<Paged<BookSummary>>('/public/books', {
      lang: this.language.code(),
      q: filters.q ?? null,
      language: filters.language ?? null,
      genre: filters.genre ?? null,
      author: filters.author ?? null,
      sort: filters.sort ?? null,
      page: filters.page ?? 0,
      orderable: filters.orderable ?? false,
      size: 24,
    });
  }

  book(slug: string): Observable<BookDetail> {
    return this.api.get<BookDetail>(`/public/books/${encodeURIComponent(slug)}`, {
      lang: this.language.code(),
    });
  }

  genres(): Observable<readonly GenreRef[]> {
    return this.api.get<GenreRef[]>('/public/genres', { lang: this.language.code() });
  }

  authors(page = 0, q?: string): Observable<Paged<AuthorSummary>> {
    return this.api.get<Paged<AuthorSummary>>('/public/authors', {
      lang: this.language.code(),
      page,
      size: 24,
      q: q ?? null,
    });
  }

  author(slug: string): Observable<AuthorDetail> {
    return this.api.get<AuthorDetail>(`/public/authors/${encodeURIComponent(slug)}`, {
      lang: this.language.code(),
    });
  }

  posts(page = 0, type?: string, eventsOnly = false): Observable<Paged<PostSummary>> {
    return this.api.get<Paged<PostSummary>>('/public/posts', {
      lang: this.language.code(),
      page,
      size: 12,
      type: type ?? null,
      eventsOnly,
    });
  }

  post(slug: string): Observable<PostDetail> {
    return this.api.get<PostDetail>(`/public/posts/${encodeURIComponent(slug)}`, {
      lang: this.language.code(),
    });
  }

  page(slug: string): Observable<WrittenPage> {
    return this.api.get<WrittenPage>(`/public/pages/${encodeURIComponent(slug)}`, {
      lang: this.language.code(),
    });
  }

  sendContact(body: Record<string, unknown>): Observable<void> {
    return this.api.post<void>('/public/contact', { ...body, language: this.language.code() });
  }

  sendManuscript(form: FormData): Observable<void> {
    return this.api.upload<void>('/public/manuscripts', form);
  }

  subscribeNewsletter(body: NewsletterSignUp): Observable<void> {
    return this.api.post<void>('/public/newsletter', {
      ...body,
      language: this.language.code(),
    });
  }

  confirmNewsletter(token: string): Observable<NewsletterSubscription> {
    return this.api.post<NewsletterSubscription>('/public/newsletter/confirm', { token });
  }

  unsubscribeNewsletter(token: string): Observable<NewsletterSubscription> {
    return this.api.post<NewsletterSubscription>('/public/newsletter/unsubscribe', { token });
  }
}
