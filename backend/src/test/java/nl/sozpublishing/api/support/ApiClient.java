package nl.sozpublishing.api.support;

import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A browser, as far as the API can tell: it keeps the cookies it is given and sends the CSRF
 * token back in {@code X-XSRF-TOKEN}, which every changing request needs. It never follows a
 * redirect by itself and never throws on a 4xx or 5xx, so a test can judge the answer.
 *
 * <p>One instance is one visitor. Make a second one for a second role, so a test can never pass
 * because it was still signed in as someone else.
 */
public class ApiClient {

    private static final String CSRF_COOKIE = "XSRF-TOKEN";
    private static final String CSRF_HEADER = "X-XSRF-TOKEN";
    public static final String SESSION_COOKIE = "SOZSESSION";

    private static final ObjectMapper JSON = new ObjectMapper();

    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    private final Map<String, String> cookies = new LinkedHashMap<>();
    private final String baseUrl;
    private String forwardedFor;
    private final Map<String, String> extraHeaders = new LinkedHashMap<>();
    private boolean sendCsrf = true;
    private String csrfOverride;

    public ApiClient(int port) {
        this.baseUrl = "http://localhost:" + port;
    }

    /**
     * Makes every request look as if it came through the proxy from this address. The API trusts
     * X-Forwarded-For only from localhost, which is where a test runs, so one case can have a rate
     * limit of its own instead of using up the limit of the next case.
     */
    public ApiClient from(String address) {
        this.forwardedFor = address;
        return this;
    }

    /** One more header on every request, such as Origin or X-Forwarded-Proto. */
    public ApiClient header(String name, String value) {
        extraHeaders.put(name, value);
        return this;
    }

    /** The next requests carry no CSRF token, the way a forged request from another site does. */
    public ApiClient withoutCsrf() {
        this.sendCsrf = false;
        this.csrfOverride = null;
        return this;
    }

    /** The next requests carry this CSRF token instead of the one in the cookie. */
    public ApiClient withCsrf(String token) {
        this.sendCsrf = true;
        this.csrfOverride = token;
        return this;
    }

    /** Back to a normal browser: the token from the cookie. */
    public ApiClient withOwnCsrf() {
        this.sendCsrf = true;
        this.csrfOverride = null;
        return this;
    }

    /** Puts a session cookie back, to try an id that was signed out. */
    public ApiClient withSession(String value) {
        cookies.put(SESSION_COOKIE, value);
        return this;
    }

    public Response get(String path) {
        return send("GET", path, null);
    }

    public Response post(String path, Object body) {
        return send("POST", path, body);
    }

    public Response put(String path, Object body) {
        return send("PUT", path, body);
    }

    public Response delete(String path) {
        return send("DELETE", path, null);
    }

    public Response send(String method, String path, Object body) {
        String json = body == null ? null : JSON.writeValueAsString(body);
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(Duration.ofSeconds(30))
                .header("Accept", "application/json, application/problem+json");
        if (json != null) {
            request.header("Content-Type", "application/json");
        }
        if (!cookies.isEmpty()) {
            request.header("Cookie", cookies.entrySet().stream()
                    .map(e -> e.getKey() + "=" + e.getValue())
                    .reduce((a, b) -> a + "; " + b)
                    .orElseThrow());
        }
        if (forwardedFor != null) {
            request.header("X-Forwarded-For", forwardedFor);
        }
        extraHeaders.forEach(request::header);
        String csrf = csrfOverride != null ? csrfOverride : cookies.get(CSRF_COOKIE);
        if (sendCsrf && csrf != null && !"GET".equals(method)) {
            request.header(CSRF_HEADER, csrf);
        }
        request.method(method, json == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json));

