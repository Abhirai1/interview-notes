import type { Question } from './types'

// A question counts as visited once it carries at least one label; unlabelled ones are "new".
export const isVisited = (q: Question) => q.labels.length > 0

// Questions labelled during the current "Unvisited" filter session stay listed until the
// filter changes, so a card does not vanish the moment it is tagged.
export const keepVisible = new Set<string>()