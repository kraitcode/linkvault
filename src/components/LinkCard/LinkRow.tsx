import { MoreHorizontal, Star } from "lucide-react";
import type { Link } from "../../types";
import { getDomain } from "../../utils/url";
import { formatDate } from "../../utils/format";
import { Favicon } from "../ui/Favicon";

interface LinkRowProps {
  link: Link;
  onOpen: (link: Link) => void;
  onToggleFavorite: (link: Link) => void;
  onContextMenu: (event: React.MouseEvent, link: Link) => void;
  onDragStart: (event: React.DragEvent, link: Link) => void;
  onDragEnd: () => void;
  collectionName?: string;
}

export function LinkRow(props: LinkRowProps) {
  const { link } = props;

  return (
    <div
      draggable
      onDragStart={(event) => props.onDragStart(event, link)}
      onDragEnd={props.onDragEnd}
      onContextMenu={(event) => props.onContextMenu(event, link)}
      onDoubleClick={() => props.onOpen(link)}
      className="group flex items-center gap-3 px-3 py-2"
      style={{ borderRadius: 10, transition: "background 130ms ease" }}
      onMouseEnter={(event) => (event.currentTarget.style.background = "var(--surface)")}
      onMouseLeave={(event) => (event.currentTarget.style.background = "transparent")}
    >
      <Favicon url={link.url} size={26} radius={7} />
      <button className="min-w-0 flex-1 text-left" onClick={() => props.onOpen(link)}>
        <div className="line-clamp-1-text text-[13px] font-medium" style={{ color: "var(--text)" }}>
          {link.title || getDomain(link.url)}
        </div>
        <div className="line-clamp-1-text text-[11.5px]" style={{ color: "var(--text-faint)" }}>
          {getDomain(link.url)}
          {link.description ? ` · ${link.description}` : ""}
        </div>
      </button>
      <div className="hidden items-center gap-1 md:flex">
        {link.tags.slice(0, 2).map((tag) => (
          <span
            key={tag}
            className="rounded-md px-1.5 py-0.5 text-[10.5px]"
            style={{ background: "var(--surface-hover)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
          >
            {tag}
          </span>
        ))}
      </div>
      {props.collectionName && (
        <span className="hidden shrink-0 text-[11px] lg:block" style={{ color: "var(--text-faint)" }}>
          {props.collectionName}
        </span>
      )}
      <span className="w-20 shrink-0 text-right text-[11px]" style={{ color: "var(--text-faint)" }}>
        {formatDate(link.created_at)}
      </span>
      <div className="flex items-center gap-0.5" style={{ opacity: 1 }}>
        <button
          className="icon-btn"
          style={{ width: 26, height: 26, color: link.favorite ? "#f5b544" : undefined }}
          onClick={() => props.onToggleFavorite(link)}
          aria-label={link.favorite ? "Убрать из избранного" : "В избранное"}
        >
          <Star size={14} fill={link.favorite ? "#f5b544" : "none"} />
        </button>
        <button
          className="icon-btn"
          style={{ width: 26, height: 26 }}
          onClick={(event) => props.onContextMenu(event, link)}
          aria-label="Действия"
        >
          <MoreHorizontal size={15} />
        </button>
      </div>
    </div>
  );
}
