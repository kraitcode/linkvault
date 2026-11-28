import type { Link, Snapshot } from "../types";
import { getDomain } from "./url";

export const BACKUP_FORMAT = "linkvault-backup";

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: 1;
  exported_at: string;
  data: Snapshot;
}

export interface BackupPreview {
  links: Link[];
  dropped: number;
}

export function buildBackup(data: Snapshot): Backup {
  return { format: BACKUP_FORMAT, version: 1, exported_at: new Date().toISOString(), data };
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/** Разбирает JSON-бэкап. Битые записи отбрасываются, а не роняют импорт. */
export function parseBackup(raw: string): { backup: Backup; dropped: number } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("Файл не похож на JSON");
  }
  const root = json as Partial<Backup>;
  if (!root || root.format !== BACKUP_FORMAT || !root.data) {
    throw new Error("Это не файл резервной копии LinkVault");
  }
  const data = root.data as Partial<Snapshot>;
  let dropped = 0;
  const links: Link[] = [];
  for (const item of Array.isArray(data.links) ? data.links : []) {
    const link = item as Partial<Link>;
    if (!link || typeof link.url !== "string" || !link.url) {
      dropped++;
      continue;
    }
    links.push({
      id: asString(link.id),
      url: link.url,
      title: asString(link.title, getDomain(link.url)),
      description: asString(link.description),
      collection_id: typeof link.collection_id === "string" ? link.collection_id : null,
      color: asString(link.color),
      favorite: Boolean(link.favorite),
      created_at: asString(link.created_at, new Date().toISOString()),
      updated_at: asString(link.updated_at, asString(link.created_at, new Date().toISOString())),
      tags: Array.isArray(link.tags) ? link.tags.filter((t): t is string => typeof t === "string") : [],
    });
  }
  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: 1,
    exported_at: asString(root.exported_at),
    data: {
      links,
      collections: Array.isArray(data.collections) ? data.collections : [],
      tags: Array.isArray(data.tags) ? data.tags : [],
      settings: (data.settings ?? {}) as Snapshot["settings"],
    },
  };
  return { backup, dropped };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Экспорт в формат закладок браузера (Netscape Bookmark File Format). */
export function toBookmarksHtml(links: Link[], collections: { id: string; name: string }[]): string {
  const groups = new Map<string, Link[]>();
  for (const link of links) {
    const key = link.collection_id ?? "";
    groups.set(key, [...(groups.get(key) ?? []), link]);
  }
  const nameOf = (id: string) => collections.find((c) => c.id === id)?.name ?? "Без коллекции";
  const items = (list: Link[]) =>
    list
      .map(
        (l) =>
          `      <DT><A HREF="${escapeHtml(l.url)}" ADD_DATE="${Math.floor(new Date(l.created_at).getTime() / 1000)}">${escapeHtml(l.title || getDomain(l.url))}</A>`,
      )
      .join("\n");

  const sections: string[] = [];
  for (const [key, list] of groups) {
    sections.push(`    <DT><H3>${escapeHtml(nameOf(key))}</H3>\n    <DL><p>\n${items(list)}\n    </DL><p>`);
  }
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>LinkVault</H1>
<DL><p>
${sections.join("\n")}
</DL><p>
`;
}

/**
 * Читает закладки браузера (Chrome/Edge/Firefox/Safari) и превращает их в ссылки.
 * Тег папки сохраняется как коллекция, чтобы после импорта структура не потерялась.
 */
export function parseBookmarksHtml(html: string): BackupPreview {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const anchors = Array.from(doc.querySelectorAll("a[href]"));
  const links: Link[] = [];
  const now = new Date().toISOString();
  for (const anchor of anchors) {
    const url = anchor.getAttribute("href")?.trim() ?? "";
    const protocol = url.split(":")[0]?.toLowerCase();
    if (!protocol || !["http", "https"].includes(protocol)) continue;
    const folder = closestFolder(anchor);
    links.push({
      id: "",
      url,
      title: anchor.textContent?.trim() || getDomain(url),
      description: "",
      collection_id: folder ? `new:${folder}` : null,
      color: "",
      favorite: false,
      created_at: now,
      updated_at: now,
      tags: [],
    });
  }
  return { links, dropped: anchors.length - links.length };
}

/** Папка (H3 + DL), в которой лежит закладка. Вложенность браузерных закладок плоская — берём ближайшую. */
function closestFolder(anchor: Element): string | null {
  let node: Element | null = anchor.parentElement;
  while (node) {
    if (node.tagName === "DL") {
      const previous = node.previousElementSibling;
      if (previous) {
        const heading = previous.tagName === "H3" ? previous : previous.querySelector("h3");
        const name = heading?.textContent?.trim();
        if (name) return name;
      }
    }
    node = node.parentElement;
  }
  return null;
}

/** Скачивает текст как файл через стандартный диалог браузера/вебвью. */
export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
