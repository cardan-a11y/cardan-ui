/** The schemes the link dialog writes; any other is refused */
const SCHEMES = ['http', 'https', 'mailto', 'tel'];

/**
 * The address MarkdownEditor's link dialog writes for what the user typed,
 * or `null` for one that is no link (`javascript:`, `ftp:`). A path, an
 * anchor or a query stays as it is, an e-mail address gets `mailto:`, a host
 * (with a port too) `https://`. An empty address is the caller's: no link.
 */
export function linkHref(address: string): string | null {
  const trimmed = address.trim();

  if (/^[/#?.]/.test(trimmed)) return trimmed;
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }

  const scheme = /^([a-z][a-z\d+.-]*):(.?)/i.exec(trimmed);
  if (!scheme) return `https://${trimmed}`;
  if (SCHEMES.includes(scheme[1]!.toLowerCase())) return trimmed;
  // `localhost:3000`, `example.com:8080/x`: a host with a port
  return /\d/.test(scheme[2]!) ? `https://${trimmed}` : null;
}
