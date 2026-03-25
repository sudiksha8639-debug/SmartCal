import { useMemo, useState } from 'react'
import type { FoodLog, MealSource, MealStyle, UserProfile } from '../lib/types'
import { addFoodLog } from '../lib/storage'
import { calibrateFoodModel, cyclePhaseForDate } from '../lib/ai/ai'

type Props = {
  profile: UserProfile
  foods: FoodLog[]
  onSaved: () => void
  onProfileUpdate: (p: UserProfile) => void
}

function uid() {
  return globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2)
}

function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function baseCaloriesForMeal(style: MealStyle, source: MealSource, servings: number, oilMl: number) {
  const oilKcal = oilMl * 8.6
  const mealBase = (() => {
    if (style === 'sabzi') return 220
    if (style === 'dal') return 180
    if (style === 'chole/rajma') return 240
    if (style === 'rice+dal') return 280
    if (style === 'snack') return 200
    if (style === 'breads') return 240
    return 220
  })()

  const sourceAdjust = source === 'street' ? 1.12 : source === 'mess' ? 1.05 : 1
  return Math.round((mealBase * servings + oilKcal) * sourceAdjust)
}

export default function MealLog({ profile, foods, onSaved, onProfileUpdate }: Props) {
  const dateISO = todayISO()
  const phase = cyclePhaseForDate(profile, dateISO)

  const [mealSource, setMealSource] = useState<MealSource>('homemade')
  const [mealStyle, setMealStyle] = useState<MealStyle>('sabzi')
  const [mealName, setMealName] = useState('Sabzi')
  const [servings, setServings] = useState(1)
  const [spiceLevel, setSpiceLevel] = useState(profile.foodModel.spiceBaseline)

  const defaultOilMl = useMemo(() => {
    if (mealSource === 'homemade' && mealStyle === 'sabzi') return Math.round(profile.foodModel.oilMlPerBowlSabzi * servings)
    if (mealSource === 'street') return Math.round(profile.foodModel.oilMlPerBowlSabzi * 1.2 * servings)
    if (mealStyle === 'dal') return Math.round(profile.foodModel.oilMlPerBowlSabzi * 0.75 * servings)
    return Math.round(profile.foodModel.oilMlPerBowlSabzi * 0.8 * servings)
  }, [mealSource, mealStyle, profile.foodModel.oilMlPerBowlSabzi, servings])

  const [oilEstimateMl, setOilEstimateMl] = useState<number>(defaultOilMl)

  const [estimatedCalories, setEstimatedCalories] = useState<number>(() =>
    baseCaloriesForMeal('sabzi', 'homemade', 1, profile.foodModel.oilMlPerBowlSabzi)
  )

  const [skipMealsToday, setSkipMealsToday] = useState(false)

  const [includeCalibration, setIncludeCalibration] = useState(false)
  const [oilActualMl, setOilActualMl] = useState<number>(0)
  const [actualCalories, setActualCalories] = useState<number>(0)

  const [includeDigestion, setIncludeDigestion] = useState(false)
  const [bloating, setBloating] = useState<number>(0)
  const [acidReflux, setAcidReflux] = useState<number>(0)
  const [ibsLike, setIbsLike] = useState<number>(0)
  const [fatigue, setFatigue] = useState<number>(0)
  const [headaches, setHeadaches] = useState<number>(0)

  const syncDefaults = () => {
    setOilEstimateMl(defaultOilMl)
    setEstimatedCalories(baseCaloriesForMeal(mealStyle, mealSource, servings, defaultOilMl))
  }

  const onChangeStyleOrSource = (nextSource: MealSource, nextStyle: MealStyle) => {
    setMealSource(nextSource)
    setMealStyle(nextStyle)
    // Reset name/spice to feel natural
    setMealName(() => {
      if (nextStyle === 'sabzi') return 'Sabzi'
      if (nextStyle === 'dal') return 'Dal'
      if (nextStyle === 'chole/rajma') return 'Chole/Rajma'
      if (nextStyle === 'rice+dal') return 'Rice+Dal'
      if (nextStyle === 'snack') return 'Snack'
      if (nextStyle === 'breads') return 'Breads'
      return 'Meal'
    })
    setSpiceLevel(profile.foodModel.spiceBaseline)
    setTimeout(syncDefaults, 0)
  }

  const submit = () => {
    const sanitizedSpice = Math.round(Math.max(0, Math.min(10, spiceLevel)))
    const sanitizedServings = Math.max(0.2, Math.round(servings * 10) / 10)

    const log: FoodLog = {
      id: uid(),
      createdAtISO: new Date().toISOString(),
      dateISO,
      mealSource,
      mealStyle,
      mealName: mealName.trim() || 'Meal',
      servings: sanitizedServings,
      spiceLevel: sanitizedSpice,
      oilEstimateMl: Math.round(Math.max(0, oilEstimateMl)),
      oilActualMl: includeCalibration && oilActualMl > 0 ? Math.round(oilActualMl) : null,
      estimatedCalories: Math.round(Math.max(0, estimatedCalories)),
      actualCalories: includeCalibration && actualCalories > 0 ? Math.round(actualCalories) : null,
      skippedMealsToday: skipMealsToday || undefined,
      digestion: includeDigestion
        ? {
            bloating: Math.round(Math.max(0, Math.min(10, bloating))),
            acidReflux: Math.round(Math.max(0, Math.min(10, acidReflux))),
            ibsLike: Math.round(Math.max(0, Math.min(10, ibsLike))),
            fatigue: Math.round(Math.max(0, Math.min(10, fatigue))),
            headaches: Math.round(Math.max(0, Math.min(10, headaches)))
          }
        : undefined
    }

    // Apply learning multipliers when calibration data exists.
    const updated = calibrateFoodModel(profile, log)
    onProfileUpdate(updated)

    addFoodLog(log)
    onSaved()
  }

  return (
    <div className="sc-grid2">
      <div className="sc-card" style={{ alignSelf: 'start' }}>
        <div className="sc-card-title">
          <h3>Log a meal</h3>
          <div className="sc-card-sub">{phase !== 'unknown' ? `Cycle: ${phase}` : 'Cycle phase unknown'}</div>
        </div>
        <div className="sc-help">
          This is where “family cooking intelligence” starts: the app learns your oil + calories + digestion response patterns.
        </div>
        <div className="sc-hr" />

        <div className="sc-form">
          <div className="sc-field">
            <div className="sc-label">Meal source</div>
            <select className="sc-select" value={mealSource} onChange={(e) => onChangeStyleOrSource(e.target.value as MealSource, mealStyle)}>
              <option value="homemade">Homemade</option>
              <option value="street">Street food</option>
              <option value="mess">Mess</option>
            </select>
          </div>

          <div className="sc-field">
            <div className="sc-label">Meal style</div>
            <select className="sc-select" value={mealStyle} onChange={(e) => onChangeStyleOrSource(mealSource, e.target.value as MealStyle)}>
              <option value="sabzi">Sabzi</option>
              <option value="dal">Dal</option>
              <option value="chole/rajma">Chole/Rajma</option>
              <option value="rice+dal">Rice+Dal</option>
              <option value="snack">Snack</option>
              <option value="breads">Breads</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Meal name</div>
            <input className="sc-input" value={mealName} onChange={(e) => setMealName(e.target.value)} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Servings (bowl/plate count)</div>
            <input className="sc-input" type="number" min={0.2} step={0.5} value={servings} onChange={(e) => setServings(Number(e.target.value))} onBlur={syncDefaults} />
            <div className="sc-help">1 bowl ≈ {Math.round(profile.foodModel.bowlMl)} ml in your profile.</div>
          </div>

          <div className="sc-field">
            <div className="sc-label">Spice level (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={spiceLevel} onChange={(e) => setSpiceLevel(Number(e.target.value))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Oil estimate (ml)</div>
            <input className="sc-input" type="number" min={0} max={60} value={oilEstimateMl} onChange={(e) => setOilEstimateMl(Number(e.target.value))} />
            <div className="sc-help">Adjust if your household oil is different from the baseline.</div>
          </div>

          <div className="sc-field">
            <div className="sc-label">Estimated calories</div>
            <input className="sc-input" type="number" min={0} max={2500} value={estimatedCalories} onChange={(e) => setEstimatedCalories(Number(e.target.value))} />
          </div>

          <div className="sc-field wide">
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={skipMealsToday} onChange={(e) => setSkipMealsToday(e.target.checked)} />{' '}
              I skipped meals today (constraint-based recovery)
            </label>
          </div>

          <div className="sc-field wide">
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={includeCalibration} onChange={(e) => setIncludeCalibration(e.target.checked)} />{' '}
              Optional: calibrate with actual oil/calories
            </label>
          </div>

          {includeCalibration && (
            <>
              <div className="sc-field">
                <div className="sc-label">Actual oil (ml)</div>
                <input className="sc-input" type="number" min={0} max={60} value={oilActualMl} onChange={(e) => setOilActualMl(Number(e.target.value))} />
              </div>
              <div className="sc-field">
                <div className="sc-label">Actual calories (if known)</div>
                <input className="sc-input" type="number" min={0} max={2500} value={actualCalories} onChange={(e) => setActualCalories(Number(e.target.value))} />
              </div>
            </>
          )}

          <div className="sc-field wide">
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={includeDigestion} onChange={(e) => setIncludeDigestion(e.target.checked)} />{' '}
              Optional: log how this meal affected you
            </label>
          </div>

          {includeDigestion && (
            <>
              <div className="sc-field">
                <div className="sc-label">Bloating (0–10)</div>
                <input className="sc-input" type="number" min={0} max={10} value={bloating} onChange={(e) => setBloating(Number(e.target.value))} />
              </div>
              <div className="sc-field">
                <div className="sc-label">Acid reflux (0–10)</div>
                <input className="sc-input" type="number" min={0} max={10} value={acidReflux} onChange={(e) => setAcidReflux(Number(e.target.value))} />
              </div>
              <div className="sc-field">
                <div className="sc-label">IBS-like symptoms (0–10)</div>
                <input className="sc-input" type="number" min={0} max={10} value={ibsLike} onChange={(e) => setIbsLike(Number(e.target.value))} />
              </div>
              <div className="sc-field">
                <div className="sc-label">Fatigue (0–10)</div>
                <input className="sc-input" type="number" min={0} max={10} value={fatigue} onChange={(e) => setFatigue(Number(e.target.value))} />
              </div>
              <div className="sc-field">
                <div className="sc-label">Headaches (0–10)</div>
                <input className="sc-input" type="number" min={0} max={10} value={headaches} onChange={(e) => setHeadaches(Number(e.target.value))} />
              </div>
            </>
          )}

          <div className="sc-btnrow">
            <button className="sc-btn sc-btnPrimary" type="button" onClick={submit}>
              Save meal
            </button>
            <button className="sc-btn" type="button" onClick={() => onSaved()}>
              Refresh
            </button>
          </div>

          <div className="sc-help">
            Tip: For best digestion prediction, log spice + optional bloating rating (especially during luteal phase).
          </div>
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Today’s recent meals</h3>
          <div className="sc-card-sub">{foods.filter((f) => f.dateISO === dateISO).length} entries</div>
        </div>
        <div className="sc-list">
          {foods.filter((f) => f.dateISO === dateISO).slice(0, 6).map((f) => (
            <div className="sc-li" key={f.id}>
              <b>{f.mealName}</b> · {f.mealSource}/{f.mealStyle} · spice {f.spiceLevel}/10 · oil {f.oilEstimateMl}ml · est {f.estimatedCalories} kcal
              {f.digestion ? ` · bloating ${f.digestion.bloating}/10` : ''}
            </div>
          ))}
          {!foods.filter((f) => f.dateISO === dateISO).length && (
            <div className="sc-li">No meals logged yet today. Add your first meal to start personal learning.</div>
          )}
        </div>
      </div>
    </div>
  )
}

