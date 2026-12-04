export const NAVIGATE_EVENT = 'rahmet:navigate';

const NON_SPA_PREFIX_RE = /^\/(?:api|_allauth|accounts|admin|media|static)(?:\/|$)/;

/**
 * Returns whether a URL points to an in-app SPA route on the current origin.
 */
export function isInternalSpaUrl(url: URL): boolean {
  if (url.origin !== window.location.origin) return false;
  if (NON_SPA_PREFIX_RE.test(url.pathname)) return false;
  if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return false;
  return true;
}

function scrollToTarget(hash: string) {
  if (hash) {
    const id = decodeURIComponent(hash.slice(1));
    window.requestAnimationFrame(() => {
      const targetEl = id ? document.getElementById(id) : null;
      if (targetEl) {
        targetEl.scrollIntoView();
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      }
    });
    return;
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
}

/**
 * Navigates cleanly via History API for internal SPA routes without reloading the page.
 */
export function navigateTo(to: string, options?: { replace?: boolean }) {
  const target = new URL(to, window.location.href);
  if (!isInternalSpaUrl(target)) {
    if (options?.replace) window.location.replace(target.href);
    else window.location.assign(target.href);
    return;
  }

  const nextPath = `${target.pathname}${target.search}${target.hash}`;
  const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextPath !== currentPath) {
    if (options?.replace) window.history.replaceState(null, '', nextPath);
    else window.history.pushState(null, '', nextPath);
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
  }

  scrollToTarget(target.hash);
}

/**
 * Intercepts internal anchor clicks globally so standard `<a href>` links use SPA navigation.
 */
export function installSpaLinkInterceptor(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;

    const anchor = event.target.closest('a[href]');
    if (!(anchor instanceof HTMLAnchorElement)) return;

    const targetAttr = anchor.getAttribute('target');
    if (targetAttr && targetAttr !== '_self') return;
    if (anchor.hasAttribute('download')) return;

    const rel = anchor.getAttribute('rel') ?? '';
    if (/\bexternal\b/i.test(rel)) return;

    const rawHref = anchor.getAttribute('href');
    if (!rawHref) return;

    let targetUrl: URL;
    try {
      targetUrl = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }

    // Let native browser anchor scrolling handle same-page #hash jumps.
    if (
      targetUrl.origin === window.location.origin
      && targetUrl.pathname === window.location.pathname
      && targetUrl.search === window.location.search
      && Boolean(targetUrl.hash)
    ) {
      return;
    }

    if (!isInternalSpaUrl(targetUrl)) return;

    event.preventDefault();
    navigateTo(targetUrl.href);
  };

  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
