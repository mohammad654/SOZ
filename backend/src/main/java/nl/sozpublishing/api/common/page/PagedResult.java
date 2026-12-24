package nl.sozpublishing.api.common.page;

import java.util.List;
import java.util.function.Function;

/** One page of rows, with enough information for a pager. */
public record PagedResult<T>(List<T> items, int page, int size, long total, int totalPages) {

    public static <T> PagedResult<T> of(List<T> items, PageQuery query, long total) {
        int pages = query.size() == 0 ? 0 : (int) Math.ceil((double) total / query.size());
        return new PagedResult<>(items, query.page(), query.size(), total, pages);
    }

    public static <T> PagedResult<T> empty(PageQuery query) {
        return new PagedResult<>(List.of(), query.page(), query.size(), 0, 0);
    }

    public <R> PagedResult<R> map(Function<T, R> mapper) {
        return new PagedResult<>(items.stream().map(mapper).toList(), page, size, total, totalPages);
    }
}
