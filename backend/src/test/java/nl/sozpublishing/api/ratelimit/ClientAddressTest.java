package nl.sozpublishing.api.ratelimit;

import nl.sozpublishing.api.common.ratelimit.ClientAddress;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code login} (§5.3): the rate limit counts per address, so who may say what their address
 * is decides whether the limit means anything. X-Forwarded-For is a header anyone can write, and it
 * is believed only when the request itself comes from the proxy beside the API.
 */
@DisplayName("The address a request is counted under")
class ClientAddressTest {

    private final ClientAddress addresses = new ClientAddress();

    @ParameterizedTest(name = "{2}")
    @CsvSource({
            "127.0.0.1,      1.2.3.4, 'the proxy on localhost is believed',            1.2.3.4",
            "10.0.0.5,       1.2.3.4, 'a proxy in a private network is believed',      1.2.3.4",
            "172.16.0.5,     1.2.3.4, 'the start of the private 172 range',            1.2.3.4",
            "172.31.255.254, 1.2.3.4, 'the end of the private 172 range',              1.2.3.4",
            "203.0.113.9,    1.2.3.4, 'a stranger may not say who they are',           203.0.113.9",
            "172.32.0.1,     1.2.3.4, 'just past the private range is a stranger',     172.32.0.1",
            "172.200.0.1,    1.2.3.4, 'a public 172.200 address is a stranger',        172.200.0.1",
            "172.15.0.1,     1.2.3.4, 'just before the private range is a stranger',   172.15.0.1"
    })
    void onlyTheProxyMaySayWhoTheVisitorIs(String remote, String forwarded, String name,
                                           String expected) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr(remote);
        request.addHeader("X-Forwarded-For", forwarded);

        assertThat(addresses.of(request)).as(name).isEqualTo(expected);
    }
}
