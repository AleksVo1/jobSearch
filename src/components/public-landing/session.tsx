"use client";

import { createContext, useContext } from "react";

// The request's identity is already resolved by AppShell. Reuse it rather
// than fetching identity again while rendering a public page.
export const LandingSession = createContext({ signedIn: false, authEnabled: false });

export function useLandingSession() {
  return useContext(LandingSession);
}
