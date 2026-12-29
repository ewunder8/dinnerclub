"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { sectionHeading } from "./styles";

/** The question at the top of a step. Gives it the focus when the step changes, so screen readers say it. Needs key={step}. */
export default function StepHeading({ step, children, className = sectionHeading }: { step: number; children: ReactNode; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step === 1) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);
  return <h2 ref={heading} tabIndex={-1} className={`${className} focus:outline-none`}>{children}</h2>;
}
