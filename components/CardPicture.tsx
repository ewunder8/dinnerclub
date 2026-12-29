import { ImageResponse } from "next/og";
import { cardPaint, clubColors } from "@/lib/club-colors";
import { truncate } from "@/lib/utils";

export const pictureSize = { width: 1200, height: 630 };

type Font = { name: string; data: ArrayBuffer; weight: 600 | 800 };

let fonts: Promise<Font[]> | null = null;

/** The app's own fonts. Pictures can't use the ones the browser loads. Without them they still work, in a plain font. */
function loadFonts(): Promise<Font[]> {
  const get = async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) throw new Error(`${res.status} from ${url}`);
    return res;
  };
  const load = async (name: string, weight: Font["weight"]): Promise<Font> => {
    const css = await (await get(`https://fonts.googleapis.com/css2?family=${name.replaceAll(" ", "+")}:wght@${weight}`)).text();
    const url = css.match(/url\(([^)]+)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) throw new Error(`No usable file for ${name}`);
    return { name, weight, data: await (await get(url)).arrayBuffer() };
  };
  fonts ??= Promise.all([load("Plus Jakarta Sans", 600), load("Syne", 800)]).catch((error) => {
    console.error("Couldn't load the fonts for a link picture:", error);
    fonts = null; // try again next time
    return [];
  });
  return fonts;
}

type Props = { name: string; emoji?: string | null; color?: string | null; intro?: string | null; when?: string | null; where?: string | null };

/** The club's card as a picture, for links pasted in a group chat. Without a club it's the app's own. */
export async function cardPicture({ name, emoji, color, intro, when, where }: Props) {
  const c = clubColors(color);
  const title = truncate(name, 48);
  const fonts = await loadFonts();
  const heading = { fontFamily: "Syne", fontWeight: 800 };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", backgroundImage: cardPaint(color), color: c.text, fontFamily: "Plus Jakarta Sans", fontWeight: 600 }}>
        <div style={{ height: 36, width: "100%", background: c.fold }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 72px" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 150, height: 150, borderRadius: 75, background: c.circle, marginRight: 40, flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 84,
              }}
            >
              {emoji || "🍽️"}
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              {intro && <div style={{ display: "flex", fontSize: 32, color: c.smallText }}>{truncate(intro, 60)}</div>}
              <div style={{ ...heading, display: "flex", fontSize: title.length > 20 ? 52 : 72, lineHeight: 1.1, wordBreak: "break-word" }}>{title}</div>
            </div>
          </div>
          {when && (
            <div style={{ display: "flex", flexDirection: "column", borderTop: `5px dashed ${c.smallText}`, marginTop: 40, paddingTop: 32 }}>
              <div style={{ ...heading, display: "flex", fontSize: 52, lineHeight: 1.15 }}>{when}</div>
              {where && <div style={{ display: "flex", fontSize: 36, marginTop: 12, wordBreak: "break-word" }}>{truncate(where, 90)}</div>}
            </div>
          )}
        </div>
        <div style={{ display: "flex", padding: "0 72px 40px", fontSize: 32, color: c.smallText }}>dinnerclub</div>
      </div>
    ),
    { ...pictureSize, ...(fonts.length > 0 && { fonts }) }
  );
}
