"use client";

import { createContext, useContext } from "react";

const ViewOnlyContext = createContext(false);

// Set once from the signed-in role; only hides controls, the routes refuse a view-only account on their own.
export function ViewOnlyProvider({ value, children }: { value: boolean; children: React.ReactNode }) {
  return <ViewOnlyContext value={value}>{children}</ViewOnlyContext>;
}

export function useViewOnly(): boolean {
  return useContext(ViewOnlyContext);
}

// Turns every field inside off for a view-only account, at full contrast so the text stays readable.
export function ViewOnlyFieldset({ children }: { children: React.ReactNode }) {
  return (
    <fieldset disabled={useViewOnly()} className="contents **:disabled:cursor-default! **:disabled:opacity-100!">
      {children}
    </fieldset>
  );
}
