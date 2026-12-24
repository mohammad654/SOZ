/** What the finance screens send and receive. The owner is the only one who sees any of it (R7.8). */

export interface ChartPoint {
  readonly label: string;
  readonly amount: number;
}

export interface FinanceBookLine {
  readonly bookId: number;
  readonly title: string;
  readonly copies: number;
  readonly netSales: number;
  readonly costs: number;
  readonly royaltyEarned: number;
  readonly result: number;
}

export interface FinanceOverview {
  readonly from: string;
  readonly to: string;
  readonly copiesSold: number;
  readonly grossSales: number;
  readonly vat: number;
  readonly netSales: number;
  readonly costs: number;
  readonly royaltyEarned: number;
  readonly result: number;
  readonly invoicesOpen: number;
  readonly owedToAuthors: number;
  readonly netSalesPerMonth: readonly ChartPoint[];
  readonly resultPerMonth: readonly ChartPoint[];
  readonly books: readonly FinanceBookLine[];
}

export interface AgreementRow {
  readonly id: number;
  readonly authorId: number;
  readonly authorName: string;
  readonly bookId: number;
  readonly bookTitle: string;
  readonly model: string;
  readonly share: number | null;
  readonly amountPerCopy: number | null;
  readonly advance: number;
  readonly startsOn: string;
  readonly endsOn: string | null;
  readonly note: string | null;
}

export interface AgreementForm {
  authorId: number;
  bookId: number;
  model: string;
  share: number | null;
  amountPerCopy: number | null;
  advance: number;
  startsOn: string;
  endsOn: string | null;
  note: string | null;
}

export interface AuthorRoyaltyLine {
  readonly authorId: number;
  readonly authorName: string;
  readonly model: string | null;
  readonly share: number | null;
  readonly amountPerCopy: number | null;
  readonly advance: number;
  readonly earned: number;
  readonly paidOut: number;
  readonly owed: number;
}

export interface FinanceCostRow {
  readonly id: number;
  readonly bookId: number | null;
  readonly bookTitle: string | null;
  readonly projectId: number | null;
  readonly projectTitle: string | null;
  readonly description: string;
  readonly category: string;
  readonly amount: number;
  readonly vatAmount: number;
  readonly supplier: string | null;
  readonly incurredOn: string;
}

export interface CostForm {
  bookId: number | null;
  projectId: number | null;
  description: string;
  category: string;
  amount: number;
  vatAmount: number;
  supplier: string | null;
  incurredOn: string;
}

export interface BookFinanceResult {
  readonly bookId: number;
  readonly title: string;
  readonly slug: string | null;
  readonly stock: number;
  readonly upTo: string;
  readonly copiesSold: number;
  readonly grossSales: number;
  readonly vat: number;
  readonly netSales: number;
  readonly costs: number;
  readonly royaltyEarned: number;
  readonly advances: number;
  readonly paidOut: number;
  readonly owedToAuthors: number;
  readonly result: number;
  readonly agreements: readonly AgreementRow[];
  readonly authors: readonly AuthorRoyaltyLine[];
  readonly netSalesPerMonth: readonly ChartPoint[];
  readonly costRows: readonly FinanceCostRow[];
}

export interface FinanceSaleRow {
  readonly id: number;
  readonly bookId: number;
  readonly bookTitle: string;
  readonly channel: string;
  readonly orderId: number | null;
  readonly orderNumber: string | null;
  readonly soldOn: string;
  readonly quantity: number;
  readonly grossAmount: number;
  readonly vatAmount: number;
  readonly netAmount: number;
  readonly correction: boolean;
  readonly note: string | null;
}

export interface ManualSaleForm {
  bookId: number;
  channel: string;
  soldOn: string;
  quantity: number;
  grossAmount: number;
  vatRate: number;
  correction: boolean;
  note: string | null;
}

export interface PayoutRow {
  readonly id: number;
  readonly authorId: number;
  readonly authorName: string;
  readonly bookId: number | null;
  readonly bookTitle: string | null;
  readonly amount: number;
  readonly paidOn: string;
  readonly method: string | null;
  readonly reference: string | null;
  readonly note: string | null;
}

export interface PayoutForm {
  authorId: number;
  bookId: number | null;
  amount: number;
  paidOn: string;
  method: string | null;
  reference: string | null;
  note: string | null;
}

export interface AuthorOwed {
  readonly authorId: number;
  readonly authorName: string;
  readonly earned: number;
  readonly advances: number;
  readonly paidOut: number;
  readonly owed: number;
}

export interface InvoiceLineRow {
  readonly id: number;
  readonly description: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly vatRate: number;
  readonly lineTotal: number;
  readonly lineVat: number;
}

export interface InvoiceLineForm {
  description: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
}

export interface InvoiceRow {
  readonly id: number;
  readonly number: string;
  readonly type: string;
  readonly status: string;
  readonly customerName: string;
  readonly issuedOn: string;
  readonly dueOn: string | null;
  readonly subtotal: number;
  readonly vatAmount: number;
  readonly total: number;
  readonly paidAmount: number;
  readonly open: number;
}

export interface InvoiceDetail {
  readonly invoice: InvoiceRow;
  readonly authorId: number | null;
  readonly authorName: string | null;
  readonly orderId: number | null;
  readonly orderNumber: string | null;
  readonly customerAddress: string | null;
  readonly customerEmail: string | null;
  readonly note: string | null;
  readonly creditOfInvoiceId: number | null;
  readonly creditOfNumber: string | null;
  readonly lines: readonly InvoiceLineRow[];
}

export interface InvoiceForm {
  type: string;
  authorId: number | null;
  orderId: number | null;
  customerName: string;
  customerAddress: string | null;
  customerEmail: string | null;
  issuedOn: string;
  dueOn: string | null;
  note: string | null;
  lines: InvoiceLineForm[];
}

export interface MonthRow {
  readonly year: number;
  readonly month: number;
  readonly copiesSold: number;
  readonly netSales: number;
  readonly costs: number;
  readonly royaltyEarned: number;
  readonly result: number;
}

export interface YearReport {
  readonly year: number;
  readonly months: readonly MonthRow[];
  readonly total: MonthRow;
}
