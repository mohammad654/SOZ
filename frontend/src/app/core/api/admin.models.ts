/** What the admin screens send and receive (R6.3). */

export interface TextInLanguages {
  readonly values: Record<string, string>;
  readonly missing: readonly string[];
}

export interface DashboardCount {
  readonly key: string;
  readonly count: number;
  readonly link: string;
}

export interface PhaseCount {
  readonly phase: string;
  readonly count: number;
}

export interface StockRow {
  readonly bookId: number;
  readonly slug: string;
  readonly title: string;
  readonly stock: number;
  readonly status: string;
}

export interface StatusCount {
  readonly status: string;
  readonly count: number;
}

export interface DayCount {
  readonly day: string;
  readonly count: number;
}

export interface TopBookRow {
  readonly bookId: number;
  readonly slug: string;
  readonly title: string;
  readonly copies: number;
}

/** The whole first screen in one answer. It carries no amount of money: that is the owner's. */
export interface Dashboard {
  readonly work: readonly DashboardCount[];
  readonly house: readonly DashboardCount[];
  readonly projectsPerPhase: readonly PhaseCount[];
  readonly ordersByStatus: readonly StatusCount[];
  readonly ordersPerDay: readonly DayCount[];
  readonly topBooks: readonly TopBookRow[];
  readonly lowStock: readonly StockRow[];
  readonly latestOrders: readonly AdminOrderRow[];
  readonly latestReviews: readonly AdminReviewRow[];
}

export interface AdminBookRow {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly language: string;
  readonly status: string;
  readonly price: number;
  readonly salePrice: number | null;
  readonly stock: number;
  readonly featured: boolean;
  readonly publishedOn: string | null;
  readonly authors: string;
  readonly updatedAt: string;
}

export interface AdminBookDetail {
  readonly id: number;
  readonly slug: string;
  readonly language: string;
  readonly title: TextInLanguages;
  readonly subtitle: TextInLanguages;
  readonly summaryShort: TextInLanguages;
  readonly summaryLong: TextInLanguages;
  readonly metaDescription: TextInLanguages;
  readonly pages: number | null;
  readonly format: string | null;
  readonly binding: string | null;
  readonly isbn: string | null;
  readonly publishedOn: string | null;
  readonly price: number;
  readonly salePrice: number | null;
  readonly vatRate: number;
  readonly fixedPrice: boolean;
  readonly stock: number;
  readonly weightGrams: number;
  readonly status: string;
  readonly featured: boolean;
  readonly coverFileId: number | null;
  readonly previewPdfFileId: number | null;
  readonly previewPages: readonly number[];
  readonly authorIds: readonly number[];
  readonly genreIds: readonly number[];
}

export interface BookForm {
  slug: string;
  language: string;
  title: Record<string, string>;
  subtitle: Record<string, string>;
  summaryShort: Record<string, string>;
  summaryLong: Record<string, string>;
  metaDescription: Record<string, string>;
  pages: number | null;
  format: string | null;
  binding: string | null;
  isbn: string | null;
  publishedOn: string | null;
  price: number;
  salePrice: number | null;
  vatRate: number;
  fixedPrice: boolean;
  weightGrams: number;
  status: string;
  featured: boolean;
  coverFileId: number | null;
  previewPdfFileId: number | null;
  authorIds: number[];
  genreIds: number[];
}

export interface AdminAuthorRow {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly email: string | null;
  readonly published: boolean;
  readonly books: number;
  /** The languages the author writes in. */
  readonly languages: readonly string[];
  readonly updatedAt: string;
}

export interface AdminAuthorDetail {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly userId: string | null;
  readonly email: string | null;
  readonly photoFileId: number | null;
  readonly bio: TextInLanguages;
  readonly languages: readonly string[];
  readonly country: string | null;
  readonly website: string | null;
  readonly published: boolean;
  readonly sortName: string | null;
}

export interface AuthorForm {
  slug: string;
  name: string;
  userId: string | null;
  photoFileId: number | null;
  bio: Record<string, string>;
  languages: string[];
  country: string | null;
  website: string | null;
  published: boolean;
  sortName: string | null;
}

export interface GenreRow {
  readonly id: number;
  readonly slug: string;
  readonly name: TextInLanguages;
  readonly sortOrder: number;
  readonly books: number;
}

