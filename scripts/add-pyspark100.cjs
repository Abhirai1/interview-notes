// Adds "PySpark 100 Interview Questions" (from the supplied PDF, with simple-English
// explanations and interview answers) to src/data/seed-docs.json. Safe to re-run.
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'src', 'data', 'seed-docs.json')
const raw = fs.readFileSync(file, 'utf8')
const indent = /^\[\r?\n(\s+)/.exec(raw)?.[1] ?? '  '
const docs = JSON.parse(raw)

const sections = [...require('./pyspark100-part1.cjs'), ...require('./pyspark100-part2.cjs')]

const hl = (s) =>
  s
    .replace(/==(.+?)==/g, '[$1](#hl-y)')
    .replace(/\+\+(.+?)\+\+/g, '[$1](#hl-g)')
    .replace(/\^\^(.+?)\^\^/g, '[$1](#hl-b)')
    .replace(/!!(.+?)!!/g, '[$1](#hl-r)')
const plain = (s) => s.replace(/==|\+\+|\^\^|!!/g, '')

const SOURCE = '100 PySpark Interview Questions.pdf'

const build = ([q, oneLine, explanation, simple, interview, code]) => {
  const parts = [
    `> ⚡ **In one line:** ${hl(oneLine)}`,
    `### 📖 Explanation\n\n${hl(explanation)}`,
    `### 🧩 Simple English\n\n> ${hl(simple)}`,
    `### 🎯 Interview Answer\n\n${hl(interview)}`,
  ]
  if (code) parts.push(`### 💻 Example\n\n\`\`\`python\n${code}\n\`\`\``)
  const keywords = [...new Set([...(oneLine + explanation).matchAll(/==(.+?)==|\^\^(.+?)\^\^/g)].map((m) => plain(m[1] ?? m[2])))].slice(0, 6)
  if (keywords.length) parts.push(`**🔑 Keywords:** ${keywords.map((k) => `\`${k}\``).join(' · ')}`)
  return parts.join('\n\n')
}

let n = 0
const children = sections.map((s) => ({
  name: s.section,
  questions: s.items.map((it) => ({ q: `Q${++n}. ${it[0]}`, a: build(it), source: SOURCE })),
}))
if (n !== 100) throw new Error(`Expected 100 questions, got ${n}`)

const bank = docs.find((d) => d.name === 'Imported Docs').children.find((c) => c.name === 'Question Banks')
const node = { name: 'PySpark 100 Interview Questions', children }
const i = bank.children.findIndex((c) => c.name === node.name)
if (i >= 0) bank.children[i] = node
else bank.children.unshift(node)

fs.writeFileSync(file, JSON.stringify(docs, null, indent) + (raw.endsWith('\n') ? '\n' : ''))
console.log(`Wrote ${n} questions in ${children.length} sections`)
