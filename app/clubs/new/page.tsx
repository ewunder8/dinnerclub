"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { generateInviteToken, getInviteExpiry } from "@/lib/utils";
import { SUPPORTED_CITIES } from "@/lib/editorial";
import { FOOD_EMOJIS } from "@/lib/emojis";
import ClubCard from "@/components/ClubCard";
import ClubColorPicker from "@/components/ClubColorPicker";
import { DEFAULT_CLUB_COLOR, type ClubColor } from "@/lib/club-colors";

export default function CreateClubPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🍜");
  const [city, setCity] = useState("");
  const [color, setColor] = useState<ClubColor>(DEFAULT_CLUB_COLOR);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.push("/auth/login");
      return;
    }

    // Create the club
    const { data: club, error: clubError } = await supabase
      .from("clubs")
      .insert({ name: name.trim(), emoji, color, city: city.trim() || null, vibe: null, frequency: null, owner_id: user.id })
      .select()
      .single();

    if (clubError || !club) {
      setError(clubError?.message || "Failed to create club");
      setLoading(false);
      return;
    }

    // Add creator as owner
    await supabase.from("club_members").insert({
      club_id: club.id,
      user_id: user.id,
      role: "owner",
    });

    // Create the first invite link
    await supabase.from("invite_links").insert({
      club_id: club.id,
      created_by: user.id,
      token: generateInviteToken(),
      expires_at: getInviteExpiry().toISOString(),
      status: "active",
    });

    router.push(`/clubs/${club.id}`);
  };

  return (
    <main className="min-h-screen bg-surface">
      {/* Nav */}
      <nav className="bg-slate px-8 py-5 flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center justify-center border border-white/20 hover:bg-white/10 transition-colors text-white w-9 h-9 rounded-full text-lg leading-none"
        >←</button>
        <h1 className="font-sans text-xl font-extrabold text-white">
          dinner<span className="text-citrus">club</span>
        </h1>
      </nav>

      <div className="max-w-lg mx-auto px-6 py-12">
        <h2 className="font-sans text-3xl font-bold text-ink mb-2">Create a club</h2>
        <p className="text-ink-muted text-sm mb-10">
          Give your dinner crew a name and a vibe.
        </p>

        <form onSubmit={handleCreate} className="flex flex-col gap-8">
          <ClubCard name={name.trim() || "Your club"} emoji={emoji} city={city.trim()} color={color} heading="p" />
          <ClubColorPicker value={color} onChange={setColor} />

          {/* Emoji picker */}
          <div>
            <label className="block text-sm font-semibold text-ink mb-3">
              Pick an emoji
            </label>
            <div className="grid grid-cols-8 gap-2">
              {FOOD_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all ${
                    emoji === e
                      ? "bg-slate/5 ring-2 ring-slate scale-110"
                      : "bg-white border border-black/8 hover:border-slate/30"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          {/* Club name */}
          <div>
            <label
              htmlFor="name"
              className="block text-sm font-semibold text-ink mb-2"
            >
              Club name <span className="text-gold-ink">*</span>
            </label>
            <div className="flex items-center gap-3 bg-white border border-black/10 rounded-xl px-4 py-3 focus-within:border-slate transition-colors">
              <span className="text-2xl">{emoji}</span>
              <input
                id="name"
                type="text"
                placeholder="e.g. Ramen Rats, Friday Night Crew"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                className="flex-1 text-ink placeholder-ink-faint focus:outline-none bg-transparent"
              />
            </div>
          </div>

          {/* City */}
          <div>
            <label
              htmlFor="city"
              className="block text-sm font-semibold text-ink mb-2"
            >
              City <span className="text-ink-muted font-normal">(optional)</span>
            </label>
            <input
              id="city"
              type="text"
              placeholder="e.g. New York, Chicago"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              maxLength={50}
              list="city-suggestions"
              className="w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors"
            />
            <datalist id="city-suggestions">
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c.replace(/\b\w/g, (l) => l.toUpperCase())} />
              ))}
            </datalist>
          </div>

          {error && (
            <p className="text-red-700 text-sm">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full bg-slate text-white font-bold py-4 rounded-xl hover:bg-slate-light transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? "Creating…" : "Create club →"}
          </button>
        </form>
      </div>
    </main>
  );
}
