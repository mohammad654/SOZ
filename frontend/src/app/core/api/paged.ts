/** Every paged list of the API answers in this shape; the first page is 0. */
export interface Paged<T> {
  readonly items: T[];
  readonly page: number;
  readonly size: number;
  readonly total: number;
  readonly totalPages: number;
}

export const EMPTY_PAGE: Paged<never> = {
  items: [],
  page: 0,
  size: 0,
  total: 0,
  totalPages: 0,
};
