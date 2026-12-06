// One value kept in this server process's memory for ttlMs. Times come from
// the caller (`now`), so tests and callers that pass a fixed time agree.
// A failed load is never kept: the error goes to the caller and the next
// call loads again. Callers that arrive during a load share it.
//
// Per process: fine for one `next start`; several server instances would
// each keep their own copy.
export function createTtlCache<T>(ttlMs: number) {
  let entry: { value: T; at: Date } | null = null
  let loading: Promise<{ value: T; at: Date }> | null = null

  const fresh = (now: Date) => entry !== null && now.getTime() - entry.at.getTime() < ttlMs

  return {
    // whether get(now) would answer from memory
    isFresh: fresh,
    // forget the value; the next get loads again
    clear() {
      entry = null
    },
    async get(now: Date, load: () => Promise<T>): Promise<{ value: T; at: Date }> {
      if (entry && fresh(now)) return entry
      if (!loading) {
        loading = load()
          .then((value) => (entry = { value, at: now }))
          .finally(() => {
            loading = null
          })
      }
      return loading
    },
  }
}
