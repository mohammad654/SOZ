/** What the public API answers (§12). These shapes follow the records in the backend. */

export interface AuthorRef {
  readonly slug: string;
  readonly name: string;
  /** The name in Latin letters, when the name itself is written in another script. */
  readonly nameLatin: string | null;
}

export interface GenreRef {
  readonly slug: string;
  readonly name: string;
}

export type Availability = 'IN_STOCK' | 'SOLD_OUT' | 'COMING_SOON';

/** One picture of a book: the front cover, the back cover or the mockup. */
export interface BookImage {
  readonly kind: 'FRONT_COVER' | 'BACK_COVER' | 'MOCKUP';
  readonly url: string;
  /** About 400 px and about 800 px wide; null when the picture was already that small. */
  readonly smallUrl: string | null;
  readonly mediumUrl: string | null;
  readonly alt: string | null;
}

export interface BookSummary {
  readonly id: string;
  readonly slug: string;
  readonly language: string;
  readonly title: string;
  readonly titleLanguage: string;
  readonly authors: readonly AuthorRef[];
  readonly coverUrl: string | null;
  readonly coverAlt: string | null;
  /** The book as a printed object; a card fades to it under the mouse. */
  readonly mockupUrl: string | null;
  readonly price: number;
  readonly salePrice: number | null;
  readonly availability: Availability;
  readonly featured: boolean;
  readonly isNew: boolean;
  /** The title and the writer of this book are written right to left. */
  readonly rtl: boolean;
  readonly publishedOn: string | null;
}

export interface BookReview {
  readonly id: string;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly reader: string;
  readonly date: string;
}

export interface BookDetail extends BookSummary {
  /** The number this book is kept by in the catalogue. */
  readonly sku: string | null;
  readonly titleLatin: string | null;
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
  readonly images: readonly BookImage[];
  readonly publisher: string | null;
  readonly edition: string | null;
  readonly ageGroup: string | null;
  readonly tags: readonly string[];
  /** Width by height, as it is printed on the back cover. */
  readonly size: string | null;
  readonly weightGrams: number;
  readonly shippingInfo: string | null;
  readonly stock: number;
  /** Demo figures of the demo catalogue; null when the book is not demo data. */
  readonly demoRating: number | null;
  readonly demoReviewsCount: number | null;
  readonly previewPages: readonly number[];
  readonly rating: { readonly average: number; readonly count: number };
  readonly reviews: readonly BookReview[];
}

/** The two rows under a book page. */
export interface RelatedBooks {
  readonly byAuthor: readonly BookSummary[];
  readonly similar: readonly BookSummary[];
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

/** A review as the home page shows it: the words, the reader, and the book they are about. */
export interface ReaderVoice {
  readonly id: string;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly reader: string;
  readonly date: string;
  readonly bookSlug: string;
  readonly bookTitle: string;
  readonly bookTitleLanguage: string;
  readonly rtl: boolean;
  readonly coverUrl: string | null;
}

/** What the house holds, counted in the database: never a figure written by hand. */
export interface HouseFigures {
  readonly books: number;
  readonly writers: number;
  readonly languages: number;
  readonly genres: number;
}

export interface HomeContent {
  readonly featured: readonly BookSummary[];
  readonly newest: readonly BookSummary[];
  readonly sale: readonly BookSummary[];
  readonly authors: readonly AuthorSummary[];
  readonly events: readonly PostSummary[];
  readonly news: readonly PostSummary[];
  /** What the house holds, counted in the database. */
  readonly figures: HouseFigures;
  /** What readers wrote, newest first; empty until staff has approved one. */
  readonly voices: readonly ReaderVoice[];
}

export interface BookFilters {
  readonly q?: string;
  readonly language?: string;
  readonly genre?: string;
  readonly author?: string;
  /** PAPERBACK or HARDCOVER. */
  readonly binding?: string;
  readonly minPrice?: number;
  readonly maxPrice?: number;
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
