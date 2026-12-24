import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { LANGUAGES } from './i18n/languages';

export interface PageSeo {
  readonly title: string;
  readonly description?: string;
  /** The path without the language, for example /books/deriye-bedengiye */
  readonly path: string;
  readonly image?: string | null;
  readonly type?: 'website' | 'article' | 'book' | 'profile';
  readonly noindex?: boolean;
  /**
   * The status the server must answer with. A page that tells the visitor the book or the page
   * does not exist asks for 404 here; the SSR server reads the marker and answers 404, so a search
   * engine stops offering the address (Phase 14).
   */
  readonly status?: number;
}

/** The marker the SSR server reads to turn a rendered "not found" page into a real 404. */
export const HTTP_STATUS_META = 'soz-http-status';

/**
 * Title, description, canonical, hreflang and Open Graph for every public page (Phase 14).
 * Portals, admin and order pages ask for noindex, because they are nobody's search result.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  set(seo: PageSeo, language: string): void {
    const fullTitle = seo.title ? `${seo.title} — Soz Publishing` : 'Soz Publishing';
    this.title.setTitle(fullTitle);

    if (seo.description) {
      this.meta.updateTag({ name: 'description', content: seo.description });
    } else {
      this.meta.removeTag("name='description'");
    }

    this.meta.updateTag({ name: 'robots', content: seo.noindex ? 'noindex, nofollow' : 'index, follow' });
    if (seo.status && seo.status !== 200) {
      this.meta.updateTag({ name: HTTP_STATUS_META, content: String(seo.status) });
    } else {
      this.meta.removeTag(`name='${HTTP_STATUS_META}'`);
    }
    this.meta.updateTag({ property: 'og:title', content: fullTitle });
    this.meta.updateTag({ property: 'og:type', content: seo.type ?? 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: 'Soz Publishing' });
    this.meta.updateTag({ property: 'og:locale', content: language });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    if (seo.description) {
      this.meta.updateTag({ property: 'og:description', content: seo.description });
    }
    // A page without a picture of its own shares the house card in its own cloth colour.
    const image = seo.image ?? `/og-${language}.png`;
    this.meta.updateTag({ property: 'og:image', content: this.absolute(image) });
    this.meta.updateTag({ property: 'og:image:alt', content: fullTitle });

    const canonical = this.absolute(`/${language}${seo.path}`);
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.setLink('canonical', canonical, null);

    this.removeAlternates();
    if (!seo.noindex) {
      for (const alternate of LANGUAGES) {
        this.setLink('alternate', this.absolute(`/${alternate.code}${seo.path}`), alternate.code);
      }
      this.setLink('alternate', this.absolute(`/${LANGUAGES[0].code}${seo.path}`), 'x-default');
    }
  }

  /** The absolute address of a path inside one language, for links in structured data. */
  url(language: string, path: string): string {
    return this.absolute(`/${language}${path}`);
  }

  /** The absolute address of a file that belongs to no language, such as the share image. */
  assetUrl(path: string): string {
    return this.absolute(path);
  }

  /** JSON-LD for one page. Any earlier block is replaced, never stacked up. */
  setStructuredData(data: unknown | null): void {
    const head = this.document.head;
    head.querySelectorAll('script[data-soz-jsonld]').forEach((node) => node.remove());
    if (!data) {
      return;
    }
    const script = this.document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-soz-jsonld', 'true');
    script.textContent = JSON.stringify(data);
    head.appendChild(script);
  }

  private setLink(rel: string, href: string, hreflang: string | null): void {
    const head = this.document.head;
    const selector = hreflang
      ? `link[rel="${rel}"][hreflang="${hreflang}"]`
      : `link[rel="${rel}"]:not([hreflang])`;
    let link = head.querySelector<HTMLLinkElement>(selector);
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', rel);
      if (hreflang) {
        link.setAttribute('hreflang', hreflang);
      }
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private removeAlternates(): void {
    this.document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((node) => node.remove());
  }

  private absolute(path: string): string {
    const origin = this.document.defaultView?.location?.origin ?? 'https://www.sozpublishing.nl';
    return path.startsWith('http') ? path : origin + path;
  }
}
