package nl.sozpublishing.api.common.page;

/** Paging as the API takes it: never more than 100 rows in one answer (§12). */
public record PageQuery(int page, int size, String sort) {

    public static final int MAX_SIZE = 100;

    public PageQuery {
        page = Math.max(page, 0);
        size = size <= 0 ? 20 : Math.min(size, MAX_SIZE);
    }

    public static PageQuery of(Integer page, Integer size, String sort) {
        return new PageQuery(page == null ? 0 : page, size == null ? 20 : size, sort);
    }

    public int offset() {
        return page * size;
    }
}
