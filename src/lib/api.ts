/**
 * Связь с нативным слоем (Rust). В браузере (vite dev без Tauri) работают
 * те же функции через localStorage, чтобы интерфейс можно было отлаживать.
 * Каноничное хранилище — SQLite в каталоге данных приложения.
 */
import { invoke } from "@tauri-apps/api/core";
import type { Link, LinkInput, Snapshot, Settings, TagInput } from "../types";
import type { Backup } from "../utils/backup";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const FALLBACK_KEY = "linkvault:fallback";

function loadFallback(): Snapshot {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) return JSON.parse(raw) as Snapshot;
  } catch {
    /* повреждённый кэш просто пересоздаём */
  }
  return emptySnapshot();
}

function emptySnapshot(): Snapshot {
  return {
    links: [],
    collections: [],
    tags: [],
    settings: { theme: "dark", accent: "#6366f1", view_mode: "grid", card_size: "m", sort: "newest", sidebar_collapsed: false },
  };
}

let fallback: Snapshot = loadFallback();

function saveFallback(next: Snapshot): Snapshot {
  fallback = next;
  localStorage.setItem(FALLBACK_KEY, JSON.stringify(next));
  return next;
}

function uid(): string {
  return crypto.randomUUID();
}

export const api = {
  snapshot: (): Promise<Snapshot> =>
    isTauri ? invoke<Snapshot>("get_snapshot") : Promise.resolve(fallback),

  createLink: (input: LinkInput): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("create_link", { input });
    const now = new Date().toISOString();
    const link: Link = { ...input, id: uid(), created_at: now, updated_at: now };
    fallback.tags = withTags(fallback.tags, input.tags, "#64748b");
    fallback.links = [link, ...fallback.links];
    return Promise.resolve(saveFallback(fallback));
  },

  updateLink: (id: string, input: LinkInput): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("update_link", { id, input });
    fallback.tags = withTags(fallback.tags, input.tags, "#64748b");
    fallback.links = fallback.links.map((l) =>
      l.id === id ? { ...l, ...input, updated_at: new Date().toISOString() } : l,
    );
    return Promise.resolve(saveFallback(fallback));
  },

  deleteLink: (id: string): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("delete_link", { id });
    fallback.links = fallback.links.filter((l) => l.id !== id);
    return Promise.resolve(saveFallback(fallback));
  },

  toggleFavorite: (id: string): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("toggle_favorite", { id });
    fallback.links = fallback.links.map((l) => (l.id === id ? { ...l, favorite: !l.favorite } : l));
    return Promise.resolve(saveFallback(fallback));
  },

  moveLinks: (ids: string[], collectionId: string | null): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("move_links", { ids, collectionId });
    const now = new Date().toISOString();
    fallback.links = fallback.links.map((l) =>
      ids.includes(l.id) ? { ...l, collection_id: collectionId, updated_at: now } : l,
    );
    return Promise.resolve(saveFallback(fallback));
  },

  saveCollection: (input: { id: string | null; name: string; icon: string; color: string }): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("save_collection", { input });
    if (input.id) {
      fallback.collections = fallback.collections.map((c) =>
        c.id === input.id ? { ...c, name: input.name, icon: input.icon, color: input.color } : c,
      );
    } else {
      fallback.collections = [...fallback.collections, { ...input, id: uid(), created_at: new Date().toISOString() }];
    }
    return Promise.resolve(saveFallback(fallback));
  },

  deleteCollection: (id: string): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("delete_collection", { id });
    fallback.collections = fallback.collections.filter((c) => c.id !== id);
    fallback.links = fallback.links.map((l) => (l.collection_id === id ? { ...l, collection_id: null } : l));
    return Promise.resolve(saveFallback(fallback));
  },

  saveTag: (input: TagInput): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("save_tag", { input });
    if (input.original) {
      fallback.tags = fallback.tags.map((t) => (t.name === input.original ? { name: input.name, color: input.color, id: t.id } : t));
      fallback.links = fallback.links.map((l) => ({
        ...l,
        tags: l.tags.map((t) => (t === input.original ? input.name : t)),
      }));
    } else {
      fallback.tags = withTags(fallback.tags, [input.name], input.color);
    }
    return Promise.resolve(saveFallback(fallback));
  },

  deleteTag: (name: string): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("delete_tag", { name });
    fallback.tags = fallback.tags.filter((t) => t.name !== name);
    fallback.links = fallback.links.map((l) => ({ ...l, tags: l.tags.filter((t) => t !== name) }));
    return Promise.resolve(saveFallback(fallback));
  },

  saveSettings: (settings: Settings): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("save_settings", { settings });
    fallback.settings = settings;
    return Promise.resolve(saveFallback(fallback));
  },

  importBackup: (backup: Backup): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("import_backup", { backup });
    return Promise.resolve(saveFallback(backup.data));
  },

  reset: (): Promise<Snapshot> => {
    if (isTauri) return invoke<Snapshot>("reset_data");
    localStorage.removeItem(FALLBACK_KEY);
    fallback = emptySnapshot();
    return Promise.resolve(saveFallback(fallback));
  },

  dataPath: (): Promise<string> => (isTauri ? invoke<string>("data_path") : Promise.resolve("localStorage (браузер)")),
};

/** Добавляет недостающие теги, сохраняя уникальность имён. */
function withTags(tags: Snapshot["tags"], names: string[], color: string): Snapshot["tags"] {
  const known = new Set(tags.map((t) => t.name));
  const added = names.filter((n) => !known.has(n) && known.add(n)).map((name) => ({ id: uid(), name, color }));
  return [...tags, ...added];
}
