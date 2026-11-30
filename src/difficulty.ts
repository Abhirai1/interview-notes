import { db } from './db'
import type { Difficulty, Question } from './types'

const HARD = /\b(optimi[sz]|tuning|internals?|architecture|design|scal(e|able|ing)|distributed|partition|skew|shuffle|catalyst|tungsten|consisten|idempot|exactly[- ]once|cdc|scd|delta lake|lakehouse|watermark|trade-?offs?|bottleneck|deadlock|concurrency|window function|recursive|cte|execution plan|query plan|production|troubleshoot|debug|failure|fault|migrat|governance|medallion|real-?time|streaming|how would you|scenario|end[- ]to[- ]end)\b/i
const EASY = /^(what is|what are|define|who|which|name|list|difference between)\b/i

export function guessDifficulty(q: Pick<Question, 'question' | 'answer'>): Difficulty {
  const t = q.question
  let score = 0
  if (HARD.test(t)) score += 2
  if (EASY.test(t.trim())) score -= 1
  if (/\b(explain|compare|why|when would|how does|how do)\b/i.test(t)) score += 1
  if (t.length > 110) score += 1
  const len = q.answer.length
  if (len > 1200) score += 1
  if (len > 2500) score += 1
  if (/```/.test(q.answer)) score += 1
  if (len && len < 350) score -= 1
  return score >= 3 ? 'hard' : score >= 1 ? 'medium' : 'easy'
}

// Fills only questions with no difficulty set; never touches ones you labelled.
export async function autoLabelDifficulty(): Promise<number> {
  const all = await db.questions.toArray()
  const todo = all.filter((q) => !q.difficulty)
  await db.questions.bulkPut(todo.map((q) => ({ ...q, difficulty: guessDifficulty(q) })))
  return todo.length
}
