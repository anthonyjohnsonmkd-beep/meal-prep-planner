import { ClipboardPaste, Info, Sparkles, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BackButton, Footer, Label, MacroChips, Page, TYPE_ICON } from '../components/ui'
import { TYPES, typeInfo } from '../lib/constants'
import { dayName, todayKey } from '../lib/dates'
import { emptyMicros, perText, r0, r1 } from '../lib/nutrition'
import { matchIngredient, parsePastedMeal, perUnit, rowCheck } from '../lib/importMeal'
import { useData } from '../lib/store'
import type { MealType } from '../lib/types'
import { useUI } from '../lib/ui'

export default function ImportMeal() {
  const { libType, day, set, back, tab, say } = useUI()
  const ings = useData((s) => s.ings)
  const { saveIngredient, saveMeal, addEntries } = useData.getState()
  const [text, setText] = useState('')
  const [name, setName] = useState<string | null>(null)
  const [type, setType] = useState<MealType>(libType)
  const parsed = useMemo(() => parsePastedMeal(text), [text])
  const rows = parsed.rows
  const mealName = name ?? parsed.name
  const total = rows.reduce((a, r) => ({ kcal: a.kcal + r.kcal, p: a.p + r.p, c: a.c + r.c, f: a.f + r.f }), { kcal: 0, p: 0, c: 0, f: 0 })
  const matches = rows.map((r) => matchIngredient(r, ings))
  const newCount = matches.filter((m) => !m).length
  const ty = typeInfo(type)

  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText()
      if (!t.trim()) return say('The clipboard is empty. Copy the meal first')
      setText(t)
      setName(null)
    } catch {
      say('Long-press the box below and tap Paste')
    }
  }

  const save = (addToday: boolean) => {
    if (!rows.length) return
    if (!mealName.trim()) return say('Give the meal a name')
    const items = rows.map((r, i) => {
      const found = matches[i]
      if (found) return { ing: found.id, qty: r.qty }
      const per = perUnit(r)
      const id = saveIngredient({ name: r.name, unit: r.unit, cat: 'other', ...per, m: emptyMicros() })
      return { ing: id, qty: r.qty }
    })
    const id = saveMeal({ name: mealName.trim(), type, items })
    const meal = useData.getState().meals.find((m) => m.id === id)!
    set({ libType: type })
    if (addToday) {
      const k = day < todayKey() ? todayKey() : day
      addEntries([k], meal, meal.items)
      set({ day: k })
      tab('home')
      return say(`${meal.name} saved and added to ${dayName(k)}`)
    }
    back()
    say(`${meal.name} saved to ${ty.label}${newCount ? ` with ${newCount} new ${newCount === 1 ? 'ingredient' : 'ingredients'}` : ''}`)
  }

  return (
    <Page className="pb-48 slide">
      <header className="pt-safe px-4 pb-3 flex items-center gap-3">
        <BackButton close />
        <h1 className="text-[22px] font-semibold">Paste a meal</h1>
      </header>
      <main className="px-4 space-y-5">
        <section className="space-y-2">
          <p className="text-[13px] opacity-70 px-1">
            Copy a meal table (ingredient, quantity, kcal, protein, carbs, fat) from a chat, note or website, and paste it here.
            Ingredients you don't have yet are added to your pantry.
          </p>
          <button type="button" className="tap w-full h-12 rounded-[16px] btn-warm text-[15px] font-bold flex items-center justify-center gap-2" onClick={pasteFromClipboard}>
            <ClipboardPaste size={18} />Paste from clipboard
          </button>
          <label htmlFor="paste-box" className="sr-only">Pasted meal</label>
          <textarea id="paste-box" rows={rows.length ? 3 : 8} value={text} onChange={(e) => { setText(e.target.value); setName(null) }}
            placeholder={'High-Protein Tuna Pasta Salad\nMacaroni (uncooked)   60 g   222   7.8 g   44.8 g   0.9 g\n…'}
            className="field w-full rounded-[18px] soft border-2 px-4 py-3 text-[13px] leading-relaxed outline-none resize-none placeholder:text-forest-900/30" />
          {text.trim() && !rows.length && (
            <div className="rounded-[16px] bg-peach px-4 py-3 text-[13px] flex gap-2.5">
              <TriangleAlert size={16} className="text-amber shrink-0 mt-0.5" />
              <span>No ingredient rows found. Each ingredient needs its name, quantity (like 60 g), kcal, protein, carbs and fat.</span>
            </div>
          )}
        </section>

        {rows.length > 0 && (
          <>
            <section>
              <Label>Meal</Label>
              <label htmlFor="import-name" className="field mt-2 h-14 px-4 rounded-[18px] soft border-2 flex items-center">
                <span className="sr-only">Meal name</span>
                <input id="import-name" className="w-full text-[18px] font-semibold placeholder:text-forest-900/30" placeholder="Name the meal" value={mealName} onChange={(e) => setName(e.target.value)} />
              </label>
              <div className="flex gap-2 mt-3 overflow-x-auto">
                {TYPES.map((x) => {
                  const Icon = TYPE_ICON[x.id]
                  const on = type === x.id
                  return (
                    <button key={x.id} type="button" aria-pressed={on} onClick={() => setType(x.id)}
                      className={`tap shrink-0 h-9 pl-1.5 pr-3.5 rounded-full text-[13px] font-bold flex items-center gap-1.5 ${on ? 'btn-dark' : 'soft'}`}>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: x.grad, color: x.fg }}><Icon size={13} /></span>{x.label}
                    </button>
                  )
                })}
              </div>
            </section>

            <section>
              <div className="flex justify-between items-baseline"><Label>Ingredients</Label><span className="text-[12px] opacity-60">{rows.length} found · {newCount} new</span></div>
              <div className="card divide-y divide-forest-900/5 mt-2">
                {rows.map((r, i) => {
                  const found = matches[i]
                  const per = perUnit(r)
                  const bad = rowCheck(r) === 'mismatch'
                  return (
                    <div key={i} className="px-4 py-3">
                      <div className="flex justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[15px] font-bold truncate">{r.name}</div>
                          <div className="text-[12px] opacity-60">{r.unit === 'piece' ? `${r.qty} ${r.qty === 1 ? 'piece' : 'pieces'}` : `${r1(r.qty)} ${r.unit === '100ml' ? 'ml' : 'g'}`}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[17px] font-normal leading-none">{r0(r.kcal)}</div>
                          <div className="text-[11px] opacity-60 mt-0.5">kcal</div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <MacroChips t={r} small decimals />
                        {found ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(22,101,52,.12)', color: '#166534' }}>In your pantry</span>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-peach text-[#B5561F]">New · {per.kcal} kcal/{perText(r.unit)}</span>
                        )}
                      </div>
                      {bad && <p className="text-[12px] text-[#B5561F] font-semibold mt-1.5">Calories don't match these macros. Check this row before saving.</p>}
                    </div>
                  )
                })}
              </div>
              <div className="mt-2 px-1 text-[12px] opacity-60 flex gap-1.5">
                <Info size={14} className="shrink-0 mt-px" />
                <span>
                  New ingredients are saved per {rows.some((r) => r.unit === '100ml') ? '100 g / 100 ml' : '100 g'} as raw values, filed under Other, without micronutrients.
                  {matches.some(Boolean) ? ' Ingredients already in your pantry keep your own values.' : ''} You can edit them in the Pantry.
                </span>
              </div>
            </section>
          </>
        )}
      </main>

      {rows.length > 0 && (
        <Footer>
          <div className="rounded-[20px] hero px-4 py-3 flex items-center justify-between">
            <div><span className="text-[26px] font-light">{r0(total.kcal)}</span><span className="text-[13px] opacity-60"> kcal total</span></div>
            <MacroChips t={total} />
          </div>
          <div className="flex gap-2">
            <button type="button" className="tap flex-1 h-14 rounded-[18px] tint text-[15px] font-bold" onClick={() => save(false)}>Save to {ty.label}</button>
            <button type="button" className="tap flex-1 h-14 rounded-[18px] btn-dark text-[15px] font-bold flex items-center justify-center gap-1.5" onClick={() => save(true)}>
              <Sparkles size={16} />Save &amp; add today
            </button>
          </div>
        </Footer>
      )}
    </Page>
  )
}
