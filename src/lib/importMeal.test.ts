import { describe, expect, it } from 'vitest'
import { matchIngredient, parsePastedMeal, perUnit, rowCheck } from './importMeal'
import { SEED_INGREDIENTS } from './seed'

// The exact meal from the screenshot, copied three common ways.
const TABS = `1. Meal Name
High-Protein Tuna Pasta Salad
2. Ingredients
Ingredient\tQuantity\tkcal\tProtein\tCarbs\tFat
Macaroni (uncooked)\t60 g\t222\t7.8 g\t44.8 g\t0.9 g
Light Greek yogurt\t150 g\t110\t15 g\t5.9 g\t3 g
Adrijus tuna in oil\t150 g\t255\t39 g\t0 g\t10.5 g
Olive oil\t10 ml\t82\t0 g\t0 g\t9.1 g
Mustard\t20 g\t12\t0.8 g\t1.2 g\t0.7 g
Sweetcorn\t50 g\t43\t1.6 g\t9.3 g\t0.6 g
3. Total Calories & Macros
724 kcal
1 serving
Protein
64.2 g`

const ONE_PER_LINE = TABS.replace(/\t/g, '\n')

const MARKDOWN = `## High-Protein Tuna Pasta Salad
| Ingredient | Quantity | kcal | Protein | Carbs | Fat |
|---|---|---|---|---|---|
| Macaroni (uncooked) | 60 g | 222 | 7.8 g | 44.8 g | 0.9 g |
| Olive oil | 10 ml | 82 | 0 g | 0 g | 9.1 g |
| **Total** | | 304 | 7.8 g | 44.8 g | 10 g |`

describe('parsePastedMeal', () => {
  for (const [label, text] of [['tabs', TABS], ['one cell per line', ONE_PER_LINE]] as const) {
    it(`reads the tuna pasta salad (${label})`, () => {
      const m = parsePastedMeal(text)
      expect(m.name).toBe('High-Protein Tuna Pasta Salad')
      expect(m.rows).toHaveLength(6)
      expect(m.rows[0]).toEqual({ name: 'Macaroni (uncooked)', qty: 60, unit: '100g', kcal: 222, p: 7.8, c: 44.8, f: 0.9 })
      expect(m.rows[3]).toMatchObject({ name: 'Olive oil', qty: 10, unit: '100ml', kcal: 82 })
      const total = m.rows.reduce((a, r) => a + r.kcal, 0)
      expect(total).toBe(724)
    })
  }
  it('reads markdown tables and skips the total row', () => {
    const m = parsePastedMeal(MARKDOWN)
    expect(m.name).toBe('High-Protein Tuna Pasta Salad')
    expect(m.rows.map((r) => r.name)).toEqual(['Macaroni (uncooked)', 'Olive oil'])
  })
  it('reads plain lines separated by single spaces', () => {
    const m = parsePastedMeal('Oat bowl\nOats 60 g 228 7.9 g 40.6 g 3.9 g\nBanana 1 pcs 105 1.3 27 0.4')
    expect(m.name).toBe('Oat bowl')
    expect(m.rows).toHaveLength(2)
    expect(m.rows[1]).toMatchObject({ name: 'Banana', qty: 1, unit: 'piece' })
  })
  it('returns no rows for text without a table', () => {
    expect(parsePastedMeal('hello there').rows).toHaveLength(0)
  })
})

describe('perUnit and checks', () => {
  it('converts a row to per-100 g values', () => {
    expect(perUnit({ name: 'Macaroni', qty: 60, unit: '100g', kcal: 222, p: 7.8, c: 44.8, f: 0.9 })).toEqual({ kcal: 370, p: 13, c: 74.7, f: 1.5 })
  })
  it('every row of the screenshot passes the calorie check', () => {
    expect(parsePastedMeal(TABS).rows.map(rowCheck).every((s) => s === 'ok')).toBe(true)
  })
  it('matches pantry ingredients by name and unit only', () => {
    expect(matchIngredient({ name: 'banana', qty: 1, unit: 'piece', kcal: 105, p: 1, c: 27, f: 0 }, SEED_INGREDIENTS)?.id).toBe('banana')
    // "Olive oil (tbsp)" is counted in pieces, so 10 ml olive oil is a new ingredient
    expect(matchIngredient({ name: 'Olive oil', qty: 10, unit: '100ml', kcal: 82, p: 0, c: 0, f: 9.1 }, SEED_INGREDIENTS)).toBeUndefined()
  })
})
