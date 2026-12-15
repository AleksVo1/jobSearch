import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { isWorkspaceDark, parseWorkspaceTheme, workspaceThemeBootstrap } from "../src/lib/workspace-theme.ts";

test("the explicit and system settings resolve only in the workspace", () => {
  for (const [preference, prefersDark, expected] of [
    ["dark", false, true], ["light", true, false], ["system", true, true], ["system", false, false],
  ]) {
    assert.equal(isWorkspaceDark(preference, prefersDark, "/vacancies"), expected);
    for (const path of ["/", "/about", "/guide", "/faq", "/contact", "/terms", "/privacy"]) {
      assert.equal(isWorkspaceDark(preference, prefersDark, path), false);
    }
    assert.equal(isWorkspaceDark(preference, prefersDark, "/faq/private"), expected);
  }
  assert.equal(parseWorkspaceTheme("unexpected"), "system");
});

test("the pre-hydration script resolves the same settings, including blocked storage", () => {
  for (const [stored, prefersDark, pathname, expected] of [
    ["dark", false, "/hr-agent", true], ["light", true, "/hr-agent", false],
    ["system", true, "/hr-agent", true], ["dark", true, "/", false],
    ["dark", true, "/about", false], ["dark", true, "/guide", false],
    ["system", true, "/faq", false], ["dark", true, "/contact", false],
    ["dark", true, "/terms", false], ["dark", true, "/privacy", false],
    [null, true, "/hr-agent", true], ["invalid", false, "/hr-agent", false],
  ]) {
    let actual;
    runInNewContext(workspaceThemeBootstrap, {
      localStorage: { getItem: () => { if (stored === null) throw Error("blocked"); return stored; } },
      window: { matchMedia: () => ({ matches: prefersDark }) },
      location: { pathname },
      document: { documentElement: { classList: { toggle: (className, active) => { assert.equal(className, "dark"); actual = active; } } } },
    });
    assert.equal(actual, expected);
  }
});
