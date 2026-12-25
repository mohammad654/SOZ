package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/**
 * The first admin screen: what is waiting for someone today. Every number is a link to the screen
 * where the work is done, so nothing needs to be looked up twice.
 *
 * <p>No amount of money is answered here. Staff may open this screen, and what the house earns,
 * costs and owes is the owner's alone (§11, R7.8); the finance endpoints answer that, behind their
 * own role check, so the money is absent from this answer rather than hidden by the browser.
 */
@Service
public class AdminDashboardService {

    /** The Dutch calendar decides what "today" is, as everywhere else in the house (§1). */
    private static final ZoneId HOUSE = ZoneId.of("Europe/Amsterdam");
    /** Two weeks of orders: long enough to see a week against the week before it. */
    private static final int CHART_DAYS = 14;
    /** The titles that sell are counted over a quarter, so one good week does not own the list. */
    private static final int TOP_BOOK_DAYS = 90;
    private static final int TOP_BOOKS = 5;
    private static final int LATEST_REVIEWS = 5;
    private static final int LATEST_ORDERS = 8;

    private final AdminShopRepository shop;
    private final AdminPublishingRepository publishing;
    private final AdminContentRepository content;
    private final AdminCatalogueService catalogue;
    private final Languages languages;

    public AdminDashboardService(AdminShopRepository shop, AdminPublishingRepository publishing,
                                 AdminContentRepository content, AdminCatalogueService catalogue,
                                 Languages languages) {
        this.shop = shop;
        this.publishing = publishing;
        this.content = content;
        this.catalogue = catalogue;
        this.languages = languages;
    }

    @Transactional(readOnly = true)
    public AdminDtos.Dashboard dashboard(String language) {
        String lang = languages.resolve(language);
        LocalDate today = LocalDate.now(HOUSE);

        List<AdminDtos.StockRow> lowStock = catalogue.lowStock(lang);

        List<AdminDtos.DashboardCount> work = new ArrayList<>();
        work.add(count("ordersToSend", shop.countByStatus("PAID") + shop.countByStatus("PACKED"),
                "/admin/orders"));
        work.add(count("openWithdrawals", shop.countOpenWithdrawals(), "/admin/withdrawals"));
        work.add(count("newManuscripts", publishing.countManuscripts("RECEIVED"), "/admin/manuscripts"));
        work.add(count("openMessages", content.countOpenMessages(), "/admin/messages"));
        work.add(count("reviewsToCheck", content.countPendingReviews(), "/admin/reviews"));
        work.add(count("lowStock", lowStock.size(), "/admin/stock"));

        List<AdminDtos.PhaseCount> perPhase = publishing.projectsPerPhase();
        List<AdminDtos.DashboardCount> house = List.of(
                count("books", catalogue.countPublished(), "/admin/books"),
                count("authors", catalogue.countAuthors(), "/admin/authors"),
                count("projects", perPhase.stream().mapToInt(AdminDtos.PhaseCount::count).sum(),
                        "/admin/projects"));

        return new AdminDtos.Dashboard(
                work,
                house,
                perPhase,
                shop.ordersByStatus(),
                shop.ordersPerDay(today.minusDays(CHART_DAYS - 1L), today),
                shop.topBooks(today.minusDays(TOP_BOOK_DAYS), TOP_BOOKS, lang),
                lowStock,
                shop.orders(null, null, new PageQuery(0, LATEST_ORDERS, null)),
                content.reviews("PENDING", lang, LATEST_REVIEWS));
    }

    private AdminDtos.DashboardCount count(String key, int value, String link) {
        return new AdminDtos.DashboardCount(key, value, link);
    }
}
