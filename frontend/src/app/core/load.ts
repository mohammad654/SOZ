import { DestroyRef, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiError } from './api/api-error';

export interface Loaded<T> {
  readonly data: ReturnType<typeof signal<T | null>>;
  readonly loading: ReturnType<typeof signal<boolean>>;
  readonly error: ReturnType<typeof signal<ApiError | null>>;
  reload(): void;
}

/**
 * One way of loading a screen, so every list has the same loading, empty and error state (§7).
 * The subscription ends with the component.
 */
export function load<T>(source: () => Observable<T>): Loaded<T> {
  const destroyRef = inject(DestroyRef);
  const data = signal<T | null>(null);
  const loading = signal(false);
  const error = signal<ApiError | null>(null);
  let subscription: { unsubscribe(): void } | null = null;

  const run = (): void => {
    subscription?.unsubscribe();
    loading.set(true);
    error.set(null);
    subscription = source().subscribe({
      next: (value) => {
        data.set(value);
        loading.set(false);
      },
      error: (cause: unknown) => {
        error.set(ApiError.from(cause));
        loading.set(false);
      },
    });
  };

  destroyRef.onDestroy(() => subscription?.unsubscribe());
  run();

  return { data, loading, error, reload: run };
}
