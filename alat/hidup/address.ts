/** The site to check. Only our own hosts: this tool never opens the product we study (ADR 0002). */
export function siteUrl(given: string | undefined, settings: { hosts: string[]; defaultUrl: string }): string {
  const url = new URL(given || settings.defaultUrl);
  if (!settings.hosts.includes(url.hostname)) throw new Error(`alat/hidup: ${url.hostname} is not one of our hosts (alat/hidup/config.json)`);
  return url.origin;
}