export interface StockMovementRow {
  readonly id: number;
  readonly bookId: number;
  readonly title: string;
  readonly quantity: number;
  readonly reason: string;
  readonly orderId: string | null;
  readonly note: string | null;
  readonly by: string | null;
  readonly createdAt: string;
}

export interface AdminOrderRow {
  readonly id: string;
  readonly number: string;
  readonly token: string;
  readonly status: string;
  readonly email: string;
  readonly name: string;
  readonly country: string;
  readonly total: number;
  readonly items: number;
  readonly carrier: string | null;
  readonly trackingCode: string | null;
  readonly createdAt: string;
}

export interface AdminOrderLine {
  readonly id: string;
  readonly bookId: number | null;
  readonly title: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly lineTotal: number;
}

export interface AdminPayment {
  readonly id: number;
  readonly provider: string;
  readonly providerPaymentId: string;
  readonly method: string | null;
  readonly status: string;
  readonly amount: number;
  readonly createdAt: string;
}

export interface AdminOrderDetail {
  readonly order: AdminOrderRow;
  readonly addressLine1: string | null;
  readonly addressLine2: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly phone: string | null;
  readonly note: string | null;
  readonly language: string;
  readonly itemsTotal: number;
  readonly shippingAmount: number;
  readonly discountAmount: number;
  readonly vatAmount: number;
  readonly discountCode: string | null;
  readonly quoteExpiresAt: string | null;
  readonly paymentDueAt: string | null;
  readonly paidAt: string | null;
  readonly shippedAt: string | null;
  readonly deliveredAt: string | null;
  readonly refundedAt: string | null;
  readonly lines: readonly AdminOrderLine[];
  readonly payments: readonly AdminPayment[];
  readonly nextStatuses: readonly string[];
}

export interface DiscountRow {
  readonly id: number;
  readonly code: string;
  readonly percentage: number;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
  readonly maxUses: number | null;
  readonly usedCount: number;
  readonly active: boolean;
}

export interface DiscountForm {
  code: string;
  percentage: number;
  startsOn: string | null;
  endsOn: string | null;
  maxUses: number | null;
  active: boolean;
}

export interface ShippingRow {
  readonly id: number;
  readonly zone: string;
  readonly countries: readonly string[];
  readonly maxWeightGrams: number;
  readonly amount: number;
  readonly deliveryDays: string | null;
  readonly toConfirm: boolean;
  readonly sortOrder: number;
}

export interface ShippingForm {
  zone: string;
  countries: string[];
  maxWeightGrams: number;
  amount: number;
  deliveryDays: string | null;
  toConfirm: boolean;
  sortOrder: number;
}

export interface WithdrawalRow {
  readonly id: number;
  readonly orderId: string;
  readonly orderNumber: string;
  readonly email: string;
  readonly reason: string | null;
  readonly confirmedAt: string;
  readonly handledAt: string | null;
  readonly note: string | null;
}

export interface AdminProjectRow {
  readonly id: number;
  readonly title: string;
  readonly authorName: string;
  readonly authorId: number;
  readonly language: string;
  readonly phase: string;
  readonly progress: number;
  readonly phaseChangedAt: string;
  readonly waitingForApproval: boolean;
  readonly approved: boolean;
  readonly expectedPublication: string | null;
}

export interface ProjectForm {
  authorId: number;
  bookId: number | null;
  title: string;
  language: string;
  expectedPublication: string | null;
  internalNote: string | null;
}

export interface AdminProjectEvent {
  readonly id: number;
  readonly kind: string;
  readonly fromPhase: string | null;
  readonly toPhase: string | null;
  readonly note: string | null;
  readonly internalNote: string | null;
  readonly by: string | null;
  readonly createdAt: string;
}

export interface AdminDocumentRow {
  readonly id: number;
  readonly title: string;
  readonly kind: string;
  readonly projectId: number | null;
  readonly projectTitle: string | null;
  readonly authorId: number | null;
  readonly authorName: string | null;
  readonly fileId: number;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly visibleToAuthor: boolean;
  readonly createdAt: string;
}

export interface AdminProjectDetail {
  readonly project: AdminProjectRow;
  readonly bookId: number | null;
  readonly bookTitle: string | null;
  readonly manuscriptId: number | null;
  readonly internalNote: string | null;
  readonly approvalAskedAt: string | null;
  readonly approvedAt: string | null;
  readonly changesAskedAt: string | null;
  readonly history: readonly AdminProjectEvent[];
  readonly documents: readonly AdminDocumentRow[];
}

