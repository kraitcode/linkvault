import {
  Bookmark,
  BookOpen,
  Briefcase,
  Code2,
  Film,
  Folder,
  Gamepad2,
  GraduationCap,
  Heart,
  Lightbulb,
  Music,
  Palette,
  PenTool,
  Rocket,
  Settings2,
  Sparkles,
  Star,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const COLLECTION_ICONS: Record<string, LucideIcon> = {
  folder: Folder,
  palette: Palette,
  code: Code2,
  book: BookOpen,
  graduation: GraduationCap,
  sparkles: Sparkles,
  briefcase: Briefcase,
  film: Film,
  music: Music,
  gamepad: Gamepad2,
  heart: Heart,
  star: Star,
  zap: Zap,
  target: Target,
  rocket: Rocket,
  bulb: Lightbulb,
  pen: PenTool,
  gear: Settings2,
  bookmark: Bookmark,
};

export const COLLECTION_ICON_KEYS = Object.keys(COLLECTION_ICONS);

export function iconFor(key: string): LucideIcon {
  return COLLECTION_ICONS[key] ?? Folder;
}
