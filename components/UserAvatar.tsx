import { getInitials } from "@/lib/utils";

type Props = {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
};

const sizes = {
  sm: "w-7 h-7 text-xs",
  md: "w-9 h-9 text-sm",
  lg: "w-16 h-16 text-2xl",
  xl: "w-[72px] h-[72px] text-[30px]",
};

const emojiTextSize = { sm: "text-sm", md: "text-base", lg: "text-2xl", xl: "text-[40px]" };

export default function UserAvatar({ name, email, avatarUrl, size = "md" }: Props) {
  const initials = getInitials(name || email || "?");
  const sizeClass = sizes[size];

  if (avatarUrl) {
    if (/^(http|data:image\/)/.test(avatarUrl)) {
      return (
        <img
          src={avatarUrl}
          alt={name || email || "Avatar"}
          className={`${sizeClass} rounded-full object-cover shrink-0`}
        />
      );
    }
    // Emoji avatar
    return (
      <div className={`${sizeClass} rounded-full bg-slate-light ring-1 ring-white/30 flex items-center justify-center shrink-0`}>
        <span className={`${emojiTextSize[size]} leading-none`}>{avatarUrl}</span>
      </div>
    );
  }

  return (
    <div className={`${sizeClass} rounded-full bg-slate-light ring-1 ring-white/30 flex items-center justify-center text-white font-bold shrink-0`}>
      {initials}
    </div>
  );
}
