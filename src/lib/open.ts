import { openUrl } from "@tauri-apps/plugin-opener";
import { isTauri } from "./api";

/** Открывает ссылку в системном браузере, а в режиме предпросмотра — в новой вкладке. */
export async function openLink(url: string): Promise<boolean> {
  try {
    if (isTauri) {
      await openUrl(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    return true;
  } catch {
    return false;
  }
}
