/**
 * Resolves a path under `public/` to a URL that works both in local dev
 * and when deployed under a GitHub Pages subpath (e.g. /my-repo/).
 */
export function assetPath(publicPath: string): string {
  const base = import.meta.env.BASE_URL;
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = publicPath.startsWith("/") ? publicPath.slice(1) : publicPath;
  return `${normalizedBase}${normalizedPath}`;
}
