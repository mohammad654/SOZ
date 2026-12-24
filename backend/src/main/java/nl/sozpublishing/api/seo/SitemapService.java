package nl.sozpublishing.api.seo;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.text.Languages;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * The sitemap and robots.txt (Phase 14). Every address appears once per language, and each entry
 * names the other languages with an alternate link, so a search engine shows a reader the page in
 * their own language. Account, portal, admin, basket and order pages are never in it.
 */
@Service
public class SitemapService {

    private static final ZoneId AMSTERDAM = ZoneId.of("Europe/Amsterdam");

    /** The pages that exist in every language whatever is in the database. */
    private static final List<String> FIXED_PATHS =
            List.of("", "/books", "/authors", "/news", "/publish", "/about", "/contact", "/store");

    /** What a search engine must never crawl: personal pages and pages with a secret link. */
    private static final List<String> CLOSED_PATHS =
            List.of("/account/", "/writer/", "/admin/", "/cart", "/checkout", "/order/", "/quote/",
                    "/withdrawal", "/test-payment/", "/newsletter/");

    private final SitemapRepository repository;
    private final SozProperties properties;
    private final Languages languages;

    public SitemapService(SitemapRepository repository, SozProperties properties, Languages languages) {
        this.repository = repository;
        this.properties = properties;
        this.languages = languages;
    }

    public String sitemap() {
        StringBuilder xml = new StringBuilder(1024);
        xml.append("""
                <?xml version="1.0" encoding="UTF-8"?>
                <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
                        xmlns:xhtml="http://www.w3.org/1999/xhtml">
                """);
        for (String path : FIXED_PATHS) {
            appendUrl(xml, path, null, path.isEmpty() ? "1.0" : "0.8");
        }
        appendAll(xml, "/books/", repository.books(), "0.9");
        appendAll(xml, "/authors/", repository.authors(), "0.7");
        appendAll(xml, "/news/", repository.posts(), "0.6");
        appendAll(xml, "/pages/", repository.pages(), "0.3");
        xml.append("</urlset>\n");
        return xml.toString();
    }

    public String robots() {
        StringBuilder text = new StringBuilder(256);
        text.append("User-agent: *\n");
        for (String language : languages.codes()) {
            for (String closed : CLOSED_PATHS) {
                text.append("Disallow: /").append(language).append(closed).append('\n');
            }
        }
        text.append("Disallow: /api/\n");
        text.append("Allow: /\n\n");
        text.append("Sitemap: ").append(base()).append("/sitemap.xml\n");
        return text.toString();
    }

    private void appendAll(StringBuilder xml, String prefix, List<SitemapRepository.Entry> entries,
                           String priority) {
        for (SitemapRepository.Entry entry : entries) {
            appendUrl(xml, prefix + entry.slug(), entry.updatedAt(), priority);
        }
    }

    private void appendUrl(StringBuilder xml, String path, Instant changed, String priority) {
        for (String language : languages.codes()) {
            xml.append("  <url>\n");
            xml.append("    <loc>").append(escape(url(language, path))).append("</loc>\n");
            if (changed != null) {
                xml.append("    <lastmod>").append(LocalDate.ofInstant(changed, AMSTERDAM)).append("</lastmod>\n");
            }
            for (String alternate : languages.codes()) {
                xml.append("    <xhtml:link rel=\"alternate\" hreflang=\"").append(alternate)
                        .append("\" href=\"").append(escape(url(alternate, path))).append("\"/>\n");
            }
            xml.append("    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"")
                    .append(escape(url(languages.fallback(), path))).append("\"/>\n");
            xml.append("    <priority>").append(priority).append("</priority>\n");
            xml.append("  </url>\n");
        }
    }

    private String url(String language, String path) {
        return base() + "/" + language + path;
    }

    private String base() {
        return properties.site().baseUrlWithoutSlash();
    }

    private String escape(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&apos;");
    }
}
