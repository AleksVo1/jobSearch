/** Walks `error.cause` links and returns the full chain (outermost first). */
export function getErrorChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  let current = error;

  while (current && chain.length < 10) {
    chain.push(current);

    if (typeof current === "object" && current !== null && "cause" in current) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}
