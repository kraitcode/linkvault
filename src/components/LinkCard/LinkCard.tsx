import { useState } from "react";
import {
  ArrowUpRight,
  Copy,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import type { Link } from "../../types";
import { getDomain } from "../../utils/url";
import { formatDate } from "../../utils/format";
import { Favicon } from "../ui/Favicon";
import { MenuItem, MenuLabel, MenuSeparator } from "../ui/ContextMenu";

export type CardSize = "s" | "m" | "l";

interface LinkCardProps {
  link: Link;
  size: CardSize;
  onOpen: (link: Link) => void;
  onEdit: (link: Link) => void;
  onDelete: (link: Link) => void;
  onToggleFavorite: (link: Link) => void;
  onCopy: (link: Link) => void;
  onContextMenu: (event: React.MouseEvent, link: Link) => void;
  onDragStart: (event: React.DragEvent, link: Link) => void;
  onDragEnd: () => void;
}

const PARAGRAPH_SIZE: Record<CardSize, string> = { s: "11.5px", m: "12.5px", l: "13px" };

export function LinkCard(props: LinkCardProps) {
  const { link, size } = props;
  const [hovered, setHovered] = useState(false);
  const domain = getDomain(link.url);
  const accent = link.color || "var(--border-strong)";

  return (
    <article
      draggable
      onDragStart={(event) => props.onDragStart(event, link)}
      onDragEnd={props.onDragEnd}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onContextMenu={(event) => props.onContextMenu(event, link)}
      onDoubleClick={() => props.onOpen(link)}
      className="group card-enter relative flex cursor-default flex-col overflow-hidden"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-card)",
        padding: size === "s" ? 12 : 14,
        minHeight: size === "s" ? 96 : size === "l" ? 168 : 132,
        boxShadow: hovered ? "var(--shadow)" : "none",
        transform: hovered ? "translateY(-1px)" : "none",
        transition: "box-shadow 160ms ease, transform 160ms ease, border-color 160ms ease",
        borderColor: hovered ? "var(--border-strong)" : "var(--border)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{ background: `linear-gradient(90deg, ${accent}, transparent 70%)`, opacity: link.color ? 0.9 : 0 }}
      />

      <div className="flex items-start gap-2.5">
        <Favicon url={link.url} size={size === "s" ? 26 : 30} radius={7} />
        <div className="min-w-0 flex-1">
          <a
            href={link.url}
            onClick={(event) => {
              event.preventDefault();
              props.onOpen(link);
            }}
            className="line-clamp-2-text text-[13.5px] font-semibold leading-snug tracking-tight hover:underline"
            style={{ color: "var(--text)", textDecorationColor: "var(--text-faint)" }}
            title={link.title}
          >
            {link.title || domain}
          </a>
          <div className="mt-0.5 flex items-center gap-1 text-[11.5px]" style={{ color: "var(--text-faint)" }}>
            <span className="line-clamp-1-text">{domain}</span>
            <ArrowUpRight size={11} style={{ opacity: hovered ? 1 : 0, transition: "opacity 140ms ease" }} />
          </div>
        </div>
        <div className="flex items-center gap-0.5" style={{ opacity: hovered ? 1 : 0.65, transition: "opacity 140ms ease" }}>
          <button
            className="icon-btn"
            style={{ width: 26, height: 26, color: link.favorite ? "#f5b544" : undefined }}
            onClick={() => props.onToggleFavorite(link)}
            aria-label={link.favorite ? "Убрать из избранного" : "В избранное"}
            title={link.favorite ? "Убрать из избранного" : "В избранное"}
          >
            <Star size={14} fill={link.favorite ? "#f5b544" : "none"} />
          </button>
          <button
            className="icon-btn"
            style={{ width: 26, height: 26 }}
            onClick={(event) => props.onContextMenu(event, link)}
            aria-label="Действия"
            title="Действия"
          >
            <MoreHorizontal size={15} />
          </button>
        </div>
      </div>

      {link.description && size !== "s" && (
        <p
          className="line-clamp-2-text mt-2.5 leading-relaxed"
          style={{ fontSize: PARAGRAPH_SIZE[size], color: "var(--text-muted)" }}
        >
          {link.description}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
        {link.tags.slice(0, size === "s" ? 2 : 3).map((tag) => (
          <span
            key={tag}
            className="rounded-md px-1.5 py-0.5 text-[10.5px] font-medium"
            style={{ background: "var(--surface-hover)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
          >
            {tag}
          </span>
        ))}
        {link.tags.length > (size === "s" ? 2 : 3) && (
          <span className="text-[10.5px]" style={{ color: "var(--text-faint)" }}>
            +{link.tags.length - (size === "s" ? 2 : 3)}
          </span>
        )}
        <span className="ml-auto text-[10.5px]" style={{ color: "var(--text-faint)" }}>
          {formatDate(link.created_at)}
        </span>
      </div>
    </article>
  );
}

export function LinkCardMenu({
  link,
  onOpen,
  onEdit,
  onCopy,
  onToggleFavorite,
  onDelete,
  collectionItems,
}: {
  link: Link;
  onOpen: () => void;
  onEdit: () => void;
  onCopy: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
  collectionItems: React.ReactNode;
}) {
  return (
    <>
      <MenuItem icon={<ArrowUpRight size={14} />} onClick={onOpen}>
        Открыть ссылку
      </MenuItem>
      <MenuItem icon={<Pencil size={14} />} onClick={onEdit}>
        Редактировать
      </MenuItem>
      <MenuItem icon={<Copy size={14} />} onClick={onCopy}>
        Копировать URL
      </MenuItem>
      <MenuSeparator />
      <MenuLabel>
        <span className="inline-flex items-center gap-1.5">
          <FolderInput size={11} /> Переместить в коллекцию
        </span>
      </MenuLabel>
      {collectionItems}
      <MenuSeparator />
      <MenuItem icon={<Star size={14} />} onClick={onToggleFavorite}>
        {link.favorite ? "Убрать из избранного" : "В избранное"}
      </MenuItem>
      <MenuItem icon={<Trash2 size={14} />} onClick={onDelete} danger>
        Удалить
      </MenuItem>
    </>
  );
}
