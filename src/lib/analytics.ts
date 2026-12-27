export const CONSENT_STORAGE_KEY = "cookie-consent";

export type ConsentChoice = "accepted" | "rejected";

function isConsentChoice(value: string | null | undefined): value is ConsentChoice {
  return value === "accepted" || value === "rejected";
}

let storageWriteFailed = false;

export function getStoredConsent(): ConsentChoice | null {
  if (!storageWriteFailed) {
    try {
      const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (isConsentChoice(stored)) return stored;
    } catch {
      // Fall back to document dataset
    }
  }
  // Falls back to the <html> attribute when storage is blocked, empty, or failed on write
  // (QuotaExceededError). "pending" is not a ConsentChoice and maps to null.
  const fallback = document.documentElement.dataset.cookieConsent;
  return isConsentChoice(fallback) ? fallback : null;
}

export function setStoredConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    storageWriteFailed = false;
  } catch {
    // localStorage may be blocked or full in strict privacy modes
    storageWriteFailed = true;
  }
  document.documentElement.dataset.cookieConsent = choice;
}

// Compares the host instead of import.meta.env.PROD because `astro preview` serves
// a production build on localhost.
function isProductionHost(): boolean {
  return window.location.hostname === new URL(import.meta.env.SITE).hostname;
}

export function loadGa4(measurementId: string): void {
  if (!isProductionHost()) return;

  const disableKey = `ga-disable-${measurementId}` as const;
  window[disableKey] = false;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function gtag(..._args: unknown[]) {
      // GA4 gtag.js expects an Arguments object in dataLayer, not a plain array.
      window.dataLayer!.push(arguments);
    };
  }

  if (window.gaInitialized) return;
  window.gaInitialized = true;

  window.gtag("js", new Date());
  window.gtag("config", measurementId, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

export function trackPageView(measurementId: string): void {
  const disableKey = `ga-disable-${measurementId}` as const;
  if (getStoredConsent() !== "accepted" || window[disableKey] === true || !window.gtag) {
    return;
  }

  window.gtag("event", "page_view", {
    page_location: window.location.href,
    page_path: window.location.pathname + window.location.search,
    page_title: document.title,
  });
}

function expireCookie(name: string): void {
  const host = window.location.hostname;
  const parts = host.split(".");
  const domains = new Set<string>([""]);

  if (host && host !== "localhost" && !/^\d+(\.\d+){3}$/.test(host)) {
    domains.add(`.${host}`);
    if (parts.length > 2) {
      domains.add(`.${parts.slice(-2).join(".")}`);
    }
  }

  for (const domain of domains) {
    const domainAttr = domain ? `; domain=${domain}` : "";
    document.cookie = `${name}=; Max-Age=0; path=/${domainAttr}`;
  }
}

export function disableGa4(measurementId: string): void {
  const disableKey = `ga-disable-${measurementId}` as const;
  window[disableKey] = true;

  if (!document.cookie) return;
  for (const entry of document.cookie.split(";")) {
    const name = entry.split("=")[0]?.trim();
    if (name && (name === "_ga" || name.startsWith("_ga_"))) {
      expireCookie(name);
    }
  }
}
