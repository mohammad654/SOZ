/** One page of a list, exactly as the API sends it (§12). */
export interface Paged<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly total: number;
  readonly totalPages: number;
}
