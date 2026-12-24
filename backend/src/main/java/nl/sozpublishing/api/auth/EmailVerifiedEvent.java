package nl.sozpublishing.api.auth;

/**
 * An address has just been confirmed. The shop listens for this, so the orders a guest placed with
 * the same address appear in their account (D-11). Auth itself knows nothing about orders.
 */
public record EmailVerifiedEvent(long userId, String email) {
}
