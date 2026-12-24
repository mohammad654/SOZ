package nl.sozpublishing.api.owner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import nl.sozpublishing.api.admin.AdminDtos;
import nl.sozpublishing.api.admin.AdminRequests;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Accounts, roles and the audit log: the owner only (§11, R7.8). */
@RestController
@RequestMapping("/api/v1/owner")
@Validated
@PreAuthorize("hasRole('OWNER')")
public class OwnerController {

    private final OwnerService owner;

    public OwnerController(OwnerService owner) {
        this.owner = owner;
    }

    @GetMapping("/users")
    public List<AdminDtos.UserRow> users(@RequestParam(required = false) String search,
                                         @RequestParam(required = false) String role) {
        return owner.users(search, role);
    }

    @PostMapping("/users/{id}/role")
    public List<AdminDtos.UserRow> changeRole(@PathVariable @Min(1) long id,
                                              @RequestBody @Valid AdminRequests.RoleForm form) {
        return owner.changeRole(id, form);
    }

    @PostMapping("/users/{id}/enabled")
    public List<AdminDtos.UserRow> setEnabled(@PathVariable @Min(1) long id,
                                              @RequestBody @Valid AdminRequests.EnabledForm form) {
        return owner.setEnabled(id, form);
    }

    @GetMapping("/audit")
    public PagedResult<AdminDtos.AuditRow> audit(@RequestParam(required = false) String action,
                                                 @RequestParam(required = false) String entityType,
                                                 @RequestParam(required = false) Integer page,
                                                 @RequestParam(required = false) Integer size,
                                                 @RequestParam(required = false) String sort) {
        return owner.audit(action, entityType, PageQuery.of(page, size, sort));
    }

    @GetMapping("/audit/actions")
    public List<String> auditActions() {
        return owner.auditActions();
    }
}
