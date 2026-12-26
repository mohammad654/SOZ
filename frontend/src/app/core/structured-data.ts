/**
 * The JSON-LD blocks that are the same on every page that needs them (Phase 14). A page builds
 * its own Book, Person or Event and adds one of these; `setStructuredData` takes an array.
 */

/** One step of the trail: the name a reader sees and the absolute address. */
export interface Crumb {
  readonly name: string;
  readonly url: string;
}

export interface OrganizationContact {
  readonly email: string;
  readonly phone: string;
  readonly facebook: string;
  readonly instagram: string;
}

/** Who the publisher is. Only facts that stand on the website itself (guardrail 11). */
export function organizationData(
  homeUrl: string,
  logoUrl: string,
  contact: OrganizationContact,
): unknown {
  const sameAs = [contact.facebook, contact.instagram].filter((link) => link.length > 0);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Soz Publishing',
    url: homeUrl,
    logo: logoUrl,
    email: contact.email || undefined,
    telephone: contact.phone || undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  };
}

/** The trail from the home page to this page. */
export function breadcrumbData(crumbs: readonly Crumb[]): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}
