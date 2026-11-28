/**
 * Нормализация и разбор URL. Никаких сетевых запросов: работает офлайн.
 */

/** Приводит ввод к абсолютному http(s) URL или возвращает null. */
export function normalizeUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Название сайта из домена: "news.ycombinator.com" -> "Ycombinator". */
export function titleFromDomain(url: string): string {
  const host = getDomain(url);
  if (!host) return "";
  const parts = host.split(".");
  const base = parts.length > 1 ? parts[parts.length - 2] : parts[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/** Буква-заглушка на случай, если favicon не загрузился. */
export function initialFor(url: string): string {
  return (getDomain(url) || "?").charAt(0).toUpperCase();
}

/** Детерминированный цвет домена — для заглушки favicon. */
export function colorForUrl(url: string): string {
  const palette = ["#6366f1", "#3b82f6", "#14b8a6", "#22c55e", "#eab308", "#f97316", "#ec4899", "#a855f7"];
  return palette[hashString(getDomain(url) || url) % palette.length];
}

/** Favicon берём через сервис Google. Без интернета картинка не загрузится — карточка покажет букву. */
export function faviconUrl(url: string): string {
  const domain = getDomain(url);
  if (!domain) return "";
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}
