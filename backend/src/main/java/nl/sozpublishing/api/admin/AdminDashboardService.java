package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.page.PageQuery;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * The first admin screen: what is waiting for someone today. Every number is a link to the screen
 * where the work is done, so nothing needs to be looked up twice.
 */
@Service
public class AdminDashboardService {

    private final AdminShopRepository shop;
    private final AdminPublishingRepository publishing;
    private final AdminContentRepository content;
    private final AdminCatalogueService catalogue;

    public AdminDashboardService(AdminShopRepository shop, AdminPublishingRepository publishing,
                                 AdminContentRepository content, AdminCatalogueService catalogue) {
        this.shop = shop;
        this.publishing = publishing;
        this.content = content;
        this.catalogue = catalogue;
    }

    public AdminDtos.Dashboard dashboard(String language) {
        List<AdminDtos.DashboardCount> work = new ArrayList<>();
        work.add(count("ordersToSend", shop.countByStatus("PAID") + shop.countByStatus("PACKED"),
                "/admin/orders"));
        work.add(count("openWithdrawals", shop.countOpenWithdrawals(), "/admin/withdrawals"));
        work.add(count("newManuscripts", publishing.countManuscripts("RECEIVED"), "/admin/manuscripts"));
        work.add(count("openMessages", content.countOpenMessages(), "/admin/messages"));
        work.add(count("reviewsToCheck", content.countPendingReviews(), "/admin/reviews"));

        List<AdminDtos.StockRow> lowStock = catalogue.lowStock(language);
        work.add(count("lowStock", lowStock.size(), "/admin/stock"));

        return new AdminDtos.Dashboard(
                work,
                publishing.projectsPerPhase(),
                lowStock,
                shop.orders(null, null, new PageQuery(0, 8, null)));
    }

    private AdminDtos.DashboardCount count(String key, int value, String link) {
        return new AdminDtos.DashboardCount(key, value, link);
    }
}
