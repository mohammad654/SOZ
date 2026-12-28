package nl.sozpublishing.api.common.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The real client address. X-Forwarded-For is trusted only when the request comes from the local
 * reverse proxy; otherwise anyone could change their own rate limit key by sending a header.
 */
@Component
public class ClientAddress {

    private static final Set<String> TRUSTED_PROXIES = Set.of("127.0.0.1", "0:0:0:0:0:0:0:1", "::1");
    private static final List<String> PRIVATE_PREFIXES = List.of("10.", "192.168.");
    /** 172.16.0.0/12: the second number runs from 16 to 31 and 172.200.0.1 is not in it. */
    private static final Pattern PRIVATE_172 = Pattern.compile("^172\\.(1[6-9]|2[0-9]|3[01])\\..*");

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
                || PRIVATE_PREFIXES.stream().anyMatch(address::startsWith)
                || PRIVATE_172.matcher(address).matches();
    }
}
