"use client";

import { useState } from "react";
import { toast } from "sonner";
import Switch from "@/components/Switch";
import { sectionHeading } from "@/components/styles";
import { EMAIL_PREFERENCES, type EmailPreferenceKey } from "@/lib/email-preferences";
import { setEmail } from "../actions";

const GROUPS = [...new Set(EMAIL_PREFERENCES.map(({ group }) => group))];

export default function EmailSwitches({ off: offNow }: { off: EmailPreferenceKey[] }) {
  const [off, setOff] = useState(offNow);
  const show = (key: EmailPreferenceKey, on: boolean) => setOff((keys) => (on ? keys.filter((k) => k !== key) : [...keys, key]));

  /** Moves at once, and moves back if it didn't save */
  const change = async (key: EmailPreferenceKey, on: boolean) => {
    show(key, on);
    const { error } = await setEmail(key, on).catch(() => ({ error: "That wasn't saved. Check your connection and try again." }));
    if (!error) return;
    show(key, !on);
    toast.error(error);
  };

  return GROUPS.map((group) => (
    <section key={group}>
      <h2 className={sectionHeading}>{group}</h2>
      <div className="flex flex-col divide-y divide-black/8">
        {EMAIL_PREFERENCES.filter((preference) => preference.group === group).map(({ key, label, desc }) => (
          <Switch key={key} label={label} hint={desc} on={!off.includes(key)} onChange={(on) => change(key, on)} />
        ))}
      </div>
    </section>
  ));
}
