// Public origin used in links that leave the app (auth emails, booking emails).
// Set VITE_SITE_URL in deployments where links must always use the canonical
// domain. Otherwise, use the origin the user is currently browsing.
function normalizeOrigin(value) {
  const url = new URL(value);
  return url.origin;
}

export function getSiteOrigin() {
  const configured = import.meta.env.VITE_SITE_URL?.trim();

  if (configured) {
    try {
      return normalizeOrigin(configured);
    } catch {
      // Fall through to the current page origin.
    }
  }

  return window.location.origin;
}

export function getAppUrl(path = "") {
  const origin = getSiteOrigin();
  if (!path) return origin;
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}