export interface ManuscriptRow {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly title: string;
  readonly genre: string | null;
  readonly summary: string | null;
  readonly language: string;
  readonly status: string;
  readonly fileId: number | null;
  readonly note: string | null;
  readonly createdAt: string;
  readonly handledAt: string | null;
  readonly projectId: number | null;
}

export interface PostRow {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly type: string;
  readonly status: string;
  readonly eventAt: string | null;
  readonly publishedAt: string | null;
  readonly missingLanguages: readonly string[];
}

export interface PostDetail {
  readonly id: number;
  readonly slug: string;
  readonly type: string;
  readonly title: TextInLanguages;
  readonly intro: TextInLanguages;
  readonly body: TextInLanguages;
  readonly eventAt: string | null;
  readonly eventEndAt: string | null;
  readonly place: string | null;
  readonly bookId: number | null;
  readonly authorId: number | null;
  readonly imageFileId: number | null;
  readonly status: string;
  readonly publishedAt: string | null;
}

export interface PostForm {
  slug: string;
  type: string;
  title: Record<string, string>;
  intro: Record<string, string>;
  body: Record<string, string>;
  eventAt: string | null;
  eventEndAt: string | null;
  place: string | null;
  bookId: number | null;
  authorId: number | null;
  imageFileId: number | null;
  status: string;
}

export interface WrittenPageRow {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly status: string;
  readonly legal: boolean;
  readonly concept: boolean;
  readonly missingLanguages: readonly string[];
  readonly updatedAt: string;
}

export interface WrittenPageDetail {
  readonly id: number;
  readonly slug: string;
  readonly title: TextInLanguages;
  readonly body: TextInLanguages;
  readonly legal: boolean;
  readonly concept: boolean;
  readonly status: string;
  readonly updatedAt: string;
}

export interface WrittenPageForm {
  slug: string;
  title: Record<string, string>;
  body: Record<string, string>;
  legal: boolean;
  concept: boolean;
  status: string;
}

export interface MessageRow {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly subject: string | null;
  readonly message: string;
  readonly kind: string;
  readonly locale: string;
  readonly createdAt: string;
  readonly handledAt: string | null;
  readonly handledBy: string | null;
}

export interface AdminReviewRow {
  readonly id: number;
  readonly bookId: number;
  readonly bookTitle: string;
  readonly bookSlug: string;
  readonly reader: string;
  readonly rating: number;
  readonly title: string | null;
  readonly body: string | null;
  readonly status: string;
  readonly createdAt: string;
}

export interface SubscriberRow {
  readonly id: number;
  readonly email: string;
  readonly name: string | null;
  readonly locale: string;
  readonly wantsBooks: boolean;
  readonly wantsEvents: boolean;
  readonly wantsOffers: boolean;
  readonly confirmed: boolean;
  readonly unsubscribed: boolean;
  readonly createdAt: string;
}

export interface FileRow {
  readonly id: number;
  readonly originalName: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly visibility: string;
  readonly createdAt: string;
}

export interface AdminUserRow {
  readonly id: string;
  readonly email: string;
  readonly role: string;
  readonly enabled: boolean;
  readonly emailVerified: boolean;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly locale: string;
  readonly authorId: string | null;
  readonly lastSignInAt: string | null;
  readonly createdAt: string;
}

export interface AuditRow {
  readonly id: number;
  readonly at: string;
  readonly actorUserId: number | null;
  readonly actorEmail: string | null;
  readonly action: string;
  readonly entityType: string | null;
  readonly entityId: number | null;
  readonly detail: Record<string, unknown>;
}

export interface CampaignRow {
  readonly id: number;
  readonly subject: TextInLanguages;
  readonly interest: string;
  readonly status: string;
  readonly sentAt: string | null;
  readonly sentCount: number;
  readonly createdAt: string;
}

export interface CampaignDetail extends CampaignRow {
  readonly body: TextInLanguages;
  readonly audience: number;
}

export interface CampaignForm {
  subject: Record<string, string>;
  body: Record<string, string>;
  interest: string;
}

export interface MailRow {
  readonly id: number;
  readonly toAddress: string;
  readonly subject: string;
  readonly template: string;
  readonly language: string;
  readonly attempts: number;
  readonly lastError: string | null;
  readonly createdAt: string;
}

export interface MailQueue {
  readonly waiting: number;
  readonly stuck: number;
  readonly sent: number;
  readonly failed: readonly MailRow[];
}
