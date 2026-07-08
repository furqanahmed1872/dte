export const WEBINAR_SLIDE_THEME_IDS = [
  "peach-state",
  "minimal-light",
  "professional-slate",
  "forest-classic",
] as const;

export type WebinarSlideThemeId = (typeof WEBINAR_SLIDE_THEME_IDS)[number];

export type TitleLayoutStyle = "split-hero" | "banner-hero";
export type ContentLayoutStyle = "sidebar-header" | "top-band" | "clean";

export type WebinarSlideThemeColors = {
  primary: string;
  secondary: string;
  secondaryLight: string;
  text: string;
  textMuted: string;
  title: string;
  background: string;
  surface: string;
  white: string;
  line: string;
  onPrimary: string;
  onPrimaryMuted: string;
};

export type WebinarSlideTheme = {
  id: WebinarSlideThemeId;
  label: string;
  description: string;
  fontFace: string;
  colors: WebinarSlideThemeColors;
  titleLayout: TitleLayoutStyle;
  contentLayout: ContentLayoutStyle;
  footerLabel: string;
};

export const WEBINAR_SLIDE_THEMES: Record<WebinarSlideThemeId, WebinarSlideTheme> = {
  "peach-state": {
    id: "peach-state",
    label: "Peach State Branded",
    description: "Navy & gold — split hero, branded header band",
    fontFace: "Calibri",
    colors: {
      primary: "1C2B3A",
      secondary: "BA7517",
      secondaryLight: "F5E6D0",
      text: "44403C",
      textMuted: "78716C",
      title: "292524",
      background: "FAFAF9",
      surface: "FFFFFF",
      white: "FFFFFF",
      line: "D6D3D1",
      onPrimary: "FFFFFF",
      onPrimaryMuted: "D6D3D1",
    },
    titleLayout: "split-hero",
    contentLayout: "sidebar-header",
    footerLabel: "Peach State CPA  ·  CPA Review Draft",
  },
  "minimal-light": {
    id: "minimal-light",
    label: "Minimal Light",
    description: "Clean white deck — top banner hero, subtle gray accents",
    fontFace: "Calibri",
    colors: {
      primary: "334155",
      secondary: "64748B",
      secondaryLight: "F1F5F9",
      text: "1E293B",
      textMuted: "64748B",
      title: "0F172A",
      background: "FFFFFF",
      surface: "F8FAFC",
      white: "FFFFFF",
      line: "E2E8F0",
      onPrimary: "FFFFFF",
      onPrimaryMuted: "CBD5E1",
    },
    titleLayout: "banner-hero",
    contentLayout: "clean",
    footerLabel: "Peach State CPA  ·  Review Draft",
  },
  "professional-slate": {
    id: "professional-slate",
    label: "Professional Slate",
    description: "Dark slate & teal — split hero, bold top band",
    fontFace: "Calibri",
    colors: {
      primary: "1E293B",
      secondary: "0D9488",
      secondaryLight: "CCFBF1",
      text: "334155",
      textMuted: "64748B",
      title: "0F172A",
      background: "F8FAFC",
      surface: "FFFFFF",
      white: "FFFFFF",
      line: "CBD5E1",
      onPrimary: "FFFFFF",
      onPrimaryMuted: "94A3B8",
    },
    titleLayout: "split-hero",
    contentLayout: "top-band",
    footerLabel: "Peach State CPA  ·  CPA Review Draft",
  },
  "forest-classic": {
    id: "forest-classic",
    label: "Forest Classic",
    description: "Forest green & cream — banner hero, warm tones",
    fontFace: "Georgia",
    colors: {
      primary: "1B4332",
      secondary: "40916C",
      secondaryLight: "E9F5EE",
      text: "2D3748",
      textMuted: "718096",
      title: "1A202C",
      background: "FFFBF5",
      surface: "FFFFFF",
      white: "FFFFFF",
      line: "E2E8F0",
      onPrimary: "FFFFFF",
      onPrimaryMuted: "D8F3DC",
    },
    titleLayout: "banner-hero",
    contentLayout: "sidebar-header",
    footerLabel: "Peach State CPA  ·  CPA Review Draft",
  },
};

export const DEFAULT_WEBINAR_SLIDE_THEME_ID: WebinarSlideThemeId = "peach-state";

export function getWebinarSlideTheme(id?: WebinarSlideThemeId | null): WebinarSlideTheme {
  if (id && id in WEBINAR_SLIDE_THEMES) return WEBINAR_SLIDE_THEMES[id];
  return WEBINAR_SLIDE_THEMES[DEFAULT_WEBINAR_SLIDE_THEME_ID];
}

/** Picks a deck theme at export time — text and hero image never overlap. */
export function pickRandomWebinarSlideTheme(): WebinarSlideTheme {
  const index = Math.floor(Math.random() * WEBINAR_SLIDE_THEME_IDS.length);
  const id = WEBINAR_SLIDE_THEME_IDS[index] ?? DEFAULT_WEBINAR_SLIDE_THEME_ID;
  return WEBINAR_SLIDE_THEMES[id];
}
