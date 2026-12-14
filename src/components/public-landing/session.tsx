"use client";

import { createContext, useContext } from "react";

// The request's identity is already resolved by AppShell. Reuse it rather
// than suspending the public pages below app/loading.tsx a second time.
export const LandingSession = createContext({ signedIn: false, authEnabled: false });

export function useLandingSession() {
  return useContext(LandingSession);
}
