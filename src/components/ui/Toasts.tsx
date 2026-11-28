import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useStore, type ToastKind } from "../../store/useStore";

const ICONS: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const COLORS: Record<ToastKind, string> = {
  success: "#22c55e",
  error: "#f87171",
  info: "#8b90a0",
};

export function Toasts() {
  const toasts = useStore((state) => state.toasts);
  const dismiss = useStore((state) => state.dismiss);

  useEffect(() => {
    if (toasts.length === 0) return;
    const last = toasts[toasts.length - 1];
    const timer = setTimeout(() => dismiss(last.id), 2600);
    return () => clearTimeout(timer);
  }, [toasts, dismiss]);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[290px] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.kind];
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl px-3 py-2.5 anim-slide"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-strong)", boxShadow: "var(--shadow-lg)" }}
          >
            <Icon size={15} style={{ color: COLORS[toast.kind], marginTop: 1, flexShrink: 0 }} />
            <span className="flex-1 text-[12.5px] leading-snug">{toast.message}</span>
            <button className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => dismiss(toast.id)} aria-label="Закрыть">
              <X size={11} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
