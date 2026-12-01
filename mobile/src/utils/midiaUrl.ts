const PORTAL_URL_PADRAO = 'https://portal-metrologia-senai.vercel.app';

export function obterPortalUrlBase(): string {
  const envUrl =
    typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_PORTAL_URL?.trim() : '';
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return PORTAL_URL_PADRAO;
}

export function resolverUrlMidia(src?: string): string | undefined {
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src) || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }
  // No navegador web (Next.js / Expo Web), caminhos relativos funcionam diretamente
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    return src;
  }
  return `${obterPortalUrlBase()}${src.startsWith('/') ? '' : '/'}${src}`;
}
