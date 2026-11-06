/** Serialize writes so an older request cannot finish after a newer save/export. */
export function createSaveQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    run<T>(operation: () => Promise<T>): Promise<T> {
      const next = tail.then(operation);
      tail = next.catch(() => undefined);
      return next;
    },
  };
}
