import { useState } from "react";
import { initialFor, colorForUrl, faviconUrl } from "../../utils/url";

interface FaviconProps {
  url: string;
  size?: number;
  radius?: number;
}

/** Иконка сайта. Офлайн (или если сервис недоступен) — буква домена на цветном фоне. */
export function Favicon({ url, size = 32, radius = 8 }: FaviconProps) {
  const [failed, setFailed] = useState(false);
  const src = faviconUrl(url);

  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden"
      style={{ width: size, height: size, borderRadius: radius, background: `${colorForUrl(url)}22`, color: colorForUrl(url) }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={Math.round(size * 0.55)}
          height={Math.round(size * 0.55)}
          draggable={false}
          onError={() => setFailed(true)}
          style={{ objectFit: "contain" }}
        />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.44), fontWeight: 700 }}>{initialFor(url)}</span>
      )}
    </div>
  );
}
