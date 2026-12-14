export type WorkspaceData<T> = { kind: "ready"; data: T } | { kind: "unavailable" };

export async function loadWorkspaceData<T>(load: () => Promise<T>, timeoutMs: number): Promise<WorkspaceData<T>> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const data = await Promise.race([
      Promise.resolve().then(load),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Data unavailable")), timeoutMs); }),
    ]);
    return { kind: "ready", data };
  } catch {
    return { kind: "unavailable" };
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

export function workspaceValue(value: number | null | undefined, unavailable: boolean) {
  return unavailable ? { kind: "unavailable" } as const
    : value == null ? { kind: "missing" } as const
    : { kind: "ready", value } as const;
}

export function countActiveStages(items: readonly { responseStatus: string }[]) {
  return items.filter(({ responseStatus }) => ["screening", "interview_scheduled", "test_task"].includes(responseStatus)).length;
}
