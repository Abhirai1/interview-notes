// Replaces answers in three Question Banks with the learner-friendly format stored in
// scripts/rewrite/*.json, and records a hash of each replaced answer (`ph`) so the app can
// upgrade stored copies the user never edited. Safe to re-run, but only on the flat layout:
// "PySpark 51 Questions" is now split into folders by organize-pyspark51.cjs, so edit its
// answers in seed-docs.json directly instead of re-running this for pyspark51-*.json.
const fs = require('fs')
const path = require('path')

const dir = path.join(__dirname, 'rewrite')
const file = path.join(__dirname, '..', 'src', 'data', 'seed-docs.json')
const raw = fs.readFileSync(file, 'utf8')
const indent = /^\[\r?\n(\s+)/.exec(raw)?.[1] ?? '  '
const docs = JSON.parse(raw)

// must match answerHash in src/db.ts
const hash = (s) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

const banks = {
  de100: '100 Most Selective DE Questions',
  companies: 'Different Companies - SQL & Databases',
  pyspark51: 'PySpark 51 Questions',
}
const root = docs.find((d) => d.name === 'Imported Docs').children.find((c) => c.name === 'Question Banks')
const MARK = '> ⚡ **In one line:**'

let total = 0
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const key = Object.keys(banks).find((k) => f.startsWith(k))
  if (!key) continue
  const bank = root.children.find((c) => c.name === banks[key])
  for (const { i, a } of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    const q = bank.questions[i]
    if (!q) throw new Error(`${f}: no question at ${i}`)
    if (!a.startsWith(MARK)) throw new Error(`${f}[${i}]: unexpected format`)
    if (q.a.trim() && !q.a.startsWith(MARK)) q.ph = hash(q.a)
    q.a = a
    total++
  }
}
fs.writeFileSync(file, JSON.stringify(docs, null, indent) + (raw.endsWith('\n') ? '\n' : ''))
console.log(`Updated ${total} answers`)
