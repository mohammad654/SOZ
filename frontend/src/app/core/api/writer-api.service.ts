import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Paged } from './page';
import {
  Decision,
  PortalNotification,
  ProjectDetail,
  ProjectSummary,
  RoyaltyOverview,
  SalesOverview,
  WriterDocument,
  WriterOverview,
} from './writer.models';
import { LanguageService } from '../i18n/language.service';

/** Everything the writer portal asks about the signed-in writer's own work (R6.1). */
@Injectable({ providedIn: 'root' })
export class WriterApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);

  overview(): Observable<WriterOverview> {
    return this.api.get<WriterOverview>('/writer/overview', { lang: this.language.code() });
  }

  projects(): Observable<ProjectSummary[]> {
    return this.api.get<ProjectSummary[]>('/writer/projects');
  }

  project(id: number): Observable<ProjectDetail> {
    return this.api.get<ProjectDetail>(`/writer/projects/${id}`);
  }

  decide(id: number, decision: Decision): Observable<ProjectDetail> {
    return this.api.post<ProjectDetail>(`/writer/projects/${id}/decision`, decision);
  }

  sales(): Observable<SalesOverview> {
    return this.api.get<SalesOverview>('/writer/sales', { lang: this.language.code() });
  }

  royalties(): Observable<RoyaltyOverview> {
    return this.api.get<RoyaltyOverview>('/writer/royalties', { lang: this.language.code() });
  }

  documents(projectId?: number): Observable<WriterDocument[]> {
    return this.api.get<WriterDocument[]>('/writer/documents', { projectId });
  }

  documentFile(id: number): Observable<Blob> {
    return this.api.download(`/writer/documents/${id}/file`);
  }

  notifications(page: number, size: number): Observable<Paged<PortalNotification>> {
    return this.api.get<Paged<PortalNotification>>('/writer/notifications', { page, size });
  }

  markRead(id: number): Observable<void> {
    return this.api.post<void>(`/writer/notifications/${id}/read`);
  }

  markAllRead(): Observable<void> {
    return this.api.post<void>('/writer/notifications/read');
  }
}
