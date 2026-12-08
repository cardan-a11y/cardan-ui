/** An `http(s)` address, protocol-relative too, on another origin than `site`; any such address without a `site` */
export function isExternalUrl(href: string, site?: string) {
  if (!/^(https?:)?\/\//i.test(href)) return false;
  if (!site) return true;

  try {
    return new URL(href, site).origin !== site;
  } catch {
    return true;
  }
}
