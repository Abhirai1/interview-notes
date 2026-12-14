# Interview Notes

Digital learning & Q&A notes platform (React + TypeScript + Vite, data in browser IndexedDB).
Features: per-category colour themes, spaced-repetition review, progress rings, Ctrl+K palette, bundled seed content.

## Run
```
npm install
npm run dev
```

## Build
```
npm run build      # outputs dist/ (relative base, works on any static host/subpath)
npm run preview
```

## Deploy
- **GitHub Pages**: push to `main`; `.github/workflows/deploy.yml` builds and publishes. Enable Pages → Source: GitHub Actions.
- **Netlify / Azure Static Web Apps / any static host**: build command `npm run build`, publish directory `dist`.

## Organising folders
Drag a folder onto another folder's middle to nest it, onto its top/bottom edge to place it before/after, or onto
the empty area below the tree to make it top-level. The row's up/down arrows reorder without dragging (works on
touch). Arrangements sync through the gist (newest change per folder wins) and the bundled seed never moves a
folder you placed.

## Data & backup
Notes live only in the browser (IndexedDB). Use the in-app export regularly; clearing site data erases notes.

Bundled documents in `src/data/seed-docs.json` load automatically on startup without replacing existing notes.
**Imported Docs > PySpark Syntax** contains searchable reference cards adapted from the supplied
`Pyspark-Syntax.pdf` (Spark Playground's cheat sheet), grouped by operation with Python code blocks
and source-page references. Truncated snippets and misleading comments are corrected in the cards;
Delta examples require Delta Lake, and version-specific APIs are noted.

**Imported Docs > Question Banks > PySpark 100 Interview Questions** holds all 100 questions from the supplied
`100 PySpark Interview Questions` PDF in 10 sections. Each card has a highlighted one-line summary, the
explanation, a "Simple English" analogy, a ready interview answer and (where useful) a code example.
The three other Question Banks (**100 Most Selective DE Questions**, **Different Companies - SQL & Databases**,
**PySpark 51 Questions**) use the same card layout; their text lives in `scripts/rewrite/*.json` and is applied with
`node scripts/add-bank-answers.cjs`. Each replaced answer stores a hash of the old one (`ph`), so the app upgrades
stored copies you never edited and leaves answers you changed alone.
Regenerate the 100-question bank with `node scripts/add-pyspark100.cjs` (content lives in `scripts/pyspark100-part1.cjs` / `part2.cjs`).
