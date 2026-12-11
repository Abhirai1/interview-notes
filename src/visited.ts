import type { Question } from './types'

// `visited` is only stored once it is set explicitly. Questions that predate the flag
// (including ones already synced to the gist) fall back to "visited if I ever labelled
// or reviewed it", so existing progress is preserved without rewriting any data.
export const isVisited = (q: Question) => q.visited ?? (q.labels.length > 0 || (q.reps ?? 0) > 0)

// Questions touched during the current "Unvisited" filter session stay listed until the
// filter changes, so a card does not vanish while it is being read.
export const keepVisible = new Set<string>()
