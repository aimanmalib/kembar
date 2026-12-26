// Deploy files of a site (ADR 0008): deploy/site.env values and the Traefik route that
// deploy/deploy.sh copies into the proxy. The kit's own route file is this function's
// output for the kit site (tests/alat/benih.test.ts), so the finale route cannot drift.

export interface SiteValues {
  SITE_NAME: string;
  SITE_HOST: string;
  SITE_ENTRI: string;
  SITE_ENTRI_TAMAT: string;
}

const KEYS = ['SITE_NAME', 'SITE_HOST', 'SITE_ENTRI', 'SITE_ENTRI_TAMAT'] as const;

/** Reads KEY=value lines; comments and blank lines are skipped, every key must be present. */
export function parseSiteEnv(text: string): SiteValues {
  const values: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const m = /^([A-Z_]+)=([A-Za-z0-9._-]+)$/.exec(line.trim());
    if (m?.[1] && m[2]) values[m[1]] = m[2];
  }
  const missing = KEYS.filter((k) => !values[k]);
  if (missing.length > 0) throw new Error(`site.env: missing ${missing.join(', ')}`);
  return values as unknown as SiteValues;
}

/** site.env text: the kit's header comment block, then the values in fixed order. */
export function siteEnv(header: string, v: SiteValues): string {
  return `${header}${KEYS.map((k) => `${k}=${v[k]}`).join('\n')}\n`;
}

/** Leading comment lines of a site.env file. */
export function siteEnvHeader(text: string): string {
  const lines = text.split('\n');
  const n = lines.findIndex((l) => !l.startsWith('#'));
  return lines.slice(0, n).map((l) => `${l}\n`).join('');
}

export function traefikRoute(name: string, host: string): string {
  return `# ${host} → container \`${name}\`:80 on the shared \`coolify\` network (DNS only in Cloudflare, not proxied).
# Copied into coolify-proxy by deploy/deploy.sh only after the name resolves: one unresolved name on a
# letsencrypt HTTP-01 router fails the certificate for every name on it. nginx compresses itself.
http:
  routers:
    ${name}:
      entryPoints: [https]
      service: ${name}-svc
      rule: Host(\`${host}\`)
      tls:
        certResolver: letsencrypt
      priority: 100
    ${name}-http:
      entryPoints: [http]
      service: ${name}-svc
      rule: Host(\`${host}\`)
      middlewares: [${name}-https]
      priority: 100
  middlewares:
    ${name}-https:
      redirectScheme:
        scheme: https
        permanent: true
  services:
    ${name}-svc:
      loadBalancer:
        servers:
          - url: http://${name}:80
`;
}
