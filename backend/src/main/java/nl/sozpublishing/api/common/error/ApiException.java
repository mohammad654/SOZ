package nl.sozpublishing.api.common.error;

import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Map;

/** Every expected failure. The handler turns it into the ProblemDetail of §12. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final transient List<FieldProblem> fieldErrors;
    private final transient Map<String, Object> extra;

    public ApiException(HttpStatus status, String code, String message,
                        List<FieldProblem> fieldErrors, Map<String, Object> extra) {
        super(message);
        this.status = status;
        this.code = code;
        this.fieldErrors = fieldErrors == null ? List.of() : List.copyOf(fieldErrors);
        this.extra = extra == null ? Map.of() : Map.copyOf(extra);
    }

    public static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, ErrorCodes.NOT_FOUND, "Not found", null, null);
    }

    public static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.FORBIDDEN, "Forbidden", null, null);
    }

    public static ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message, null, null);
    }

    public static ApiException badRequest(String code, String message, Map<String, Object> extra) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message, null, extra);
    }

    public static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message, null, null);
    }

    public static ApiException conflict(String code, String message, Map<String, Object> extra) {
        return new ApiException(HttpStatus.CONFLICT, code, message, null, extra);
    }

    public static ApiException unprocessable(String code, String message, List<FieldProblem> fields) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, fields, null);
    }

    public static ApiException field(String code, String field, String fieldCode) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, "Invalid field " + field,
                List.of(new FieldProblem(field, fieldCode)), null);
    }

    public static ApiException rateLimited(long retryAfterSeconds) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, ErrorCodes.RATE_LIMITED,
                "Too many requests", null, Map.of("retryAfter", retryAfterSeconds));
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public List<FieldProblem> fieldErrors() {
        return fieldErrors;
    }

    public Map<String, Object> extra() {
        return extra;
    }

    /** One field and the stable code the browser translates. */
    public record FieldProblem(String field, String code) {
    }
}
