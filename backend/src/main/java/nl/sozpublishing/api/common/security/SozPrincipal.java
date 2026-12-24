package nl.sozpublishing.api.common.security;

import java.io.Serializable;

/**
 * Who is signed in. It is kept in the server-side session, so it must stay small and
 * serialisable, and it never holds a password or a token.
 */
public record SozPrincipal(long id, String email, String role, String locale) implements Serializable {

    public boolean isOwner() {
        return Roles.OWNER.equals(role);
    }

    public boolean isStaffOrOwner() {
        return Roles.STAFF.equals(role) || Roles.OWNER.equals(role);
    }

    public boolean isWriter() {
        return Roles.WRITER.equals(role);
    }
}
