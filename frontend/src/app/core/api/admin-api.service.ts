import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Paged } from './page';
import {
  AdminAuthorDetail,
  AdminAuthorRow,
  AdminBookDetail,
  AdminBookRow,
  AdminDocumentRow,
  AdminOrderDetail,
  AdminOrderRow,
  AdminProjectDetail,
  AdminProjectRow,
  AdminReviewRow,
  AdminUserRow,
  AuditRow,
  AuthorForm,
  BookForm,
  CampaignDetail,
  CampaignForm,
  CampaignRow,
  Dashboard,
  DiscountForm,
  DiscountRow,
  FileRow,
  GenreRow,
  ManuscriptRow,
  MailQueue,
  MessageRow,
  PostDetail,
  PostForm,
  PostRow,
  ProjectForm,
  ShippingForm,
  ShippingRow,
  StockMovementRow,
  StatusCount,
  StockRow,
  SubscriberRow,
  WithdrawalRow,
  WrittenPageDetail,
  WrittenPageForm,
  WrittenPageRow,
} from './admin.models';
import { LanguageService } from '../i18n/language.service';

/** Everything the admin and owner screens ask of the API (R6.3, §12). */
@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);

  // -------------------------------------------------------------- dashboard

  dashboard(): Observable<Dashboard> {
    return this.api.get<Dashboard>('/admin/dashboard', { lang: this.language.code() });
  }

  // -------------------------------------------------------------- books

  /** How many books stand in each status: the row of counts above the list. */
  bookCounts(): Observable<StatusCount[]> {
    return this.api.get<StatusCount[]>('/admin/books/counts');
  }

  /** The list, narrowed by status, words, the language the book is written in and its genre. */
  books(
    status: string | null,
    search: string | null,
    page: number,
    sort: string | null,
    size: number | null = null,
    filters: { bookLang?: string | null; genre?: number | null } = {},
  ): Observable<Paged<AdminBookRow>> {
    return this.api.get<Paged<AdminBookRow>>('/admin/books', {
      status,
      search,
      page,
      size,
      sort,
      bookLang: filters.bookLang ?? null,
      genre: filters.genre ?? null,
      lang: this.language.code(),
    });
  }

  book(id: string): Observable<AdminBookDetail> {
    return this.api.get<AdminBookDetail>(`/admin/books/${id}`);
  }

  createBook(form: BookForm): Observable<AdminBookDetail> {
    return this.api.post<AdminBookDetail>('/admin/books', form);
  }

  updateBook(id: string, form: BookForm): Observable<AdminBookDetail> {
    return this.api.put<AdminBookDetail>(`/admin/books/${id}`, form);
  }

  makePreview(id: string, pageNumbers: number[]): Observable<AdminBookDetail> {
    return this.api.post<AdminBookDetail>(`/admin/books/${id}/preview`, { pageNumbers });
  }

  /** The one change a row on the books list makes: draft, published or coming soon. */
  changeBookStatus(id: string, status: string): Observable<AdminBookDetail> {
    return this.api.post<AdminBookDetail>(`/admin/books/${id}/status`, { status });
  }

  /** A book leaves the catalogue only while nothing holds it; the API checks that again. */
  deleteBook(id: string): Observable<void> {
    return this.api.delete<void>(`/admin/books/${id}`);
  }

  // -------------------------------------------------------------- stock

  stock(): Observable<StockRow[]> {
    return this.api.get<StockRow[]>('/admin/stock', { lang: this.language.code() });
  }

  movements(bookId?: string): Observable<StockMovementRow[]> {
    return this.api.get<StockMovementRow[]>('/admin/stock/movements', {
      bookId,
      lang: this.language.code(),
    });
  }

  moveStock(move: {
    bookId: string;
    quantity: number;
    reason: string;
    note: string | null;
  }): Observable<StockMovementRow[]> {
    return this.api.post<StockMovementRow[]>('/admin/stock/movements', move, {
      lang: this.language.code(),
    });
  }

  // -------------------------------------------------------------- authors and genres

  authors(): Observable<AdminAuthorRow[]> {
    return this.api.get<AdminAuthorRow[]>('/admin/authors', { lang: this.language.code() });
  }

  author(id: string): Observable<AdminAuthorDetail> {
    return this.api.get<AdminAuthorDetail>(`/admin/authors/${id}`);
  }

  createAuthor(form: AuthorForm): Observable<AdminAuthorDetail> {
    return this.api.post<AdminAuthorDetail>('/admin/authors', form);
  }

  updateAuthor(id: string, form: AuthorForm): Observable<AdminAuthorDetail> {
    return this.api.put<AdminAuthorDetail>(`/admin/authors/${id}`, form);
  }

  deleteAuthor(id: string): Observable<void> {
    return this.api.delete<void>(`/admin/authors/${id}`);
  }

  genres(): Observable<GenreRow[]> {
    return this.api.get<GenreRow[]>('/admin/genres');
  }

  createGenre(form: {
    slug: string;
    name: Record<string, string>;
    sortOrder: number;
  }): Observable<GenreRow[]> {
    return this.api.post<GenreRow[]>('/admin/genres', form);
  }

  updateGenre(
    id: string,
    form: { slug: string; name: Record<string, string>; sortOrder: number },
  ): Observable<GenreRow[]> {
    return this.api.put<GenreRow[]>(`/admin/genres/${id}`, form);
  }

  deleteGenre(id: string): Observable<GenreRow[]> {
    return this.api.delete<GenreRow[]>(`/admin/genres/${id}`);
  }

  // -------------------------------------------------------------- orders

  orders(
    status: string | null,
    search: string | null,
    page: number,
    size: number,
  ): Observable<Paged<AdminOrderRow>> {
    return this.api.get<Paged<AdminOrderRow>>('/admin/orders', { status, search, page, size });
  }

  /** How many orders stand in each status: the row of counts above the list. */
  orderCounts(): Observable<StatusCount[]> {
    return this.api.get<StatusCount[]>('/admin/orders/counts');
  }

  /** The carriers used on earlier orders, for the choice on the order screen. */
  orderCarriers(): Observable<string[]> {
    return this.api.get<string[]>('/admin/orders/carriers');
  }

  order(id: string): Observable<AdminOrderDetail> {
    return this.api.get<AdminOrderDetail>(`/admin/orders/${id}`);
  }

  changeOrderStatus(id: string, status: string, note: string | null): Observable<AdminOrderDetail> {
    return this.api.post<AdminOrderDetail>(`/admin/orders/${id}/status`, { status, note });
  }

  /** Removing an order for good; the API lets only the owner do it, and only when unpaid. */
  deleteOrder(id: string): Observable<void> {
    return this.api.delete<void>(`/admin/orders/${id}`);
  }

  setTracking(id: string, carrier: string, trackingCode: string): Observable<AdminOrderDetail> {
    return this.api.post<AdminOrderDetail>(`/admin/orders/${id}/tracking`, {
      carrier,
      trackingCode,
    });
  }

  refund(id: string, note: string | null): Observable<AdminOrderDetail> {
    return this.api.post<AdminOrderDetail>(`/admin/orders/${id}/refund`, { note });
  }

  // -------------------------------------------------------------- shop settings

  discounts(): Observable<DiscountRow[]> {
    return this.api.get<DiscountRow[]>('/admin/discounts');
  }

  createDiscount(form: DiscountForm): Observable<DiscountRow[]> {
    return this.api.post<DiscountRow[]>('/admin/discounts', form);
  }

  updateDiscount(id: number, form: DiscountForm): Observable<DiscountRow[]> {
    return this.api.put<DiscountRow[]>(`/admin/discounts/${id}`, form);
  }

  /** A code goes only when it was never used; the API refuses one that was. */
  deleteDiscount(id: number): Observable<DiscountRow[]> {
    return this.api.delete<DiscountRow[]>(`/admin/discounts/${id}`);
  }

  shipping(): Observable<ShippingRow[]> {
    return this.api.get<ShippingRow[]>('/admin/shipping');
  }

  createShipping(form: ShippingForm): Observable<ShippingRow[]> {
    return this.api.post<ShippingRow[]>('/admin/shipping', form);
  }

  updateShipping(id: number, form: ShippingForm): Observable<ShippingRow[]> {
    return this.api.put<ShippingRow[]>(`/admin/shipping/${id}`, form);
  }

  withdrawals(openOnly: boolean): Observable<WithdrawalRow[]> {
    return this.api.get<WithdrawalRow[]>('/admin/withdrawals', { openOnly });
  }

  handleWithdrawal(id: number, note: string | null): Observable<WithdrawalRow[]> {
    return this.api.post<WithdrawalRow[]>(`/admin/withdrawals/${id}/handled`, { note });
  }

  // -------------------------------------------------------------- publishing

  projects(phase: string | null): Observable<AdminProjectRow[]> {
    return this.api.get<AdminProjectRow[]>('/admin/projects', { phase });
  }

  project(id: string): Observable<AdminProjectDetail> {
    return this.api.get<AdminProjectDetail>(`/admin/projects/${id}`, {
      lang: this.language.code(),
    });
  }

  createProject(form: ProjectForm): Observable<AdminProjectDetail> {
    return this.api.post<AdminProjectDetail>('/admin/projects', form, {
      lang: this.language.code(),
    });
  }

  updateProject(id: string, form: ProjectForm): Observable<AdminProjectDetail> {
    return this.api.put<AdminProjectDetail>(`/admin/projects/${id}`, form);
  }

  /** A project goes only at the intake, with no paper or cost on it; the API checks again. */
  deleteProject(id: string): Observable<void> {
    return this.api.delete<void>(`/admin/projects/${id}`);
  }

  movePhase(
    id: string,
    form: {
      phase: string;
      note: string | null;
      internalNote: string | null;
      override: boolean;
      overrideReason: string | null;
    },
  ): Observable<AdminProjectDetail> {
    return this.api.post<AdminProjectDetail>(`/admin/projects/${id}/phase`, form, {
      lang: this.language.code(),
    });
  }

  addProjectNote(
    id: string,
    form: { note: string | null; internalNote: string | null },
  ): Observable<AdminProjectDetail> {
    return this.api.post<AdminProjectDetail>(`/admin/projects/${id}/notes`, form, {
      lang: this.language.code(),
    });
  }

  manuscripts(status: string | null): Observable<ManuscriptRow[]> {
    return this.api.get<ManuscriptRow[]>('/admin/manuscripts', { status });
  }

  decideManuscript(
    id: string,
    form: { status: string; note: string | null; createProject: boolean; authorId: string | null },
  ): Observable<ManuscriptRow[]> {
    return this.api.post<ManuscriptRow[]>(`/admin/manuscripts/${id}/decision`, form);
  }

  deleteManuscript(id: string): Observable<ManuscriptRow[]> {
    return this.api.delete<ManuscriptRow[]>(`/admin/manuscripts/${id}`);
  }

  documents(projectId?: string, authorId?: string): Observable<AdminDocumentRow[]> {
    return this.api.get<AdminDocumentRow[]>('/admin/documents', { projectId, authorId });
  }

  addDocument(form: {
    projectId: string | null;
    authorId: string | null;
    fileId: string;
    title: string;
    kind: string;
    visibleToAuthor: boolean;
  }): Observable<AdminDocumentRow[]> {
    return this.api.post<AdminDocumentRow[]>('/admin/documents', form);
  }

  setDocumentVisible(id: string, visible: boolean): Observable<AdminDocumentRow[]> {
    return this.api.post<AdminDocumentRow[]>(`/admin/documents/${id}/visibility`, {}, { visible });
  }

  deleteDocument(id: string): Observable<AdminDocumentRow[]> {
    return this.api.delete<AdminDocumentRow[]>(`/admin/documents/${id}`);
  }

  // -------------------------------------------------------------- content

  posts(type: string | null, status: string | null): Observable<PostRow[]> {
    return this.api.get<PostRow[]>('/admin/posts', { type, status, lang: this.language.code() });
  }

  post(id: number): Observable<PostDetail> {
    return this.api.get<PostDetail>(`/admin/posts/${id}`);
  }

  createPost(form: PostForm): Observable<PostDetail> {
    return this.api.post<PostDetail>('/admin/posts', form);
  }

  updatePost(id: number, form: PostForm): Observable<PostDetail> {
    return this.api.put<PostDetail>(`/admin/posts/${id}`, form);
  }

  /** A news post may be removed for good. */
  deletePost(id: number): Observable<void> {
    return this.api.delete<void>(`/admin/posts/${id}`);
  }

  pages(): Observable<WrittenPageRow[]> {
    return this.api.get<WrittenPageRow[]>('/admin/pages', { lang: this.language.code() });
  }

  page(id: number): Observable<WrittenPageDetail> {
    return this.api.get<WrittenPageDetail>(`/admin/pages/${id}`);
  }

  createPage(form: WrittenPageForm): Observable<WrittenPageDetail> {
    return this.api.post<WrittenPageDetail>('/admin/pages', form);
  }

  updatePage(id: number, form: WrittenPageForm): Observable<WrittenPageDetail> {
    return this.api.put<WrittenPageDetail>(`/admin/pages/${id}`, form);
  }

  messages(openOnly: boolean): Observable<MessageRow[]> {
    return this.api.get<MessageRow[]>('/admin/messages', { openOnly });
  }

  handleMessage(id: number): Observable<MessageRow[]> {
    return this.api.post<MessageRow[]>(`/admin/messages/${id}/handled`);
  }

  /** A handled message may be cleared away; the API refuses an open one. */
  deleteMessage(id: number): Observable<MessageRow[]> {
    return this.api.delete<MessageRow[]>(`/admin/messages/${id}`);
  }

  reviews(status: string | null): Observable<AdminReviewRow[]> {
    return this.api.get<AdminReviewRow[]>('/admin/reviews', {
      status,
      lang: this.language.code(),
    });
  }

  decideReview(id: string, approve: boolean, reason: string | null): Observable<AdminReviewRow[]> {
    return this.api.post<AdminReviewRow[]>(
      `/admin/reviews/${id}/decision`,
      { approve, reason },
      { lang: this.language.code() },
    );
  }

  deleteReview(id: string): Observable<AdminReviewRow[]> {
    return this.api.delete<AdminReviewRow[]>(`/admin/reviews/${id}`, {
      lang: this.language.code(),
    });
  }

  subscribers(activeOnly: boolean): Observable<SubscriberRow[]> {
    return this.api.get<SubscriberRow[]>('/admin/newsletter', { activeOnly });
  }

  unsubscribe(id: number): Observable<SubscriberRow[]> {
    return this.api.post<SubscriberRow[]>(`/admin/newsletter/${id}/unsubscribe`);
  }

  // -------------------------------------------------------------- campaigns and mail

  campaigns(status: string | null): Observable<CampaignRow[]> {
    return this.api.get<CampaignRow[]>('/admin/campaigns', { status });
  }

  campaign(id: number): Observable<CampaignDetail> {
    return this.api.get<CampaignDetail>(`/admin/campaigns/${id}`);
  }

  createCampaign(form: CampaignForm): Observable<CampaignDetail> {
    return this.api.post<CampaignDetail>('/admin/campaigns', form);
  }

  updateCampaign(id: number, form: CampaignForm): Observable<CampaignDetail> {
    return this.api.put<CampaignDetail>(`/admin/campaigns/${id}`, form);
  }

  sendCampaign(id: number): Observable<CampaignDetail> {
    return this.api.post<CampaignDetail>(`/admin/campaigns/${id}/send`);
  }

  /** Only a draft is cleared away; the API refuses one that went out. */
  deleteCampaign(id: number): Observable<void> {
    return this.api.delete<void>(`/admin/campaigns/${id}`);
  }

  mailQueue(): Observable<MailQueue> {
    return this.api.get<MailQueue>('/admin/mail');
  }

  retryMail(id: number): Observable<MailQueue> {
    return this.api.post<MailQueue>(`/admin/mail/${id}/retry`);
  }

  // -------------------------------------------------------------- files

  files(): Observable<FileRow[]> {
    return this.api.get<FileRow[]>('/admin/files');
  }

  downloadFile(id: string): Observable<Blob> {
    return this.api.download(`/admin/files/${id}/content`);
  }

  uploadImage(file: File): Observable<FileRow> {
    return this.api.upload<FileRow>('/admin/files/images', formOf(file));
  }

  uploadPdf(file: File): Observable<FileRow> {
    return this.api.upload<FileRow>('/admin/files/pdf', formOf(file));
  }

  uploadDocument(file: File): Observable<FileRow> {
    return this.api.upload<FileRow>('/admin/files/documents', formOf(file));
  }

  // -------------------------------------------------------------- owner

  users(search: string | null, role: string | null): Observable<AdminUserRow[]> {
    return this.api.get<AdminUserRow[]>('/owner/users', { search, role });
  }

  changeRole(id: string, role: string): Observable<AdminUserRow[]> {
    return this.api.post<AdminUserRow[]>(`/owner/users/${id}/role`, { role });
  }

  setEnabled(id: string, enabled: boolean): Observable<AdminUserRow[]> {
    return this.api.post<AdminUserRow[]>(`/owner/users/${id}/enabled`, { enabled });
  }

  audit(
    action: string | null,
    page: number,
    size: number | null = null,
  ): Observable<Paged<AuditRow>> {
    return this.api.get<Paged<AuditRow>>('/owner/audit', { action, page, size });
  }

  auditActions(): Observable<string[]> {
    return this.api.get<string[]>('/owner/audit/actions');
  }
}

function formOf(file: File): FormData {
  const form = new FormData();
  form.append('file', file);
  return form;
}
