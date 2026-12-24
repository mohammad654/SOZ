package nl.sozpublishing.api.writer;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What a writer may send. Nothing here can set a price, a phase or an amount. */
public final class WriterRequests {

    private WriterRequests() {
    }

    /**
     * The answer in AUTHOR_APPROVAL: approve, or ask for changes. Asking for changes needs a
     * comment, because staff can do nothing with "no" on its own.
     */
    public record Decision(
            @NotNull Boolean approve,
            @Size(max = 4000) String comment) {
    }
}
