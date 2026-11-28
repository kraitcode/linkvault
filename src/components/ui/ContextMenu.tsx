import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  children: ReactNode;
}

/** Меню, которое не вылезает за края окна. */
export function ContextMenu({ x, y, onClose, children }: ContextMenuProps) {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("wheel", close, { passive: true });
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("wheel", close);
    };
  }, [onClose]);

  const width = 232;
  const height = 300;
  const left = Math.min(x, window.innerWidth - width - 8);
  const top = Math.min(y, window.innerHeight - height - 8);

  return createPortal(
    <div
      className="fixed z-[60] w-[232px] anim-pop overflow-hidden rounded-xl p-1"
      style={{ left, top, background: "var(--bg-elevated)", border: "1px solid var(--border-strong)", boxShadow: "var(--shadow-lg)" }}
      onMouseDown={(event) => event.stopPropagation()}
      role="menu"
    >
      {children}
    </div>,
    document.body,
  );
}

export function MenuItem({
  onClick,
  icon,
  children,
  danger,
  disabled,
}: {
  onClick: () => void;
  icon?: ReactNode;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[13px] disabled:opacity-40"
      style={{ color: danger ? "#f87171" : "var(--text)" }}
      onMouseEnter={(event) => (event.currentTarget.style.background = "var(--surface-hover)")}
      onMouseLeave={(event) => (event.currentTarget.style.background = "transparent")}
      onClick={onClick}
      disabled={disabled}
      role="menuitem"
    >
      <span className="flex w-4 justify-center" style={{ color: danger ? "#f87171" : "var(--text-muted)" }}>
        {icon}
      </span>
      {children}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="my-1 h-px" style={{ background: "var(--border)" }} />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider faint">{children}</div>;
}
