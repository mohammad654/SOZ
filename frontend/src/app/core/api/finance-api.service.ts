import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AgreementForm,
  AgreementRow,
  AuthorOwed,
  BookFinanceResult,
  CostForm,
  FinanceCostRow,
  FinanceOverview,
  FinanceSaleRow,
  InvoiceDetail,
  InvoiceForm,
  InvoiceRow,
  ManualSaleForm,
  PayoutForm,
  PayoutRow,
  YearReport,
} from './finance.models';
import { ApiService } from './api.service';
import { LanguageService } from '../i18n/language.service';

/** Everything the finance screens ask of the API, all of it under /owner (R7.8). */
@Injectable({ providedIn: 'root' })
export class FinanceApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);
  private readonly base = '/owner/finance';

  overview(from: string, to: string): Observable<FinanceOverview> {
    return this.api.get<FinanceOverview>(`${this.base}/overview`, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  book(id: number, upTo: string): Observable<BookFinanceResult> {
    return this.api.get<BookFinanceResult>(`${this.base}/books/${id}`, {
      upTo,
      lang: this.language.code(),
    });
  }

  authorsOwed(upTo: string): Observable<AuthorOwed[]> {
    return this.api.get<AuthorOwed[]>(`${this.base}/authors-owed`, { upTo });
  }

  agreements(authorId: number | null, bookId: number | null): Observable<AgreementRow[]> {
    return this.api.get<AgreementRow[]>(`${this.base}/agreements`, {
      authorId,
      bookId,
      lang: this.language.code(),
    });
  }

  addAgreement(form: AgreementForm): Observable<AgreementRow[]> {
    return this.api.post<AgreementRow[]>(`${this.base}/agreements`, form, {
      lang: this.language.code(),
    });
  }

  endAgreement(id: number, endsOn: string): Observable<AgreementRow[]> {
    return this.api.post<AgreementRow[]>(
      `${this.base}/agreements/${id}/end`,
      { endsOn },
      { lang: this.language.code() },
    );
  }

  costs(from: string, to: string, bookId: number | null): Observable<FinanceCostRow[]> {
    return this.api.get<FinanceCostRow[]>(`${this.base}/costs`, {
      from,
      to,
      bookId,
      lang: this.language.code(),
    });
  }

  addCost(form: CostForm, from: string, to: string): Observable<FinanceCostRow[]> {
    return this.api.post<FinanceCostRow[]>(`${this.base}/costs`, form, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  sales(from: string, to: string, bookId: number | null): Observable<FinanceSaleRow[]> {
    return this.api.get<FinanceSaleRow[]>(`${this.base}/sales`, {
      from,
      to,
      bookId,
      lang: this.language.code(),
    });
  }

  addSale(form: ManualSaleForm, from: string, to: string): Observable<FinanceSaleRow[]> {
    return this.api.post<FinanceSaleRow[]>(`${this.base}/sales`, form, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  payouts(from: string, to: string, authorId: number | null): Observable<PayoutRow[]> {
    return this.api.get<PayoutRow[]>(`${this.base}/payouts`, {
      from,
      to,
      authorId,
      lang: this.language.code(),
    });
  }

  addPayout(form: PayoutForm, from: string, to: string): Observable<PayoutRow[]> {
    return this.api.post<PayoutRow[]>(`${this.base}/payouts`, form, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  invoices(status: string | null): Observable<InvoiceRow[]> {
    return this.api.get<InvoiceRow[]>(`${this.base}/invoices`, { status });
  }

  invoice(id: number): Observable<InvoiceDetail> {
    return this.api.get<InvoiceDetail>(`${this.base}/invoices/${id}`);
  }

  createInvoice(form: InvoiceForm): Observable<InvoiceDetail> {
    return this.api.post<InvoiceDetail>(`${this.base}/invoices`, form);
  }

  sendInvoice(id: number): Observable<InvoiceDetail> {
    return this.api.post<InvoiceDetail>(`${this.base}/invoices/${id}/sent`);
  }

  payInvoice(id: number, amount: number, paidOn: string): Observable<InvoiceDetail> {
    return this.api.post<InvoiceDetail>(`${this.base}/invoices/${id}/payments`, { amount, paidOn });
  }

  creditInvoice(id: number): Observable<InvoiceDetail> {
    return this.api.post<InvoiceDetail>(`${this.base}/invoices/${id}/credit`);
  }

  year(year: number): Observable<YearReport> {
    return this.api.get<YearReport>(`${this.base}/years/${year}`);
  }

  exportSales(from: string, to: string): Observable<Blob> {
    return this.api.download(`${this.base}/exports/sales`, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  exportCosts(from: string, to: string): Observable<Blob> {
    return this.api.download(`${this.base}/exports/costs`, {
      from,
      to,
      lang: this.language.code(),
    });
  }

  exportRoyalties(upTo: string): Observable<Blob> {
    return this.api.download(`${this.base}/exports/royalties`, { upTo });
  }

  exportInvoices(status: string | null): Observable<Blob> {
    return this.api.download(`${this.base}/exports/invoices`, { status });
  }

  exportYear(year: number): Observable<Blob> {
    return this.api.download(`${this.base}/exports/years/${year}`);
  }
}
