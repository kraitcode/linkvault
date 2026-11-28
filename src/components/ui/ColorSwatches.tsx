interface ColorSwatchesProps {
  value: string;
  onChange: (color: string) => void;
  colors: { name: string; value: string }[];
  allowNone?: boolean;
  noneLabel?: string;
}

export function ColorSwatches({ value, onChange, colors, allowNone, noneLabel = "Нет" }: ColorSwatchesProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowNone && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="rounded-md px-2 py-1 text-[11.5px]"
          style={{
            border: `1px solid ${value === "" ? "var(--accent)" : "var(--border)"}`,
            color: value === "" ? "var(--text)" : "var(--text-muted)",
          }}
        >
          {noneLabel}
        </button>
      )}
      {colors.map((color) => (
        <button
          key={color.value}
          type="button"
          title={color.name}
          aria-label={color.name}
          onClick={() => onChange(color.value)}
          className="rounded-full transition-transform hover:scale-110"
          style={{
            width: 20,
            height: 20,
            background: color.value,
            boxShadow: value === color.value ? `0 0 0 2px var(--bg-elevated), 0 0 0 4px ${color.value}` : "none",
            transform: value === color.value ? "scale(1.06)" : undefined,
          }}
        />
      ))}
    </div>
  );
}
