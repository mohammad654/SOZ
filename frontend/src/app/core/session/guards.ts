import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { Role, Session } from './session';

/**
 * Guards keep a screen out of reach that would be refused anyway. They are for comfort: the server
 * decides who may read what (CLAUDE.md §3).
 */
export const signedInGuard: CanActivateFn = (_route, state) => {
  const session = inject(Session);
  const router = inject(Router);

  return session.ensure().pipe(
    map((me) => (me.signedIn ? true : toSignIn(router, state.url))),
    catchError(() => of(toSignIn(router, state.url))),
  );
};

/** Only for someone with one of these roles; anyone else goes back to the public site. */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const session = inject(Session);
    const router = inject(Router);

    return session.ensure().pipe(
      map((me) => {
        if (!me.signedIn) {
          return toSignIn(router, state.url);
        }
        return me.role !== null && roles.includes(me.role) ? true : router.createUrlTree(['/en']);
      }),
      catchError(() => of(toSignIn(router, state.url))),
    );
  };
}

export const writerGuard: CanActivateFn = roleGuard('WRITER');
export const staffGuard: CanActivateFn = roleGuard('STAFF', 'OWNER');
export const ownerGuard: CanActivateFn = roleGuard('OWNER');

function toSignIn(router: Router, next: string): UrlTree {
  return router.createUrlTree(['/en', 'sign-in'], { queryParams: { next } });
}
