"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import TopBar from "./TopBar";

/** A TopBar for screens people reach from many places: Back goes where they came from. */
export default function BackBar({ title, otherwise = "/dashboard", children }: { title: string; /** For when they opened the page directly */ otherwise?: string; children?: ReactNode }) {
  const router = useRouter();
  return <TopBar title={title} back={() => (window.history.length > 1 ? router.back() : router.push(otherwise))}>{children}</TopBar>;
}
