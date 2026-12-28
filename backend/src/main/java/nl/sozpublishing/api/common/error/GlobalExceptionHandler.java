package nl.sozpublishing.api.common.error;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.net.URI;
import java.util.List;
import java.util.Map;

/**
 * One error format for the whole API (§12): a ProblemDetail with a stable {@code code} and
 * {@code fieldErrors}. A stack trace or a database message never reaches the browser.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final URI TYPE = URI.create("https://sozpublishing.nl/problems/");

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ProblemDetail> handleApi(ApiException ex, HttpServletRequest request) {
        ProblemDetail problem = base(ex.status(), ex.code(), ex.getMessage(), request);
        if (!ex.fieldErrors().isEmpty()) {
            problem.setProperty("fieldErrors", ex.fieldErrors());
        }
        ex.extra().forEach(problem::setProperty);
        if (ex.status().is5xxServerError()) {
            log.error("API failure {} on {}", ex.code(), request.getRequestURI(), ex);
        }
        ResponseEntity.BodyBuilder answer = ResponseEntity.status(ex.status());
        // A refused request says how long to wait in the header every client understands, not
        // only in the body the interface reads.
        if (ex.extra().get("retryAfter") instanceof Number seconds) {
            answer = answer.header(HttpHeaders.RETRY_AFTER, String.valueOf(seconds.longValue()));
        }
        return answer.body(problem);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleBodyValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        List<ApiException.FieldProblem> fields = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> new ApiException.FieldProblem(error.getField(),
                        fieldCode(error.getCode())))
                .toList();
        ProblemDetail problem = base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED,
                "Validation failed", request);
        problem.setProperty("fieldErrors", fields);
        return problem;
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ProblemDetail handleParameterValidation(HandlerMethodValidationException ex, HttpServletRequest request) {
        ProblemDetail problem = base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED,
                "Validation failed", request);
        problem.setProperty("fieldErrors", ex.getParameterValidationResults().stream()
                .flatMap(result -> result.getResolvableErrors().stream()
                        .map(error -> new ApiException.FieldProblem(
                                result.getMethodParameter().getParameterName() == null
                                        ? "request" : result.getMethodParameter().getParameterName(),
                                fieldCode(ruleOf(error)))))
                .toList());
        return problem;
    }

    /** A path variable or query value that breaks its own rule, such as an id below 1. */
    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail handleConstraint(ConstraintViolationException ex, HttpServletRequest request) {
        ProblemDetail problem = base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED,
                "Validation failed", request);
        problem.setProperty("fieldErrors", ex.getConstraintViolations().stream()
                .map(violation -> new ApiException.FieldProblem(lastPart(violation.getPropertyPath().toString()),
                        fieldCode(violation.getConstraintDescriptor().getAnnotation()
                                .annotationType().getSimpleName())))
                .toList());
        return problem;
    }

    /** A value of the wrong kind, such as a word where the address wants a number. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail handleTypeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        ProblemDetail problem = base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED,
                "Validation failed", request);
        problem.setProperty("fieldErrors",
                List.of(new ApiException.FieldProblem(ex.getName(), "invalid")));
        return problem;
    }

    /** A query value the endpoint cannot work without, such as the period of a finance screen. */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ProblemDetail handleMissingParameter(MissingServletRequestParameterException ex,
                                                HttpServletRequest request) {
        ProblemDetail problem = base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED,
                "Validation failed", request);
        problem.setProperty("fieldErrors",
                List.of(new ApiException.FieldProblem(ex.getParameterName(), "required")));
        return problem;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadable(HttpServletRequest request) {
        return base(HttpStatus.BAD_REQUEST, ErrorCodes.VALIDATION_FAILED, "Malformed request", request);
    }

    /**
     * The browser shows its own sentence for a field problem, so the answer names the rule that
     * was broken and never the validator's English message: "must not be blank" would reach the
     * page as the key {@code error.field.must not be blank}, which no language file has. Every
     * rule the forms use lands on one of the codes {@code error.field.*} knows.
     */
    private static String fieldCode(String rule) {
        return switch (rule == null ? "" : rule) {
            case "NotBlank", "NotNull", "NotEmpty" -> "required";
            case "Size", "Length" -> "length";
            default -> "invalid";
        };
    }

    /** The last of a parameter error's codes is the name of the rule, such as {@code Min}. */
    private static String ruleOf(org.springframework.context.MessageSourceResolvable error) {
        String[] codes = error.getCodes();
        return codes == null || codes.length == 0 ? null : codes[codes.length - 1];
    }

    /** "book.id" and "id" mean the same thing to the browser: the name of the value it sent. */
    private static String lastPart(String propertyPath) {
        int dot = propertyPath.lastIndexOf('.');
        return dot < 0 ? propertyPath : propertyPath.substring(dot + 1);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ProblemDetail handleMediaType(HttpServletRequest request) {
        return base(HttpStatus.UNSUPPORTED_MEDIA_TYPE, ErrorCodes.VALIDATION_FAILED,
                "Unsupported content type", request);
    }

    /** A body that is not a multipart on a screen that uploads a file: the type is wrong, not us. */
    @ExceptionHandler(MultipartException.class)
    public ProblemDetail handleMultipart(HttpServletRequest request) {
        return base(HttpStatus.UNSUPPORTED_MEDIA_TYPE, ErrorCodes.VALIDATION_FAILED,
                "Send the file as a multipart request", request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ProblemDetail handleMethod(HttpServletRequest request) {
        return base(HttpStatus.METHOD_NOT_ALLOWED, ErrorCodes.NOT_FOUND, "Method not allowed", request);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail handleUploadSize(HttpServletRequest request) {
        return base(HttpStatus.PAYLOAD_TOO_LARGE, ErrorCodes.FILE_TOO_LARGE, "File too large", request);
    }

    @ExceptionHandler({NoResourceFoundException.class, EmptyResultDataAccessException.class})
    public ProblemDetail handleMissing(HttpServletRequest request) {
        return base(HttpStatus.NOT_FOUND, ErrorCodes.NOT_FOUND, "Not found", request);
    }

    @ExceptionHandler({AuthenticationException.class, AuthenticationCredentialsNotFoundException.class})
    public ProblemDetail handleUnauthenticated(HttpServletRequest request) {
        return base(HttpStatus.UNAUTHORIZED, ErrorCodes.NOT_AUTHENTICATED, "Sign in first", request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ProblemDetail handleAccessDenied(HttpServletRequest request) {
        return base(HttpStatus.FORBIDDEN, ErrorCodes.FORBIDDEN, "Forbidden", request);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleIntegrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        log.warn("Database constraint refused a change on {}", request.getRequestURI(), ex);
        return base(HttpStatus.CONFLICT, ErrorCodes.CONFLICT, "The change conflicts with existing data", request);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unexpected failure on {}", request.getRequestURI(), ex);
        return base(HttpStatus.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL, "Something went wrong", request);
    }

    private ProblemDetail base(HttpStatus status, String code, String message, HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, message);
        problem.setType(TYPE.resolve(code));
        problem.setTitle(status.getReasonPhrase());
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("code", code);
        return problem;
    }
}
