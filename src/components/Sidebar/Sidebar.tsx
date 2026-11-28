import { useMemo, useState } from "react";
import {
  ChevronsLeft,
  ChevronsRight,
  Clock3,
  FolderPlus,
  Hash,
  LayoutGrid,
  Pencil,
  Settings,
  Star,
  Tags,
  Trash2,
} from "lucide-react";
import { useStore } from "../../store/useStore";
import { iconFor } from "../icons";
import type { Collection, Section } from "../../types";

interface SidebarProps {
  onAddCollection: () => void;
  onEditCollection: (collection: Collection) => void;
  onDeleteCollection: (collection: Collection) => void;
  draggedOver: string | null;
  setDraggedOver: (id: string | null) => void;
}

/** Один пункт навигации; коллекции и «Все ссылки» умеют принимать перетаскиваемые ссылки. */
function NavRow({
  active,
  label,
  icon,
  badge,
  collapsed,
  dropCollection,
  draggedOver,
  setDraggedOver,
  onClick,
  trailing,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  collapsed: boolean;
  dropCollection?: string | null;
  draggedOver: string | null;
  setDraggedOver: (id: string | null) => void;
  onClick: () => void;
  trailing?: React.ReactNode;
}) {
  const dragging = useStore((state) => state.dragging);
  const droppable = dropCollection !== undefined && dragging !== null;

  const colors = {
    background: active ? "color-mix(in oklab, var(--accent) 14%, transparent)" : "transparent",
    color: active ? "var(--text)" : "var(--text-muted)",
  };

  return (
    <div className="group/item relative">
      <button
        onClick={onClick}
        onDragOver={(event) => {
          if (!droppable) return;
          event.preventDefault();
          setDraggedOver(dropCollection ?? null);
        }}
        onDragLeave={() => droppable && setDraggedOver(null)}
        onDrop={(event) => {
          if (!droppable) return;
          event.preventDefault();
          const ids = event.dataTransfer.getData("text/linkvault-ids").split(",").filter(Boolean);
          setDraggedOver(null);
          if (ids.length) void useStore.getState().moveLinks(ids, dropCollection ?? null);
        }}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-[7px] text-left text-[13px] ${
          droppable && draggedOver === (dropCollection ?? null) ? "drag-over" : ""
        }`}
        style={{ ...colors, fontWeight: active ? 560 : 450 }}
        onMouseEnter={(event) => {
          if (!active) event.currentTarget.style.background = "var(--surface-hover)";
        }}
        onMouseLeave={(event) => {
          if (!active) event.currentTarget.style.background = "transparent";
        }}
        title={collapsed ? label : undefined}
      >
        <span className="flex w-4 shrink-0 justify-center" style={{ color: active ? "var(--accent)" : undefined }}>
          {icon}
        </span>
        {!collapsed && <span className="line-clamp-1-text flex-1">{label}</span>}
        {!collapsed && badge !== undefined && badge > 0 && (
          <span className={`text-[11px] tabular-nums ${trailing ? "group-hover/item:invisible" : ""}`} style={{ color: "var(--text-faint)" }}>
            {badge}
          </span>
        )}
      </button>
      {!collapsed && trailing && (
        <div className="invisible absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5 group-hover/item:visible">
          {trailing}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ onAddCollection, onEditCollection, onDeleteCollection, draggedOver, setDraggedOver }: SidebarProps) {
  const { section, setSection, links, collections, tags, settings, saveSettings } = useStore();
  const [tagsOpen, setTagsOpen] = useState(true);
  const collapsed = settings.sidebar_collapsed;

  const counts = useMemo(() => {
    const byCollection = new Map<string, number>();
    const byTag = new Map<string, number>();
    let favorites = 0;
    for (const link of links) {
      if (link.favorite) favorites++;
      if (link.collection_id) byCollection.set(link.collection_id, (byCollection.get(link.collection_id) ?? 0) + 1);
      for (const tag of link.tags) byTag.set(tag, (byTag.get(tag) ?? 0) + 1);
    }
    return { byCollection, byTag, favorites };
  }, [links]);

  const active = (kind: Section["kind"], id?: string, name?: string) =>
    section.kind === kind &&
    (kind !== "collection" || (section.kind === "collection" && section.id === id)) &&
    (kind !== "tag" || (section.kind === "tag" && section.name === name));

  const common = { collapsed, draggedOver, setDraggedOver };

  return (
    <aside
      className="flex h-full shrink-0 flex-col"
      style={{
        width: collapsed ? 62 : 234,
        background: "var(--bg-panel)",
        borderRight: "1px solid var(--border)",
        transition: "width 180ms cubic-bezier(0.2,0.8,0.2,1)",
      }}
    >
      <div className="flex items-center gap-2.5 px-3.5 pt-4 pb-3" style={{ minHeight: 58 }}>
        <div
          className="flex shrink-0 items-center justify-center rounded-[10px]"
          style={{ width: 30, height: 30, background: "var(--accent)", boxShadow: "0 6px 18px -8px var(--accent)" }}
        >
          <LayoutGrid size={16} color="#fff" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-[13.5px] font-semibold tracking-tight">LinkVault</div>
            <div className="text-[10.5px]" style={{ color: "var(--text-faint)" }}>
              личная библиотека
            </div>
          </div>
        )}
      </div>

      <nav className="flex flex-col gap-0.5 px-2">
        <NavRow
          {...common}
          active={active("all")}
          label="Все ссылки"
          icon={<LayoutGrid size={15} />}
          badge={links.length}
          dropCollection={null}
          onClick={() => setSection({ kind: "all" })}
        />
        <NavRow
          {...common}
          active={active("favorites")}
          label="Избранное"
          icon={<Star size={15} />}
          badge={counts.favorites}
          onClick={() => setSection({ kind: "favorites" })}
        />
        <NavRow
          {...common}
          active={active("recent")}
          label="Недавние"
          icon={<Clock3 size={15} />}
          badge={Math.min(links.length, 30)}
          onClick={() => setSection({ kind: "recent" })}
        />
      </nav>

      <div className="mt-4 flex items-center justify-between px-3.5 pb-1.5">
        {!collapsed && (
          <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-faint)" }}>
            Коллекции
          </span>
        )}
        <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={onAddCollection} title="Новая коллекция">
          <FolderPlus size={14} />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-2">
        {collections.length === 0 && !collapsed && (
          <button
            onClick={onAddCollection}
            className="rounded-lg px-2.5 py-3 text-left text-[11.5px] leading-relaxed"
            style={{ color: "var(--text-faint)", border: "1px dashed var(--border)" }}
          >
            Создайте первую коллекцию, чтобы разложить ссылки по полкам.
          </button>
        )}
        {collections.map((collection) => {
          const Icon = iconFor(collection.icon);
          return (
            <NavRow
              {...common}
              key={collection.id}
              active={active("collection", collection.id)}
              label={collection.name}
              icon={<Icon size={15} style={{ color: collection.color || undefined }} />}
              badge={counts.byCollection.get(collection.id) ?? 0}
              dropCollection={collection.id}
              onClick={() => setSection({ kind: "collection", id: collection.id })}
              trailing={
                <>
                  <button className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => onEditCollection(collection)} title="Изменить">
                    <Pencil size={12} />
                  </button>
                  <button
                    className="icon-btn"
                    style={{ width: 22, height: 22, color: "#f87171" }}
                    onClick={() => onDeleteCollection(collection)}
                    title="Удалить"
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              }
            />
          );
        })}

        {tags.length > 0 && (
          <div className="mt-3">
            <button className="flex w-full items-center gap-2 px-2.5 pb-1 text-left" onClick={() => setTagsOpen((open) => !open)}>
              {!collapsed && (
                <span className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-faint)" }}>
                  Теги
                </span>
              )}
              <Tags size={12} style={{ color: "var(--text-faint)", marginLeft: collapsed ? 0 : "auto" }} />
            </button>
            {(tagsOpen || collapsed) &&
              tags.slice(0, 200).map((tag) => (
                <NavRow
                  {...common}
                  key={tag.name}
                  active={active("tag", undefined, tag.name)}
                  label={tag.name}
                  icon={<Hash size={13} style={{ color: tag.color || undefined }} />}
                  badge={counts.byTag.get(tag.name) ?? 0}
                  onClick={() => setSection({ kind: "tag", name: tag.name })}
                />
              ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 px-2 py-2" style={{ borderTop: "1px solid var(--border)" }}>
        <div className="flex-1">
          <NavRow
            {...common}
            active={section.kind === "settings"}
            label="Настройки"
            icon={<Settings size={15} />}
            onClick={() => setSection({ kind: "settings" })}
          />
        </div>
        <button
          className="icon-btn"
          onClick={() => saveSettings({ sidebar_collapsed: !collapsed })}
          title={collapsed ? "Развернуть панель" : "Свернуть панель"}
        >
          {collapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
        </button>
      </div>
    </aside>
  );
}
