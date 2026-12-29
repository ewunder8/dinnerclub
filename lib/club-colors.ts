// The color each club picks for its card. The one place in the app for raw color
// values: use them as inline styles, because Tailwind doesn't read this folder.
// No imports, so the tests can load this file directly.

export type ClubColor = "gold" | "tomato" | "olive" | "plum";

export type ClubColorSet = {
  /** Read out by screen readers in the color picker */
  name: string;
  /** The plain color, for emails: some can't show a blend. In the app, use cardPaint() */
  card: string;
  /** What the card blends from, top left, and to, bottom right */
  blend: [string, string];
  /** The darker strip along the top of the card */
  fold: string;
  /** Behind the club's emoji */
  circle: string;
  text: string;
  smallText: string;
  /** Behind a member's initials */
  face: string;
  faceText: string;
  /** The round stamp once a night or place is settled */
  seal: string;
  sealText: string;
};

export const CLUB_COLORS: Record<ClubColor, ClubColorSet> = {
  gold: {
    name: "Gold",
    card: "#f5c842", blend: ["#ffe07a", "#f7a440"], fold: "#e2832a", circle: "#fff1c2",
    text: "#1a1f30", smallText: "#544102",
    face: "#2b3245", faceText: "#ffffff",
    seal: "#c9341f", sealText: "#ffffff",
  },
  tomato: {
    name: "Tomato",
    card: "#c9341f", blend: ["#c73b17", "#9c1548"], fold: "#7a103a", circle: "#f7c9bd",
    text: "#ffffff", smallText: "#ffeee9",
    face: "#ffffff", faceText: "#7d1c0c",
    seal: "#f5c842", sealText: "#1a1f30",
  },
  olive: {
    name: "Olive",
    card: "#5c6b1e", blend: ["#66721a", "#1b563a"], fold: "#16452f", circle: "#dfe6b8",
    text: "#ffffff", smallText: "#eef2d0",
    face: "#ffffff", faceText: "#3f4a12",
    seal: "#f5c842", sealText: "#1a1f30",
  },
  plum: {
    name: "Plum",
    card: "#6b2f5c", blend: ["#93386f", "#432c78"], fold: "#37225f", circle: "#ecd0e4",
    text: "#ffffff", smallText: "#f3dcec",
    face: "#ffffff", faceText: "#481c3d",
    seal: "#f5c842", sealText: "#1a1f30",
  },
};

export const DEFAULT_CLUB_COLOR: ClubColor = "gold";

/** The grey card of a dinner that isn't happening. Not a color a club can pick */
export const CANCELLED = "cancelled";

const CANCELLED_COLORS: ClubColorSet = {
  name: "Grey",
  card: "#e3e5ec", blend: ["#e3e5ec", "#e3e5ec"], fold: "#a9aec0", circle: "#ffffff",
  text: "#1a1f30", smallText: "#4a5270",
  face: "#2b3245", faceText: "#ffffff",
  seal: "#4a5270", sealText: "#ffffff",
};

/** A club's colors. Anything unknown shows as gold, never as a blank card. */
export function clubColors(color: string | null | undefined): ClubColorSet {
  if (color === CANCELLED) return CANCELLED_COLORS;
  return color && Object.hasOwn(CLUB_COLORS, color)
    ? CLUB_COLORS[color as ClubColor]
    : CLUB_COLORS[DEFAULT_CLUB_COLOR];
}

/** The background of a club's card, and of anything that stands for it. */
export function cardPaint(color: string | null | undefined): string {
  return `linear-gradient(145deg, ${clubColors(color).blend.join(", ")})`;
}
