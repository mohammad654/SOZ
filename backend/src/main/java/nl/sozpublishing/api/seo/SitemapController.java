package nl.sozpublishing.api.seo;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Two files every search engine asks for. Caddy sends /sitemap.xml and /robots.txt to the API, so
 * that the list comes from the database and is never out of date (see docs/deploy.md).
 */
@RestController
public class SitemapController {

    private final SitemapService sitemap;

    public SitemapController(SitemapService sitemap) {
        this.sitemap = sitemap;
    }

    @GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public ResponseEntity<String> sitemap() {
        return ResponseEntity.ok()
                .header("Cache-Control", "public, max-age=3600")
                .body(sitemap.sitemap());
    }

    @GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> robots() {
        return ResponseEntity.ok()
                .header("Cache-Control", "public, max-age=86400")
                .body(sitemap.robots());
    }
}
