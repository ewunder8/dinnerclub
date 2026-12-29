"use client";

import { useState, type ReactNode } from "react";
import BottomBar from "@/components/BottomBar";
import NightQuestions from "@/components/NightQuestions";
import { mainButton } from "@/components/styles";
import { joinCompletePath } from "@/lib/dinner-link";
import type { NightAnswers } from "@/lib/nights";
import { loginPath } from "@/lib/return-path";

type Props = {
  token: string;
  dinnerId: string;
  clubName: string;
  /** Nights to answer. Empty once the night is set, or while there's nothing to pick from */
  nights: string[];
  signedIn: boolean;
  /** The card */
  top: ReactNode;
  children?: ReactNode;
};

/** For friends who aren't in the club yet: answer first, then join. The answers travel along in the address. */
export default function AnswerThenJoin({ token, dinnerId, clubName, nights, signedIn, top, children }: Props) {
  const [answers, setAnswers] = useState<NightAnswers>({});
  const answered = Object.keys(answers).length > 0;
  const joinPath = joinCompletePath(token, dinnerId, answers);

  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
        {top}
        {nights.length > 0 && (
          <NightQuestions nights={nights} answers={answers} onAnswer={(changed) => setAnswers((now) => ({ ...now, ...changed }))} />
        )}
        {children}
      </div>
      <BottomBar>
        {/* A plain link: opening the join page is what joins the club, so it must never load early */}
        <a href={signedIn ? joinPath : loginPath(joinPath, { signup: true })} className={`${mainButton} [overflow-wrap:anywhere]`}>
          {answered ? "Join and send answers" : `Join ${clubName}`}
        </a>
        {!signedIn && (
          <p className="text-sm text-ink-muted text-center pt-1">
            {answered ? "Quick sign-in, then your answers are saved." : "You'll create a free account or log in. Takes 30 seconds."}
          </p>
        )}
      </BottomBar>
    </>
  );
}
