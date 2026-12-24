/** What the reader portal receives (R6.2). */

export interface MailChoices {
  readonly subscribed: boolean;
  readonly wantsBooks: boolean;
  readonly wantsEvents: boolean;
  readonly wantsOffers: boolean;
  readonly marketingConsent: boolean;
  readonly consentAt: string | null;
}

export interface Profile {
  readonly email: string;
  readonly role: string;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly phone: string | null;
  readonly addressLine1: string | null;
  readonly addressLine2: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly country: string | null;
  readonly locale: string;
  readonly emailVerified: boolean;
  readonly memberSince: string | null;
  readonly mail: MailChoices;
}

export interface AccountOrder {
  readonly number: string;
  readonly token: string;
  readonly status: string;
  readonly total: number;
  readonly createdAt: string | null;
  readonly paidAt: string | null;
  readonly shippedAt: string | null;
  readonly deliveredAt: string | null;
  readonly trackingCode: string | null;
  readonly carrier: string | null;
  readonly copies: number;
}

export interface FavouriteBook {
  readonly bookId: number;
  readonly slug: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly authors: string;
  readonly coverUrl: string | null;
  readonly price: number;
  readonly salePrice: number | null;
  readonly availability: 'IN_STOCK' | 'SOLD_OUT' | 'COMING_SOON';
  readonly addedAt: string | null;
}

export interface Offer {
  readonly kind: 'CODE' | 'BOOK';
  readonly code: string | null;
  readonly percentage: number | null;
  readonly endsOn: string | null;
  readonly bookSlug: string | null;
  readonly bookTitle: string | null;
  readonly price: number | null;
  readonly salePrice: number | null;
}

export interface MyReview {
  readonly id: number;
  readonly bookSlug: string;
  readonly bookTitle: string;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly status: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly createdAt: string | null;
}

export interface Invitation {
  readonly slug: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly intro: string;
  readonly place: string | null;
  readonly eventAt: string | null;
  readonly eventEndAt: string | null;
  readonly type: string;
}

export interface AccountOverview {
  readonly name: string;
  readonly openOrders: number;
  readonly paidOrders: number;
  readonly favourites: number;
  readonly reviews: number;
  readonly latestOrder: AccountOrder | null;
  readonly nextEvents: readonly Invitation[];
}

export interface ProfileUpdate {
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly addressLine1: string;
  readonly addressLine2: string;
  readonly postalCode: string;
  readonly city: string;
  readonly country: string;
  readonly locale: string;
}
