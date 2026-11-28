import { useState } from "react";
import { LayoutGrid, Link2, List, Plus, SearchX, Star } from "lucide-react";
import type { Link } from "../../types";
import { useStore } from "../../store/useStore";
import { useSectionInfo, useVisibleLinks } from "../../hooks/useLinks";
import { LinkCard, LinkCardMenu } from "../../components/LinkCard/LinkCard";
import { LinkRow } from "../../components/LinkCard/LinkRow";
import { ContextMenu, MenuItem } from "../../components/ui/ContextMenu";
import { VirtualList } from "../../components/ui/VirtualList";

interface LinksPageProps {
  onAdd: () => void;
  onEdit: (link: Link) => void;
  onDelete: (link: Link) => void;
  onOpen: (link: Link) => void;
  onCopy: (link: Link) => void;
}

const COLUMN_WIDTH: Record<"s" | "m" | "l", number> = { s: 230, m: 290, l: 360 };
const ROW_HEIGHT: Record<"s" | "m" | "l", number> = { s: 118, m: 154, l: 190 };

export function LinksPage({ onAdd, onEdit, onDelete, onOpen, onCopy }: LinksPageProps) {
  const { viewMode, setViewMode, settings, section, query, favoriteOnly, setFavoriteOnly, toggleFavorite, collections, setSection } =
    useStore();
  const visible = useVisibleLinks();
  const info = useSectionInfo();
  const [menu, setMenu] = useState<{ x: number; y: number; link: Link } | null>(null);

  const openMenu = (event: React.MouseEvent, link: Link) => {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ x: event.clientX, y: event.clientY, link });
  };

  const startDrag = (event: React.DragEvent, link: Link) => {
    event.dataTransfer.setData("text/linkvault-ids", link.id);
    event.dataTransfer.setData("text/plain", link.url);
    event.dataTransfer.effectAllowed = "move";
    // Небольшая задержка, чтобы браузер успел снять снимок карточки.
    requestAnimationFrame(() => useStore.getState().setDragging(link.id));
  };

  const endDrag = () => useStore.getState().setDragging(null);

  const cardProps = {
    onOpen,
    onEdit,
    onDelete,
    onToggleFavorite: (link: Link) => {
      void toggleFavorite(link.id);
    },
    onCopy,
    onContextMenu: openMenu,
    onDragStart: startDrag,
    onDragEnd: endDrag,
  };

  const collectionOf = (id: string | null) => collections.find((c) => c.id === id)?.name;

  const empty = visible.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col" onClick={() => setMenu(null)}>
      <div className="flex items-end justify-between gap-4 px-6 pb-3 pt-5">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">{info.title}</h1>
          <p className="mt-0.5 text-[12.5px] muted">
            {empty ? info.subtitle : `${info.subtitle} · найдено ${visible.length}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            className={`btn ${favoriteOnly ? "btn-primary" : ""}`}
            onClick={() => setFavoriteOnly(!favoriteOnly)}
            title="Показывать только избранное"
          >
            <Star size={13} fill={favoriteOnly ? "#fff" : "none"} />
            Избранное
          </button>
          <div className="flex items-center rounded-lg p-0.5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            {(["grid", "list"] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  className="rounded-md px-2 py-1"
                  style={{
                    background: active ? "var(--bg-elevated)" : "transparent",
                    boxShadow: active ? "var(--shadow)" : "none",
                    color: active ? "var(--text)" : "var(--text-muted)",
                  }}
                  onClick={() => setViewMode(mode)}
                  title={mode === "grid" ? "Сетка" : "Список"}
                  aria-label={mode === "grid" ? "Сетка" : "Список"}
                >
                  {mode === "grid" ? <LayoutGrid size={14} /> : <List size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        {empty ? (
          <EmptyState query={query} onAdd={onAdd} onResetSearch={() => useStore.getState().setQuery("")} />
        ) : viewMode === "grid" ? (
          <div
            className="grid gap-2.5"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${COLUMN_WIDTH[settings.card_size]}px, 1fr))` }}
          >
            {visible.map((link) => (
              <div key={link.id} style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${ROW_HEIGHT[settings.card_size]}px` }}>
                <LinkCard link={link} size={settings.card_size} {...cardProps} />
              </div>
            ))}
          </div>
        ) : (
          <VirtualList items={visible} itemHeight={56} renderItem={(link) => (
            <LinkRow
              link={link}
              collectionName={section.kind === "all" || section.kind === "recent" ? collectionOf(link.collection_id) : undefined}
              {...cardProps}
            />
          )} />
        )}
      </div>

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <LinkCardMenu
            link={menu.link}
            onOpen={() => {
              onOpen(menu.link);
              setMenu(null);
            }}
            onEdit={() => {
              onEdit(menu.link);
              setMenu(null);
            }}
            onCopy={() => {
              onCopy(menu.link);
              setMenu(null);
            }}
            onToggleFavorite={() => {
              void toggleFavorite(menu.link.id);
              setMenu(null);
            }}
            onDelete={() => {
              onDelete(menu.link);
              setMenu(null);
            }}
            collectionItems={
              <>
                <MenuItem
                  onClick={() => {
                    useStore.getState().moveLinks([menu.link.id], null);
                    setMenu(null);
                  }}
                  disabled={menu.link.collection_id === null}
                >
                  Без коллекции
                </MenuItem>
                {collections.map((collection) => (
                  <MenuItem
                    key={collection.id}
                    onClick={() => {
                      useStore.getState().moveLinks([menu.link.id], collection.id);
                      setMenu(null);
                    }}
                    disabled={menu.link.collection_id === collection.id}
                  >
                    {collection.name}
                  </MenuItem>
                ))}
                {collections.length === 0 && (
                  <MenuItem onClick={() => { setSection({ kind: "all" }); setMenu(null); }} disabled>
                    Сначала создайте коллекцию
                  </MenuItem>
                )}
              </>
            }
          />
        </ContextMenu>
      )}
    </div>
  );
}

function EmptyState({ query, onAdd, onResetSearch }: { query: string; onAdd: () => void; onResetSearch: () => void }) {
  if (query) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center anim-fade">
        <SearchX size={30} style={{ color: "var(--text-faint)" }} />
        <p className="mt-3 text-[14px] font-medium">Ничего не найдено</p>
        <p className="mt-1 max-w-[320px] text-[12.5px] muted">
          По запросу «{query}» нет совпадений. Попробуйте другое слово или очистите поиск.
        </p>
        <button className="btn mt-4" onClick={onResetSearch}>
          Очистить поиск
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center anim-fade">
      <div
        className="flex items-center justify-center rounded-2xl"
        style={{ width: 52, height: 52, background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <Link2 size={22} style={{ color: "var(--text-faint)" }} />
      </div>
      <p className="mt-4 text-[14px] font-medium">Здесь пока пусто</p>
      <p className="mt-1 max-w-[340px] text-[12.5px] muted">
        Сохраняйте статьи, инструменты и вдохновение — LinkVault превратит их в аккуратную библиотеку.
      </p>
      <button className="btn btn-primary mt-4" onClick={onAdd}>
        <Plus size={14} /> Добавить первую ссылку
      </button>
    </div>
  );
}