        HttpResponse<String> response;
        try {
            response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(method + " " + path + " was interrupted", e);
        } catch (Exception e) {
            throw new IllegalStateException(method + " " + path + " failed", e);
        }
        remember(response.headers().allValues("Set-Cookie"));
        return new Response(response.statusCode(), response.body(), response.headers().map());
    }

    /**
     * A form with a file, the way the manuscript form sends one: the fields as separate parts and
     * the file as one more, with its own name and type.
     */
    public Response postForm(String path, Map<String, String> fields, String fileField,
                             String fileName, String contentType, byte[] file) {
        String boundary = "soz-" + java.util.UUID.randomUUID();
        var body = new java.io.ByteArrayOutputStream();
        try {
            for (Map.Entry<String, String> field : fields.entrySet()) {
                // A part that holds json says so, because a controller reads such a part with
                // @RequestPart into a record and refuses it without the type.
                String type = field.getValue().startsWith("{")
                        ? "Content-Type: application/json\r\n" : "";
                body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\""
                        + field.getKey() + "\"\r\n" + type + "\r\n" + field.getValue() + "\r\n")
                        .getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            if (fileField != null) {
                body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\""
                        + fileField + "\"; filename=\"" + fileName + "\"\r\nContent-Type: "
                        + contentType + "\r\n\r\n")
                        .getBytes(java.nio.charset.StandardCharsets.UTF_8));
                body.write(file);
                body.write("\r\n".getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            body.write(("--" + boundary + "--\r\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (java.io.IOException e) {
            throw new IllegalStateException("Could not build the form", e);
        }

        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(Duration.ofSeconds(30))
                .header("Accept", "application/json, application/problem+json")
                .header("Content-Type", "multipart/form-data; boundary=" + boundary);
        if (!cookies.isEmpty()) {
            request.header("Cookie", cookies.entrySet().stream()
                    .map(e -> e.getKey() + "=" + e.getValue())
                    .reduce((a, b) -> a + "; " + b)
                    .orElseThrow());
        }
        if (forwardedFor != null) {
            request.header("X-Forwarded-For", forwardedFor);
        }
        extraHeaders.forEach(request::header);
        String csrf = csrfOverride != null ? csrfOverride : cookies.get(CSRF_COOKIE);
        if (sendCsrf && csrf != null) {
            request.header(CSRF_HEADER, csrf);
        }
        request.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()));

        HttpResponse<String> response;
        try {
            response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("POST " + path + " was interrupted", e);
        } catch (Exception e) {
            throw new IllegalStateException("POST " + path + " failed", e);
        }
        remember(response.headers().allValues("Set-Cookie"));
        return new Response(response.statusCode(), response.body(), response.headers().map());
    }

    /** Makes the API hand out a CSRF cookie, which CsrfCookieFilter writes on every answer. */
    public ApiClient primeCsrf() {
        get("/api/v1/auth/me");
        return this;
    }

    public String cookie(String name) {
        return cookies.get(name);
    }

    private void remember(List<String> setCookies) {
        for (String header : setCookies) {
            String pair = header.split(";", 2)[0];
            int equals = pair.indexOf('=');
            if (equals <= 0) {
                continue;
            }
            String name = pair.substring(0, equals);
            String value = pair.substring(equals + 1);
            if (value.isEmpty()) {
                cookies.remove(name);
            } else {
                cookies.put(name, value);
            }
        }
    }

    /** What the API answered: the status, the raw body and the headers. */
    public record Response(int status, String body, Map<String, List<String>> headers) {

        public boolean isOk() {
            return status >= 200 && status < 300;
        }

        /** Every value of a header, such as all the Set-Cookie lines of one answer. */
        public List<String> headerValues(String name) {
            return headers.entrySet().stream()
                    .filter(e -> e.getKey().equalsIgnoreCase(name))
                    .flatMap(e -> e.getValue().stream())
                    .toList();
        }

        public String header(String name) {
            return headers.entrySet().stream()
                    .filter(e -> e.getKey().equalsIgnoreCase(name))
                    .flatMap(e -> e.getValue().stream())
                    .findFirst()
                    .orElse(null);
        }

        public Map<String, Object> json() {
            return JSON.readValue(body, new tools.jackson.core.type.TypeReference<>() {
            });
        }
    }
}
