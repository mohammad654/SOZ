import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap } from 'rxjs';

import { Api } from '../api/api';

/** The four roles of the backend (common/security/Roles.java). */
export type Role = 'READER' | 'WRITER' | 'STAFF' | 'OWNER';

/** What /auth/me answers (auth/MeResponse.java). Never a token, never a password. */
export interface Me {
  readonly signedIn: boolean;
  readonly id: number | null;
  readonly email: string | null;
  readonly role: Role | null;
  readonly locale: string | null;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly emailVerified: boolean;
  readonly hasAuthorProfile: boolean;
}

const ANONYMOUS: Me = {
  signedIn: false,
  id: null,
  email: null,
  role: null,
  locale: null,
  firstName: null,
  lastName: null,
  emailVerified: false,
  hasAuthorProfile: false,
};

/**
 * Who is signed in. The sign-in itself is a session cookie set by the server; the browser keeps
 * nothing of its own, no token and no password (CLAUDE.md §3). What this service knows is for
 * comfort only: the server decides on every call.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(Api);
  private readonly me = signal<Me | null>(null);
  private readonly asked = signal(false);

  readonly user = this.me.asReadonly();
  readonly signedIn = computed(() => this.me()?.signedIn === true);
  readonly role = computed<Role | null>(() => this.me()?.role ?? null);
  readonly isWriter = computed(() => this.role() === 'WRITER');
  readonly isStaff = computed(() => this.role() === 'STAFF' || this.role() === 'OWNER');
  readonly isOwner = computed(() => this.role() === 'OWNER');

  /** The name to greet someone with, or their email address if we have no name. */
  readonly displayName = computed(() => {
    const me = this.me();
    if (!me?.signedIn) {
      return '';
    }
    const name = [me.firstName, me.lastName].filter(Boolean).join(' ').trim();
    return name === '' ? (me.email ?? '') : name;
  });

  /** Asks the server once per visit who this is. */
  ensure(): Observable<Me> {
    const known = this.me();
    if (known !== null && this.asked()) {
      return of(known);
    }
    return this.refresh();
  }

  refresh(): Observable<Me> {
    return this.api.get<Me>('/auth/me').pipe(tap((me) => this.accept(me)));
  }

  signIn(email: string, password: string): Observable<Me> {
    return this.api
      .post<Me>('/auth/login', { email, password })
      .pipe(tap((me) => this.accept(me)));
  }

  signOut(): Observable<void> {
    return this.api.post<void>('/auth/logout').pipe(tap(() => this.accept(ANONYMOUS)));
  }

  /** After a call that changes the account, such as a new email address. */
  accept(me: Me): void {
    this.me.set(me);
    this.asked.set(true);
  }

  forget(): void {
    this.me.set(null);
    this.asked.set(false);
  }
}
