"use client";
import { createContext, useContext, useMemo } from "react";
import { makeT } from "@/lib/text";
import type { Lang as L } from "@/lib/script";
const C = createContext<L>("fr");
export function Lang({ l, children }: { l: L; children: React.ReactNode }) { return <C value={l}>{children}</C> }
export function useUi() { const l = useContext(C); return useMemo(() => ({ l, t: makeT(l) }), [l]) }
