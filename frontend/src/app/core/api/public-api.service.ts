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
  RelatedBooks,
  SiteConfig,
  WrittenPage,
} from './public.models';

/** Everything the public site reads. The active language travels with every request. */
@Injectable({ providedIn: 'root' })
export class PublicApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);
  private config$: Observable<SiteConfig> | null = null;
  private readonly genres$ = new Map<string, Observable<readonly GenreRef[]>>();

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
      binding: filters.binding ?? null,
      minPrice: filters.minPrice ?? null,
      maxPrice: filters.maxPrice ?? null,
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

  /** What stands under a book page: more by its writer, and books like it. */
  relatedBooks(slug: string): Observable<RelatedBooks> {
    return this.api.get<RelatedBooks>(`/public/books/${encodeURIComponent(slug)}/related`, {
      lang: this.language.code(),
    });
  }

  /**
   * The genres sit in the header and in the filters of the books page, so they are asked for on
   * every screen. They change rarely, so the answer is kept per language for as long as the page
   * is open, and the header costs one request instead of one per visit to a page.
   */
  genres(): Observable<readonly GenreRef[]> {
    const code = this.language.code();
    let cached = this.genres$.get(code);
    if (!cached) {
      cached = this.api.get<GenreRef[]>('/public/genres', { lang: code }).pipe(shareReplay(1));
      this.genres$.set(code, cached);
    }
    return cached;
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
