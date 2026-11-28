import { create } from "zustand";
import type { Collection, Link, LinkInput, Section, Settings, Snapshot, TagInput } from "../types";
import { api } from "../lib/api";

export type ToastKind = "success" | "error" | "info";
export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface Store {
  links: Link[];
  collections: Collection[];
  tags: Snapshot["tags"];
  settings: Settings;
  ready: boolean;
  section: Section;
  query: string;
  favoriteOnly: boolean;
  viewMode: "grid" | "list";
  toasts: Toast[];
  /** id ссылок, которые сейчас подсвечены после drag-and-drop. */
  dragging: string | null;

  load: () => Promise<void>;
  setSection: (section: Section) => void;
  setQuery: (query: string) => void;
  setFavoriteOnly: (value: boolean) => void;
  setViewMode: (mode: "grid" | "list") => void;
  setDragging: (id: string | null) => void;

  notify: (message: string, kind?: ToastKind) => void;
  dismiss: (id: number) => void;

  createLink: (input: LinkInput) => Promise<void>;
  updateLink: (id: string, input: LinkInput) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  moveLinks: (ids: string[], collectionId: string | null) => Promise<void>;
  saveCollection: (input: { id: string | null; name: string; icon: string; color: string }) => Promise<string | null>;
  deleteCollection: (id: string) => Promise<void>;
  saveTag: (input: TagInput) => Promise<void>;
  deleteTag: (name: string) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  importBackup: (snapshot: Snapshot) => Promise<void>;
  reset: () => Promise<void>;
}

let toastId = 0;

function applySnapshot(set: (partial: Partial<Store>) => void, snapshot: Snapshot) {
  set({ links: snapshot.links, collections: snapshot.collections, tags: snapshot.tags, settings: snapshot.settings });
}

/** Каждое действие сохраняет результат в хранилище и только потом обновляет UI. */
async function run(
  action: () => Promise<Snapshot>,
  onDone: (snapshot: Snapshot) => void,
  fail: (message: string) => void,
): Promise<void> {
  try {
    onDone(await action());
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

export const useStore = create<Store>((set, get) => ({
  links: [],
  collections: [],
  tags: [],
  settings: { theme: "dark", accent: "#6366f1", view_mode: "grid", card_size: "m", sort: "newest", sidebar_collapsed: false },
  ready: false,
  section: { kind: "all" },
  query: "",
  favoriteOnly: false,
  viewMode: "grid",
  toasts: [],
  dragging: null,

  load: async () => {
    const snapshot = await api.snapshot();
    set({
      links: snapshot.links,
      collections: snapshot.collections,
      tags: snapshot.tags,
      settings: snapshot.settings,
      viewMode: snapshot.settings.view_mode,
      ready: true,
    });
  },

  setSection: (section) => set({ section }),
  setQuery: (query) => set({ query }),
  setFavoriteOnly: (favoriteOnly) => set({ favoriteOnly }),
  setViewMode: (viewMode) => set({ viewMode }),
  setDragging: (dragging) => set({ dragging }),

  notify: (message, kind = "info") =>
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id: ++toastId, kind, message }] })),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  createLink: (input) =>
    run(
      () => api.createLink(input),
      (snapshot) => {
        applySnapshot(set, snapshot);
        get().notify("Ссылка добавлена", "success");
      },
      () => get().notify("Не удалось сохранить ссылку", "error"),
    ),

  updateLink: (id, input) =>
    run(
      () => api.updateLink(id, input),
      (snapshot) => {
        applySnapshot(set, snapshot);
        get().notify("Изменения сохранены", "success");
      },
      () => get().notify("Не удалось сохранить изменения", "error"),
    ),

  deleteLink: (id) =>
    run(
      () => api.deleteLink(id),
      (snapshot) => {
        applySnapshot(set, snapshot);
        get().notify("Ссылка удалена", "info");
      },
      () => get().notify("Не удалось удалить ссылку", "error"),
    ),

  toggleFavorite: (id) =>
    run(
      () => api.toggleFavorite(id),
      (snapshot) => applySnapshot(set, snapshot),
      () => get().notify("Не удалось изменить избранное", "error"),
    ),

  moveLinks: (ids, collectionId) =>
    run(
      () => api.moveLinks(ids, collectionId),
      (snapshot) => {
        applySnapshot(set, snapshot);
        get().notify(ids.length > 1 ? `Перемещено ссылок: ${ids.length}` : "Ссылка перемещена", "success");
      },
      () => get().notify("Не удалось переместить ссылки", "error"),
    ),

  saveCollection: async (input) => {
    try {
      const snapshot = await api.saveCollection(input);
      applySnapshot(set, snapshot);
      get().notify(input.id ? "Коллекция обновлена" : "Коллекция создана", "success");
      return input.id ?? (snapshot.collections.at(-1)?.id ?? null);
    } catch {
      get().notify("Не удалось сохранить коллекцию", "error");
      return null;
    }
  },

  deleteCollection: (id) =>
    run(
      () => api.deleteCollection(id),
      (snapshot) => {
        applySnapshot(set, snapshot);
        if (get().section.kind === "collection" && (get().section as { id: string }).id === id) {
          set({ section: { kind: "all" } });
        }
        get().notify("Коллекция удалена, ссылки сохранены", "info");
      },
      () => get().notify("Не удалось удалить коллекцию", "error"),
    ),

  saveTag: (input) =>
    run(
      () => api.saveTag(input),
      (snapshot) => {
        applySnapshot(set, snapshot);
        const current = get().section;
        if (input.original && current.kind === "tag" && current.name === input.original) {
          set({ section: { kind: "tag", name: input.name } });
        }
        get().notify("Тег сохранён", "success");
      },
      () => get().notify("Не удалось сохранить тег", "error"),
    ),

  deleteTag: (name) =>
    run(
      () => api.deleteTag(name),
      (snapshot) => {
        applySnapshot(set, snapshot);
        const current = get().section;
        if (current.kind === "tag" && current.name === name) set({ section: { kind: "all" } });
        get().notify("Тег удалён", "info");
      },
      () => get().notify("Не удалось удалить тег", "error"),
    ),

  saveSettings: async (patch) => {
    const previous = get().settings;
    const next = { ...previous, ...patch };
    set({ settings: next });
    if (patch.view_mode) set({ viewMode: patch.view_mode });
    try {
      applySnapshot(set, await api.saveSettings(next));
    } catch {
      set({ settings: previous });
      get().notify("Не удалось сохранить настройки", "error");
    }
  },

  importBackup: async (snapshot) => {
    try {
      const saved = await api.importBackup({
        format: "linkvault-backup",
        version: 1,
        exported_at: new Date().toISOString(),
        data: snapshot,
      });
      applySnapshot(set, saved);
      get().notify("Данные импортированы", "success");
    } catch {
      get().notify("Импорт не удался: хранилище отклонило данные", "error");
    }
  },

  reset: async () => {
    try {
      applySnapshot(set, await api.reset());
      set({ section: { kind: "all" } });
      get().notify("Все данные удалены", "info");
    } catch {
      get().notify("Не удалось очистить данные", "error");
    }
  },
}));
