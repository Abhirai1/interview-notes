const cheerio = require('cheerio')
const fs = require('fs')
const raw = (n) => fs.readFileSync(__dirname + '/raw/' + n)

function md($, el) {
  const out = []
  $(el).each((_, e) => {
    const t = e.tagName
    if (t === 'pre') out.push('```\n' + $(e).text().trim() + '\n```')
    else if (t === 'ul' || t === 'ol')
      $(e).children('li').each((i, li) => out.push((t === 'ol' ? i + 1 + '. ' : '- ') + $(li).text().trim().replace(/\s+/g, ' ')))
    else if (t === 'table') out.push($(e).text().trim().replace(/\s+/g, ' '))
    else {
      const x = $(e).text().trim().replace(/[ \t]+/g, ' ')
      if (x) out.push(x)
    }
  })
  return out.join('\n\n')
}

function walk($, scope, url, opts) {
  const groups = []
  let g = null, sub = null, last = null
  const skip = /our training|placement support|job-oriented|keep reading|learn data engineering|faq|frequently/i
  scope.find('h2, h3, p, ul, ol, pre').each((_, e) => {
    if ($(e).parents('li, table, blockquote').length) return
    const text = $(e).text().trim().replace(/\s+/g, ' ')
    if (!text) return
    if (e.tagName === 'h2' || e.tagName === 'h3') {
      last = null
      if (skip.test(text)) { if (e.tagName === 'h2') { g = null; sub = null } return }
      const clean = text.replace(/^\u{1F537}\s*/u, '').replace(/^Section \d+:\s*/, '').replace(/\s*\([^)]*\)\s*$/, '')
      if (opts.mode === 'flat') { sub = { name: clean, questions: [] }; groups.push(sub); return }
      if (e.tagName === 'h2' && !/^\u{1F537}/u.test(text) && /interview questions/i.test(text)) {
        g = { name: clean.replace(/\s*Interview Questions.*$/i, '').trim(), children: [] }
        groups.push(g); sub = null
      } else if (g) { sub = { name: clean, questions: [] }; g.children.push(sub) }
      else if (e.tagName === 'h2' && /^BASICS/i.test(clean)) { g = { name: 'Basics', children: [] }; groups.push(g); sub = null }
      return
    }
    const strong = $(e).children('strong').first()
    const m = e.tagName === 'p' && strong.length && strong.text().trim().match(/^(\d+)[.)]\s*(.+)$/)
    const target = opts.mode === 'flat' ? sub : (sub || g)
    if (m && (opts.mode === 'flat' ? sub : g)) {
      let holder = sub
      if (!holder) { holder = { name: 'General', questions: [] }; g.children.push(holder); sub = holder }
      const rest = $(e).clone().children('strong').first().remove().end().text().trim()
      last = { q: m[2].trim(), a: rest, source: url }
      holder.questions.push(last)
    } else if (last && /^(p|ul|ol|pre)$/.test(e.tagName)) {
      last.a += (last.a ? '\n\n' : '') + md($, e)
    }
  })
  return groups
}

function datavidhya(file, name, url) {
  const $ = cheerio.load(raw(file))
  const children = walk($, $('body'), url, { mode: 'flat' }).filter((c) => c.questions.length)
  return { name, children }
}

function learnnest(url) {
  const $ = cheerio.load(raw('4.html'))
  const root = $('h2').filter((_, e) => /BASICS/.test($(e).text())).first().closest('.elementor-widget-container, body')
  const groups = walk($, $('body'), url, { mode: 'tree' })
  for (const x of groups) x.children = x.children.filter((c) => c.questions.length)
  return groups.filter((x) => x.children.length)
}
;(async () => {
  const seed = []
  const P = 'https://datavidhya.com/blog/'
  seed.push(datavidhya('0.html', 'Data Engineering', P + 'data-engineering-interview-questions/'))
  seed.push(datavidhya('1.html', 'SQL', P + 'sql-data-engineering-interview-questions/'))
  seed.push(datavidhya('2.html', 'Python', P + 'python-data-engineering-interview-questions/'))
  seed.push(datavidhya('3.html', 'PySpark / Spark', P + 'apache-spark-data-engineering-interview-questions/'))
  const ln = learnnest('https://www.mylearnnest.com/top-700-data-engineering-interview-questions-answers-azure-adf-databricks-sql-python-bigquery/')
  seed.push({ name: 'MyLearnNest 700+', children: ln })
  if (fs.existsSync(__dirname + '/pdf.json')) seed.push(JSON.parse(fs.readFileSync(__dirname + '/pdf.json', 'utf8')))
  const count = (t) => (t.questions || []).length + (t.children || []).reduce((s, c) => s + count(c), 0)
  seed.forEach((t) => console.log(t.name, count(t)))
  fs.writeFileSync(__dirname + '/../src/data/seed.json', JSON.stringify(seed, null, 1))
})()


