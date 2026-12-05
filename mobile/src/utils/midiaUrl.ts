const PORTAL_URL_PADRAO = 'https://portal-metrologia-senai.querleyjuniorodrigue.chatgpt.site';

export function obterPortalUrlBase(): string {
  const envUrl =
    typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_PORTAL_URL?.trim() : '';
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return PORTAL_URL_PADRAO;
}

export function resolverUrlMidia(src?: string): string | undefined {
  if (!src) return undefined;
  // Na Web (Next.js SSR/CSR e Expo Web), caminhos relativos (/imagens/*, /videos/*)
  // devem permanecer relativos para resolver sempre na origem atual sem divergência de SSR.
  return src;
}
