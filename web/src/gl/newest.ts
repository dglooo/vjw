// The shader editor's compile off the main thread (GPU engine 9.1, design RA8), GL-free: Vitest runs it with a fake
// programAsync (newest.test.ts).

/** A lane of edits (live.ts keeps one per layer). A call compiles its `programs` through `compile` all at once
 *  (engine.ts programAsync: off the main thread, into program()'s cache) while the node on stage plays, then answers
 *  `swap()`: the sync check and swap, each program a cache hit by then (a failed one compiles there again, for its log).
 *  The newest call wins: one that settles after a newer call began resolves undefined, its swap() never run. */
export function newest(compile: (vs: string, fs: string) => Promise<unknown>) {
  let last = 0
  return async <R>(programs: readonly { vs: string; fs: string }[], swap: () => R): Promise<R | undefined> => {
    const n = ++last
    await Promise.all(programs.map((p) => compile(p.vs, p.fs).catch(() => {}))) // a failed one: swap() finds it
    return n === last ? swap() : undefined
  }
}
