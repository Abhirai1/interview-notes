export type Label = 'revisit' | 'revision' | 'cant-answer' | 'done'
export type Difficulty = 'easy' | 'medium' | 'hard'

export const LABELS: { id: Label; name: string }[] = [
  { id: 'revisit', name: 'Revisit' },
  { id: 'revision', name: 'Revision' },
  { id: 'cant-answer', name: "Can't answer" },
  { id: 'done', name: 'Mastered' },
]

export interface Topic {
  id: string
  name: string
  parentId: string
  order: number
  seedKey?: string
  color?: string
  /** when the user last moved or reordered this folder; newest wins in sync and stops the seed from re-parenting it */
  arranged?: number
}

export interface Question {
  id: string
  topicId: string
  question: string
  answer: string
  hints: string[]
  labels: Label[]
  difficulty: Difficulty | null
  imageIds: string[]
  diagrams?: string[]
  source?: string
  seedKey?: string
  order: number
  due?: number
  interval?: number
  ease?: number
  reps?: number
  createdAt: number
  updatedAt: number
}

export interface ImageRec {
  id: string
  questionId: string
  name: string
  type: string
  blob: Blob
}

export interface SeedQuestion {
  q: string
  a?: string
  hints?: string[]
  difficulty?: Difficulty
  source?: string
  diagrams?: string[]
  /** hash of the previously bundled answer; a stored answer matching it is untouched by the user and may be upgraded */
  ph?: string
}
export interface SeedTopic {
  name: string
  questions?: SeedQuestion[]
  children?: SeedTopic[]
}

export interface Filters {
  search: string
  labels: Label[]
  difficulty: Difficulty | 'any'
  answer: 'any' | 'answered' | 'unanswered'
  hasHints: boolean
  hasImages: boolean
  unvisited: boolean
}
export const EMPTY_FILTERS: Filters = {
  search: '',
  labels: [],
  difficulty: 'any',
  answer: 'any',
  hasHints: false,
  hasImages: false,
  unvisited: false,
}

