package nl.sozpublishing.api.common.db;

import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;

import java.util.Map;

/**
 * A sort column never comes from the request straight into the SQL. The request sends a name; this
 * class maps it to a column from a fixed list, or refuses.
 */
public record SortColumns(Map<String, String> allowed, String fallback) {

    public SortColumns {
        allowed = Map.copyOf(allowed);
    }

    /**
     * @param sort "name" or "name,desc" as the browser sends it
     * @return the SQL fragment, for example {@code created_at DESC}
     */
    public String orderBy(String sort) {
        if (sort == null || sort.isBlank()) {
            return allowed.get(fallback) + " DESC";
        }
        String[] parts = sort.split(",", 2);
        String column = allowed.get(parts[0].trim());
        if (column == null) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "sort", "unknown");
        }
        boolean descending = parts.length > 1 && parts[1].trim().equalsIgnoreCase("desc");
        return column + (descending ? " DESC" : " ASC");
    }
}
