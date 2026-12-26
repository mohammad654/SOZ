import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Paged } from './page';
import {
  AccountOrder,
  AccountOverview,
  FavouriteBook,
  Invitation,
  MailChoices,
  MyReview,
  Offer,
  Profile,
  ProfileUpdate,
} from './account.models';
import { LanguageService } from '../i18n/language.service';

/** Everything the reader portal asks about the signed-in reader's own data (R6.2). */
@Injectable({ providedIn: 'root' })
export class AccountApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);

  overview(): Observable<AccountOverview> {
    return this.api.get<AccountOverview>('/account/overview', { lang: this.language.code() });
  }

  profile(): Observable<Profile> {
    return this.api.get<Profile>('/account/profile');
  }

  saveProfile(update: ProfileUpdate): Observable<Profile> {
    return this.api.put<Profile>('/account/profile', update);
  }

  saveMailChoices(choices: {
    wantsBooks: boolean;
    wantsEvents: boolean;
    wantsOffers: boolean;
    marketingConsent: boolean;
  }): Observable<MailChoices> {
    return this.api.put<MailChoices>('/account/mail-choices', choices);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.api.post<void>('/account/password', { currentPassword, newPassword });
  }

  orders(page = 0): Observable<Paged<AccountOrder>> {
    return this.api.get<Paged<AccountOrder>>('/account/orders', { page, size: 20 });
  }

  favourites(): Observable<readonly FavouriteBook[]> {
    return this.api.get<FavouriteBook[]>('/account/favourites', { lang: this.language.code() });
  }

  addFavourite(bookId: number): Observable<void> {
    return this.api.post<void>(`/account/favourites/${bookId}`);
  }

  removeFavourite(bookId: number): Observable<void> {
    return this.api.delete<void>(`/account/favourites/${bookId}`);
  }

  offers(): Observable<readonly Offer[]> {
    return this.api.get<Offer[]>('/account/offers', { lang: this.language.code() });
  }

  reviews(): Observable<readonly MyReview[]> {
    return this.api.get<MyReview[]>('/account/reviews', { lang: this.language.code() });
  }

  saveReview(review: {
    bookId: number;
    rating: number;
    title: string;
    body: string;
  }): Observable<readonly MyReview[]> {
    return this.api.post<MyReview[]>('/account/reviews', review, { lang: this.language.code() });
  }

  removeReview(id: number): Observable<void> {
    return this.api.delete<void>(`/account/reviews/${id}`);
  }

  invitations(): Observable<readonly Invitation[]> {
    return this.api.get<Invitation[]>('/account/invitations', { lang: this.language.code() });
  }

  /** My data as one file, straight from the server (§13). */
  exportData(): Observable<Blob> {
    return this.api.download('/account/export');
  }

  deleteAccount(password: string): Observable<void> {
    return this.api.post<void>('/account/delete', { password, confirmed: true });
  }
}
