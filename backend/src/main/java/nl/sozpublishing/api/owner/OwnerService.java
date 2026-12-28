package nl.sozpublishing.api.owner;

import nl.sozpublishing.api.admin.AdminDtos;
import nl.sozpublishing.api.admin.AdminRequests;
import nl.sozpublishing.api.auth.User;
import nl.sozpublishing.api.auth.UserRepository;
import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.Roles;
import nl.sozpublishing.api.common.security.SessionService;
import nl.sozpublishing.api.common.security.SozPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Accounts, roles and the audit log. The last active owner can never be blocked or given another
 * role, because then nobody could reach these screens again (§11).
 */
@Service
public class OwnerService {

    private final OwnerRepository owner;
    private final UserRepository users;
    private final SessionService sessions;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final PublicIds publicIds;

    public OwnerService(OwnerRepository owner, UserRepository users, SessionService sessions,
                        AuditService audit, CurrentUser currentUser, PublicIds publicIds) {
        this.owner = owner;
        this.users = users;
        this.sessions = sessions;
        this.audit = audit;
        this.currentUser = currentUser;
        this.publicIds = publicIds;
    }

    public List<AdminDtos.UserRow> users(String search, String role) {
        if (role != null && !role.isBlank() && !Roles.isValid(role)) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "role", "unknown");
        }
        return owner.users(blankToNull(search), blankToNull(role));
    }

    @Transactional
    public List<AdminDtos.UserRow> changeRole(UUID publicId, AdminRequests.RoleForm form) {
        long id = publicIds.require("users", publicId);
        User user = users.findById(id).orElseThrow(ApiException::notFound);
        if (!Roles.isValid(form.role())) {
            throw ApiException.field(ErrorCodes.VALIDATION_FAILED, "role", "unknown");
        }
        if (Roles.OWNER.equals(user.role()) && !Roles.OWNER.equals(form.role())) {
            refuseIfLastOwner();
        }
        SozPrincipal me = currentUser.require();
        users.setRole(id, form.role());
        audit.record(me.id(), me.email(), AuditActions.ROLE_CHANGED, "user", id,
                Map.of("from", user.role(), "to", form.role()));
        // A new role takes effect at once, so the account signs in again.
        sessions.endAllSessionsOf(user.email());
        return users(null, null);
    }

    @Transactional
    public List<AdminDtos.UserRow> setEnabled(UUID publicId, AdminRequests.EnabledForm form) {
        long id = publicIds.require("users", publicId);
        User user = users.findById(id).orElseThrow(ApiException::notFound);
        boolean enabled = Boolean.TRUE.equals(form.enabled());
        if (!enabled && Roles.OWNER.equals(user.role())) {
            refuseIfLastOwner();
        }
        SozPrincipal me = currentUser.require();
        users.setEnabled(id, enabled);
        audit.record(me.id(), me.email(), AuditActions.USER_BLOCKED, "user", id,
                Map.of("enabled", enabled));
        if (!enabled) {
            sessions.endAllSessionsOf(user.email());
        }
        return users(null, null);
    }

    public PagedResult<AdminDtos.AuditRow> audit(String action, String entityType, PageQuery paging) {
        String wantedAction = blankToNull(action);
        String wantedEntity = blankToNull(entityType);
        long total = owner.countAudit(wantedAction, wantedEntity);
        if (total == 0) {
            return PagedResult.empty(paging);
        }
        return PagedResult.of(owner.audit(wantedAction, wantedEntity, paging), paging, total);
    }

    public List<String> auditActions() {
        return owner.auditActions();
    }

    private void refuseIfLastOwner() {
        if (users.countActiveOwners() <= 1) {
            throw ApiException.conflict(ErrorCodes.LAST_OWNER,
                    "The last owner cannot be blocked or given another role");
        }
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
