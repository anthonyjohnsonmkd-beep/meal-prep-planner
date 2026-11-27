import { kcalCheck } from './nutrition'
import type { Ingredient, Unit } from './types'

/** One ingredient row from a pasted meal: amounts are for the quantity used in the meal. */
export interface PastedRow {
  name: string
  qty: number
  unit: Unit
  kcal: number
  p: number
  c: number
  f: number
}

export interface PastedMeal {
  name: string
  rows: PastedRow[]
}

const HEADER_WORDS = /^(ingredients?|quantity|qty|amount|kcal|calories|energy|protein|carbs?|carbohydrates|fat|fats|total|totals|meal name|serving|servings|per serving|macros?)\b/i
const SECTION = /^\d+[.)]\s+\S/ // "1. Meal Name", "2) Ingredients"

/** A cell like "60 g", "7.8", "10 ml", "2 pcs", "0,9 g". */
const NUM_CELL = /^~?\s*(\d+(?:[.,]\d+)?)\s*(g|gr|grams?|ml|l|kcal|cal|pcs?|pieces?|x|×)?\.?$/i

function cells(text: string) {
  return text
    .replace(/\r/g, '')
    .split(/\t|\n|\|| {2,}/)
    .map((c) => c.replace(/^[-•*\s]+|[\s:]+$/g, '').trim())
    .filter((c) => c && !/^(?:-|:|=)+$/.test(c))
}

const parseNum = (c: string) => {
  const m = c.match(NUM_CELL)
  return m ? { n: parseFloat(m[1].replace(',', '.')), unit: (m[2] ?? '').toLowerCase() } : null
}

/**
 * Reads a meal pasted from a table: a name cell followed by quantity, kcal, protein, carbs and fat.
 * Works whether the table was copied with tabs, pipes, spaces, or one cell per line.
 * The first plain line before the table (that isn't a heading) becomes the meal name.
 */
export function parsePastedMeal(text: string): PastedMeal {
  // A single line like "Macaroni (uncooked) 60 g 222 7.8 g 44.8 g 0.9 g" splits on single spaces too.
  const expanded = text
    .split('\n')
    .map((line) => {
      if (/\t|\||  /.test(line)) return line
      const m = line.match(/^(.*?[A-Za-z)\]])\s+(~?\d[\d.,]*\s*(?:g|ml|pcs?|x)?\b.*)$/i)
      if (!m) return line
      const nums = m[2].match(/~?\d[\d.,]*\s*(?:g|gr|ml|l|kcal|pcs?|pieces?|x)?/gi) ?? []
      return nums.length >= 5 ? [m[1], ...nums].join('\t') : line
    })
    .join('\n')

  const cs = cells(expanded)
  const rows: PastedRow[] = []
  let name = ''
  let i = 0
  while (i < cs.length) {
    const c = cs[i]
    const nums = []
    let j = i + 1
    while (j < cs.length && nums.length < 5) {
      const n = parseNum(cs[j])
      if (!n) break
      nums.push(n)
      j++
    }
    const isText = !parseNum(c)
    if (isText && nums.length === 5 && !HEADER_WORDS.test(c) && !SECTION.test(c)) {
      const [q, k, p, cb, f] = nums
      const unit: Unit = /^(ml|l)$/.test(q.unit) ? '100ml' : /^(pcs?|pieces?|x|×)$/.test(q.unit) ? 'piece' : '100g'
      rows.push({ name: c, qty: q.unit === 'l' ? q.n * 1000 : q.n, unit, kcal: k.n, p: p.n, c: cb.n, f: f.n })
      i = j
      continue
    }
    if (isText && !rows.length && !name && !HEADER_WORDS.test(c) && !SECTION.test(c) && c.length <= 80) name = c
    i++
  }
  return { name: name.replace(/^#+\s*/, ''), rows }
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Find a pantry ingredient with the same name and a compatible unit. */
export function matchIngredient(row: PastedRow, ings: Ingredient[]) {
  const n = norm(row.name)
  return ings.find((g) => norm(g.name) === n && g.unit === row.unit)
}

/** Nutrition per 100 g/ml (or per piece) worked out from the row's amounts. */
export function perUnit(row: PastedRow) {
  const factor = row.unit === 'piece' ? row.qty : row.qty / 100
  const r = (v: number) => Math.round((v / factor) * 10) / 10
  return { kcal: Math.round(row.kcal / factor), p: r(row.p), c: r(row.c), f: r(row.f) }
}

export const rowCheck = (row: PastedRow) => kcalCheck(row.kcal, row.p, row.c, row.f).status
