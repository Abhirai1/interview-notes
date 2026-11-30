import type { Question } from './types'

export type Rating = 'again' | 'hard' | 'good' | 'easy'
export const DAY = 86_400_000

export const isDue = (q: Question, now = Date.now()) => !!q.answer.trim() && (q.due ?? 0) <= now

// Simplified SM-2: returns the fields to patch after a review.
export function grade(q: Question, rating: Rating, now = Date.now()): Partial<Question> {
  let ease = q.ease ?? 2.5
  let interval = q.interval ?? 0
  let reps = q.reps ?? 0
  if (rating === 'again') {
    reps = 0
    interval = 0
    ease = Math.max(1.3, ease - 0.2)
    return { reps, interval, ease, due: now + 10 * 60_000 }
  }
  if (rating === 'hard') {
    ease = Math.max(1.3, ease - 0.15)
    interval = Math.max(1, Math.round(interval * 1.2))
  } else if (rating === 'good') {
    interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease)
  } else {
    ease += 0.15
    interval = reps === 0 ? 4 : Math.max(interval + 1, Math.round(interval * ease * 1.3))
  }
  reps += 1
  const patch: Partial<Question> = { reps, interval, ease, due: now + interval * DAY }
  const labels = q.labels.filter((l) => l !== 'revisit' && l !== 'cant-answer')
  if (rating === 'easy' && reps >= 3 && !labels.includes('done')) labels.push('done')
  patch.labels = labels
  return patch
}

export const nextLabel = (q: Question, rating: Rating) => {
  const p = grade(q, rating, 0)
  if (rating === 'again') return '10m'
  return `${p.interval}d`
}
