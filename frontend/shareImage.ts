import type { Plugin } from 'vite';

/**
 * Link readers need a full address for og:image, and each environment has its own domain, so it is added at build time:
 * from Railway's RAILWAY_PUBLIC_DOMAIN, or SITE_URL elsewhere. With neither (local work) there is no tag.
 */
export function shareImage(env: Record<string, string | undefined> = process.env): Plugin {
  const origin = env.SITE_URL || (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : '');
  const meta = (property: string, content: string) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const });
  return {
    name: 'share-image',
    transformIndexHtml: () =>
      origin
        ? [
            meta('og:image', new URL('/og-image.png', origin).href),
            meta('og:image:width', '1200'),
            meta('og:image:height', '630'),
            meta('og:image:alt', 'Shutafit'),
          ]
        : [],
  };
}
