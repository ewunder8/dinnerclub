// Sharing from the browser, the same way on every screen.
import { toast } from "sonner";
import { copyToClipboard, shareViaNative } from "@/lib/sharing";

export async function copyLink(url: string): Promise<void> {
  if (await copyToClipboard(url)) toast.success("Link copied. Paste it in your group chat.");
  else toast.error(`Couldn't copy it. The link is ${url}`, { duration: 20000 });
}

/** The phone's share menu, or a copied link where there isn't one. Closing the menu is a choice, so that doesn't copy. */
export async function shareLink(data: { title: string; text: string; url: string }): Promise<void> {
  if (typeof navigator.share === "function") await shareViaNative(data);
  else await copyLink(data.url);
}
