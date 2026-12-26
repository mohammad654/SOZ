/** What the writer portal receives (R6.1). None of it holds a cost, a profit or a percentage (D-07). */

export interface ProjectSummary {
  readonly id: number;
  readonly title: string;
  readonly language: string;
  readonly phase: string;
  readonly step: number;
  readonly steps: number;
  readonly progress: number;
  readonly phaseChangedAt: string;
  readonly expectedPublication: string | null;
  readonly waitingForApproval: boolean;
  readonly approvedAt: string | null;
  readonly changesAskedAt: string | null;
  readonly bookSlug: string | null;
}

export interface ProjectEventView {
  readonly id: number;
  readonly kind: string;
  readonly fromPhase: string | null;
  readonly toPhase: string | null;
  readonly note: string | null;
  readonly byMe: boolean;
  readonly createdAt: string;
}

export interface WriterDocument {
  readonly id: number;
  readonly title: string;
  readonly kind: string;
  readonly projectId: number | null;
  readonly projectTitle: string | null;
  readonly fileName: string;
  readonly sizeBytes: number;
  readonly createdAt: string;
}

export interface ProjectDetail {
  readonly project: ProjectSummary;
  readonly history: readonly ProjectEventView[];
  readonly documents: readonly WriterDocument[];
}

export interface WriterOverview {
  readonly authorName: string | null;
  readonly linkedToAuthor: boolean;
  readonly projects: number;
  readonly waitingForMyApproval: number;
  readonly unreadNotifications: number;
  readonly copiesSold: number;
  readonly royaltyOpen: number;
  readonly latestProject: ProjectSummary | null;
}

export interface MonthRow {
  readonly month: string;
  readonly copies: number;
  readonly netSales: number;
  readonly royalty: number;
}

export interface BookSales {
  readonly bookId: number;
  readonly slug: string;
  readonly title: string;
  readonly status: string;
  readonly copies: number;
  readonly netSales: number;
  readonly stock: number;
  readonly months: readonly MonthRow[];
}

export interface SalesOverview {
  readonly copies: number;
  readonly netSales: number;
  readonly stock: number;
  readonly books: readonly BookSales[];
}

export interface RoyaltyLine {
  readonly bookId: number;
  readonly title: string;
  readonly copies: number;
  readonly netSales: number;
  readonly earned: number;
  readonly advance: number;
  readonly paid: number;
  readonly open: number;
  readonly hasAgreement: boolean;
}

export interface RoyaltyOverview {
  readonly earned: number;
  readonly advance: number;
  readonly paid: number;
  readonly open: number;
  readonly books: readonly RoyaltyLine[];
}

export interface PortalNotification {
  readonly id: number;
  readonly type: string;
  readonly messageKey: string;
  readonly params: Record<string, string>;
  readonly projectId: number | null;
  readonly link: string | null;
  readonly read: boolean;
  readonly createdAt: string;
}

export interface Decision {
  readonly approve: boolean;
  readonly comment: string;
}
