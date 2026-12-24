package nl.sozpublishing.api.common.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/**
 * The real client address. X-Forwarded-For is trusted only when the request comes from the local
 * reverse proxy; otherwise anyone could change their own rate limit key by sending a header.
 */
@Component
public class ClientAddress {

    private static final Set<String> TRUSTED_PROXIES = Set.of("127.0.0.1", "0:0:0:0:0:0:0:1", "::1");
    private static final List<String> PRIVATE_PREFIXES = List.of("10.", "192.168.", "172.16.", "172.17.",
            "172.18.", "172.19.", "172.2", "172.30.", "172.31.");

    public String of(HttpServletRequest request) {
        String direct = request.getRemoteAddr();
        if (direct == null) {
            return "unknown";
        }
        if (isTrusted(direct)) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                String first = forwarded.split(",")[0].trim();
                if (!first.isBlank() && first.length() <= 45) {
                    return first;
                }
            }
        }
        return direct;
    }

    private boolean isTrusted(String address) {
        return TRUSTED_PROXIES.contains(address)
                || PRIVATE_PREFIXES.stream().anyMatch(address::startsWith);
    }
}
