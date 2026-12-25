import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PortalNotification } from '../core/api/writer.models';
import { WriterApiService } from '../core/api/writer-api.service';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/**
 * Every notice about a project, kept as a key with parameters, so it reads in the language the
 * portal is open in and not in the language it was written in.
 */
@Component({
  selector: 'soz-writer-notifications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink,
    TranslocoPipe,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-4">
      <h1>{{ 'writer.nav.notifications' | transloco }}</h1>
      <button type="button" class="link min-h-44" (click)="markAllRead()">
        {{ 'writer.notifications.markAll' | transloco }}
      </button>
    </div>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as page) {
      @if (page.items.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'writer.notifications.empty.title' | transloco"
          [description]="'writer.notifications.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 d-flex flex-column gap-px border border-line bg-line">
          @for (item of page.items; track item.id) {
            <li class="bg-paper p-4">
              <p class="fs-sm opacity-70">{{ dateTime(item.createdAt) }}</p>
              <p [class.fw-semibold]="!item.read">{{ text(item) }}</p>
              <div class="mt-2 d-flex flex-wrap align-items-center gap-4">
                @if (item.projectId) {
                  <a
                    [routerLink]="['/', language.code(), 'writer', 'projects', item.projectId]"
                    class="link fs-sm"
                  >{{ 'writer.notifications.openProject' | transloco }}</a>
                }
                @if (!item.read) {
                  <button type="button" class="link fs-sm" (click)="markRead(item.id)">
                    {{ 'writer.notifications.markRead' | transloco }}
                  </button>
                }
              </div>
            </li>
          }
        </ul>

        @if (page.totalPages > 1) {
          <soz-pager
            class="mt-10 d-block"
            [page]="page.page"
            [totalPages]="page.totalPages"
            [label]="'state.pager' | transloco"
            [previousLabel]="'action.previous' | transloco"
            [nextLabel]="'action.next' | transloco"
            [positionLabel]="
              'state.pagePosition' | transloco: { page: page.page + 1 | num, total: page.totalPages | num }
            "
            (goTo)="goTo($event)"
          />
        }
      }
    }
  `,
})
export class WriterNotificationsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(WriterApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly page = signal(0);

  protected readonly result = load(() => this.api.notifications(this.page(), 20));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('writer.nav.notifications'),
        path: '/writer/notifications',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected text(item: PortalNotification): string {
    return this.transloco.translate(item.messageKey, item.params);
  }

  protected dateTime(value: string): string {
    return formatDateTime(value, this.language.locale());
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected markRead(id: number): void {
    this.api.markRead(id).subscribe({ next: () => this.result.reload() });
  }

  protected markAllRead(): void {
    this.api.markAllRead().subscribe({ next: () => this.result.reload() });
  }
}
