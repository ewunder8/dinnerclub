import { cardPicture, pictureSize } from "@/components/CardPicture";

export const size = pictureSize;
export const contentType = "image/png";
export const alt = "dinnerclub, dinner is better together";

export default function Picture() {
  return cardPicture({ name: "Dinner is better together" });
}
