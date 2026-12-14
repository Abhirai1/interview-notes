// Splits "PySpark 51 Questions" into topic folders, completes truncated question titles and
// turns the "P1 · Must know" suffix into a priority line in the answer. Safe to re-run.
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'src', 'data', 'seed-docs.json')
const raw = fs.readFileSync(file, 'utf8')
const indent = /^\[\r?\n(\s+)/.exec(raw)?.[1] ?? '  '
const docs = JSON.parse(raw)
const root = docs.find((d) => d.name === 'Imported Docs').children.find((c) => c.name === 'Question Banks')
const bank = root.children.find((c) => c.name === 'PySpark 51 Questions')

const flat = bank.questions ?? bank.children.flatMap((c) => c.questions)
if (flat.length !== 51) throw new Error(`expected 51 questions, got ${flat.length}`)

// 0-based index -> full title for titles the PDF import cut off
const fixed = {
  6: 'What is the difference between SparkSession and SparkContext?',
  7: 'How do you read a CSV with a defined schema instead of inferSchema?',
  19: 'Sort-merge join vs shuffle hash join vs broadcast hash join?',
  20: 'How do you avoid ambiguous duplicate column names after a join?',
  23: 'How do you aggregate with groupBy and multiple aggregations?',
  24: 'Find the second highest value (for example the second highest salary).',
  25: "Top N per group (for example each customer's 2 largest orders).",
  26: 'What is the difference between row_number, rank and dense_rank?',
  31: 'What does partitionBy do when writing, and how do you choose partition columns?',
  47: 'Time travel, VACUUM, OPTIMIZE and Z-ORDER: what does each do?',
  49: 'Structured Streaming: what are checkpoints, triggers and watermarks?',
}
const PRIORITY = /\s+(P[123]) · (Must know|Frequently asked|Good to know)$/
const icon = { P1: '🔴', P2: '🟠', P3: '🟢' }
const MARK = '> 🏷️ **Priority:**'

const clean = flat.map((q, i) => {
  let title = fixed[i] ?? q.q.replace(/^A\s+/, '')
  const m = PRIORITY.exec(title)
  title = title.replace(PRIORITY, '')
  let a = q.a
  if (m && !a.startsWith(MARK)) a = `${MARK} ${icon[m[1]]} ${m[1]} · ${m[2]}\n\n${a}`
  return { ...q, q: title, a }
})

const groups = [
  ['1. Spark Core & Architecture', 0, 5],
  ['2. DataFrame Operations & Functions', 6, 16],
  ['3. Joins', 17, 22],
  ['4. Aggregations & Window Functions', 23, 29],
  ['5. Partitioning & Performance Tuning', 30, 43],
  ['6. Delta Lake', 44, 48],
  ['7. Streaming & Pipeline Design', 49, 50],
]
bank.children = groups.map(([name, from, to]) => ({ name, questions: clean.slice(from, to + 1) }))
delete bank.questions

fs.writeFileSync(file, JSON.stringify(docs, null, indent) + (raw.endsWith('\n') ? '\n' : ''))
console.log(groups.map(([n, f, t]) => `${n}: ${t - f + 1}`).join('\n'))
