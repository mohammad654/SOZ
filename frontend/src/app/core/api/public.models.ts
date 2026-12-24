/** What the public API answers (§12). These shapes follow the records in the backend. */

export interface AuthorRef {
  readonly slug: string;
  readonly name: string;
}

export interface GenreRef {
  readonly slug: string;
  readonly name: string;
}

export type Availability = 'IN_STOCK' | 'SOLD_OUT' | 'COMING_SOON';

export interface BookSummary {
  readonly id: number;
  readonly slug: string;
  readonly language: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly authors: readonly AuthorRef[];
  readonly coverUrl: string | null;
  readonly price: number;
  readonly salePrice: number | null;
  readonly availability: Availability;
  readonly featured: boolean;
  readonly publishedOn: string | null;
}

export interface BookReview {
  readonly id: number;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly reader: string;
  readonly date: string;
}

export interface BookDetail extends BookSummary {
  readonly subtitle: string;
  readonly summaryShort: string;
  readonly summaryLong: string;
  readonly metaDescription: string;
  readonly genres: readonly GenreRef[];
  readonly pages: number | null;
  readonly format: string | null;
  readonly binding: string | null;
  readonly isbn: string | null;
  readonly vatRate: number;
  readonly fixedPrice: boolean;
  readonly orderable: boolean;
  readonly previewPages: readonly number[];
  readonly rating: { readonly average: number; readonly count: number };
  readonly reviews: readonly BookReview[];
}

export interface AuthorSummary {
  readonly slug: string;
  readonly name: string;
  readonly photoUrl: string | null;
  readonly shortBio: string;
  readonly bookCount: number;
}

export interface PostSummary {
  readonly slug: string;
  readonly type: 'NEWS' | 'PRESENTATION' | 'SIGNING' | 'CULTURE' | 'FAIR' | 'INTERVIEW';
  readonly title: string;
  readonly titleLanguage: string;
  readonly intro: string;
  readonly eventAt: string | null;
  readonly eventEndAt: string | null;
  readonly place: string | null;
  readonly imageUrl: string | null;
  readonly publishedAt: string | null;
  readonly upcoming: boolean;
}

export interface PostDetail extends PostSummary {
  readonly body: string;
  readonly book: BookSummary | null;
  readonly author: AuthorSummary | null;
}

export interface AuthorDetail {
  readonly slug: string;
  readonly name: string;
  readonly photoUrl: string | null;
  readonly bio: string;
  readonly bioLanguage: string;
  readonly languages: readonly string[];
  readonly country: string | null;
  readonly website: string | null;
  readonly books: readonly BookSummary[];
  readonly news: readonly PostSummary[];
  readonly events: readonly PostSummary[];
}

export interface WrittenPage {
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly bodyLanguage: string;
  readonly legal: boolean;
  readonly concept: boolean;
  readonly updatedAt: string;
}

export interface SiteConfig {
  readonly languages: readonly string[];
  readonly defaultLanguage: string;
  readonly paymentMethods: readonly string[];
  readonly freeShippingFrom: number | null;
  readonly quoteValidDays: number;
  readonly analyticsId: string;
  readonly demoData: boolean;
  readonly contact: {
    readonly email: string;
    readonly phone: string;
    readonly whatsapp: string;
    readonly facebook: string;
    readonly instagram: string;
  };
}

export interface HomeContent {
  readonly featured: readonly BookSummary[];
  readonly newest: readonly BookSummary[];
  readonly authors: readonly AuthorSummary[];
  readonly events: readonly PostSummary[];
  readonly news: readonly PostSummary[];
}

export interface BookFilters {
  readonly q?: string;
  readonly language?: string;
  readonly genre?: string;
  readonly author?: string;
  readonly sort?: string;
  readonly page?: number;
  readonly orderable?: boolean;
}

/** What the newsletter pages read back after a one-use link (R8.1). */
export interface NewsletterSubscription {
  readonly email: string;
  readonly language: string;
  readonly confirmed: boolean;
  readonly unsubscribed: boolean;
  readonly wantsBooks: boolean;
  readonly wantsEvents: boolean;
  readonly wantsOffers: boolean;
}

/** What the sign-up form in the footer sends. */
export interface NewsletterSignUp {
  readonly email: string;
  readonly name?: string;
  readonly wantsBooks: boolean;
  readonly wantsEvents: boolean;
  readonly wantsOffers: boolean;
  readonly consent: boolean;
  readonly website: string;
}
