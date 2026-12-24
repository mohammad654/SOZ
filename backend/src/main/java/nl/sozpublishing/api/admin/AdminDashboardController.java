package nl.sozpublishing.api.admin;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The first admin screen: what is waiting today (phase 10). */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminDashboardController {

    private final AdminDashboardService dashboards;

    public AdminDashboardController(AdminDashboardService dashboards) {
        this.dashboards = dashboards;
    }

    @GetMapping("/dashboard")
    public AdminDtos.Dashboard dashboard(@RequestParam(required = false) String lang) {
        return dashboards.dashboard(lang);
    }
}
