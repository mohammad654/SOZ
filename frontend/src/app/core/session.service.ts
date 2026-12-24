import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api/api.service';

export interface Me {
  readonly signedIn: boolean;
  readonly id: number | null;
  readonly email: string | null;
  readonly role: 'READER' | 'WRITER' | 'STAFF' | 'OWNER' | null;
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
 * Who is signed in, as the server sees it. The browser only remembers the answer; the session
 * itself is a cookie the browser cannot read, and the server decides on every request.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(ApiService);
  private readonly state = signal<Me>(ANONYMOUS);
  private readonly loaded = signal(false);

  readonly me = this.state.asReadonly();
  readonly signedIn = computed(() => this.state().signedIn);
  readonly role = computed(() => this.state().role);
  readonly isWriter = computed(() => this.state().role === 'WRITER');
  readonly isStaff = computed(() => this.state().role === 'STAFF' || this.state().role === 'OWNER');
  readonly isOwner = computed(() => this.state().role === 'OWNER');
  readonly isLoaded = this.loaded.asReadonly();

  async refresh(): Promise<Me> {
    try {
      const me = await firstValueFrom(this.api.get<Me>('/auth/me'));
      this.state.set(me);
      return me;
    } catch {
      this.state.set(ANONYMOUS);
      return ANONYMOUS;
    } finally {
      this.loaded.set(true);
    }
  }

  /** Loads the session once; later calls use what is already known. */
  async ensureLoaded(): Promise<Me> {
    if (this.loaded()) {
      return this.state();
    }
    return this.refresh();
  }

  async signIn(email: string, password: string): Promise<Me> {
    const me = await firstValueFrom(this.api.post<Me>('/auth/login', { email, password }));
    this.state.set(me);
    this.loaded.set(true);
    return me;
  }

  async signOut(): Promise<void> {
    try {
      await firstValueFrom(this.api.post<void>('/auth/logout'));
    } finally {
      this.state.set(ANONYMOUS);
      this.loaded.set(true);
    }
  }

  clear(): void {
    this.state.set(ANONYMOUS);
    this.loaded.set(true);
  }
}
