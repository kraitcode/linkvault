export interface Link {
  id: string;
  url: string;
  title: string;
  description: string;
  collection_id: string | null;
  color: string;
  favorite: boolean;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface Collection {
  id: string;
  name: string;
  icon: string;
  color: string;
  created_at: string;
  count?: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  count?: number;
}

export type Theme = "dark" | "light";
export type ViewMode = "grid" | "list";
export type CardSize = "s" | "m" | "l";
export type SortKey = "newest" | "oldest" | "title" | "domain";

export interface Settings {
  theme: Theme;
  accent: string;
  view_mode: ViewMode;
  card_size: CardSize;
  sort: SortKey;
  sidebar_collapsed: boolean;
}

export interface Snapshot {
  links: Link[];
  collections: Collection[];
  tags: Tag[];
  settings: Settings;
}

/** Раздел, открытый в центральной области. */
export type Section =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "recent" }
  | { kind: "collection"; id: string }
  | { kind: "tag"; name: string }
  | { kind: "settings" };

export type LinkInput = {
  url: string;
  title: string;
  description: string;
  collection_id: string | null;
  color: string;
  favorite: boolean;
  tags: string[];
};

export type TagInput = { name: string; color: string; original: string | null };
