import { useEffect, useRef, useState, type ReactNode } from "react";

interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  renderItem: (item: T, index: number) => ReactNode;
  overscan?: number;
}

/**
 * Оконная виртуализация списка: в DOM живут только видимые строки.
 * Высота контейнера фиксированная, поэтому расчёт индексов точный.
 */
export function VirtualList<T>({ items, itemHeight, renderItem, overscan = 6 }: VirtualListProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setViewport(element.clientHeight));
    observer.observe(element);
    setViewport(element.clientHeight);
    return () => observer.disconnect();
  }, []);

  // При смене фильтра список уезжает наверх, чтобы не остаться в пустоте.
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
    setScrollTop(0);
  }, [items.length]);

  const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const end = Math.min(items.length, Math.ceil((scrollTop + viewport) / itemHeight) + overscan);

  return (
    <div ref={ref} className="h-full overflow-y-auto" onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
      <div style={{ height: items.length * itemHeight, position: "relative" }}>
        {items.slice(start, end).map((item, offset) => (
          <div key={start + offset} style={{ position: "absolute", top: (start + offset) * itemHeight, left: 0, right: 0, height: itemHeight }}>
            {renderItem(item, start + offset)}
          </div>
        ))}
      </div>
    </div>
  );
}
