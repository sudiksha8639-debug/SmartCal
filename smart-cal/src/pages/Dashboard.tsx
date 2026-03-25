import { useMemo, useState } from 'react'
import type { FoodLog, SymptomLog, UserProfile, MealStyle, MealSource } from '../lib/types'
import {
  anemiaRiskPredictor,
  causalWeightExplanation,
  constraintBasedDiet,
  cyclePhaseForDate,
  digestionLearnedPatternText,
  digestionRiskPrediction,
  examModeNutrition,
  hydrationPatternDetection,
  hydrationTargetMl,
  hormoneSmartNutrition,
  dehydrationRiskScore,
  regionalFoodIntelligence
} from '../lib/ai/ai'

type Props = {
  profile: UserProfile
  foods: FoodLog[]
  symptoms: SymptomLog[]
  onGoTab: (tab: 'today' | 'meal' | 'symptoms' | 'insights' | 'profile') => void
}

function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function Dashboard({ profile, foods, symptoms, onGoTab }: Props) {
  const dateISO = todayISO()
  const phase = cyclePhaseForDate(profile, dateISO)

  const todaysSymptom = useMemo(
    () => symptoms.find((s) => s.dateISO === dateISO) ?? null,
    [symptoms, dateISO]
  )

  const todaysFoods = useMemo(() => foods.filter((f) => f.dateISO === dateISO), [foods, dateISO])
  const skippedMealsToday = todaysFoods.some((f) => f.skippedMealsToday)

  const [previewMealStyle, setPreviewMealStyle] = useState<MealStyle>('sabzi')
  const [previewMealSource, setPreviewMealSource] = useState<MealSource>('homemade')
  const [previewSpice, setPreviewSpice] = useState(7)
  const [previewOilMl, setPreviewOilMl] = useState(profile.foodModel.oilMlPerBowlSabzi)

  const targetMl = useMemo(() => {
    return hydrationTargetMl(profile, { dateISO, phase, symptomToday: todaysSymptom })
  }, [profile, dateISO, phase, todaysSymptom])

  const waterConsumedMl = todaysSymptom?.waterConsumedMl ?? 0

  const hydrationRisk = useMemo(() => {
    return dehydrationRiskScore(profile, {
      dateISO,
      targetMl,
      waterConsumedMl,
      symptomToday: todaysSymptom
    })
  }, [profile, dateISO, targetMl, waterConsumedMl, todaysSymptom])

  const digestionPreview = useMemo(() => {
    return digestionRiskPrediction(profile, {
      dateISO,
      phase,
      mealStyle: previewMealStyle,
      mealSource: previewMealSource,
      predictedSpiceLevel: previewSpice,
      predictedOilMl: previewOilMl,
      todaysSymptom,
      historyFoods: foods
    })
  }, [profile, dateISO, phase, previewMealStyle, previewMealSource, previewSpice, previewOilMl, todaysSymptom, foods])

  const hormone = useMemo(() => hormoneSmartNutrition(profile, phase), [profile, phase])

  const exam = useMemo(() => examModeNutrition(profile, dateISO), [profile, dateISO])
  const examSuggestions = exam.active ? (exam.suggestions ?? []) : []

  const constraints = useMemo(() => constraintBasedDiet(profile, { skippedMealsToday, dateISO }), [profile, skippedMealsToday, dateISO])

  const anemia = useMemo(() => anemiaRiskPredictor(profile, foods, symptoms), [profile, foods, symptoms])

  const weightCause = useMemo(() => causalWeightExplanation(profile, symptoms, dateISO), [profile, symptoms, dateISO])

  const hydrationPattern = useMemo(() => hydrationPatternDetection(profile, symptoms, dateISO), [profile, symptoms, dateISO])

  const regional = useMemo(() => regionalFoodIntelligence(profile, foods, dateISO), [profile, foods, dateISO])

  const learnedDigestionPattern = useMemo(() => digestionLearnedPatternText(profile, foods), [profile, foods])

  return (
    <div className="sc-grid3">
      <div className="sc-card" style={{ gridColumn: '1 / -1' }}>
        <div className="sc-card-title">
          <h3>Today AI</h3>
          <div className="sc-card-sub">
            {phase !== 'unknown' ? `Cycle phase: ${phase}` : 'Add last period date in Profile for cycle phase'}
          </div>
        </div>
        <div className="sc-kpiRow">
          <div className="sc-kpi">
            <div className="k">Hydration target</div>
            <div className="v">{targetMl} ml</div>
          </div>
          <div className="sc-kpi">
            <div className="k">Dehydration symptom risk</div>
            <div className="v">{hydrationRisk}/100</div>
          </div>
        </div>
        <div className="sc-help" style={{ marginTop: 10 }}>
          {todaysSymptom
            ? `You’ve logged ${waterConsumedMl} ml today.`
            : 'Log water + headaches/bloating to personalize dehydration & digestion predictions.'}
        </div>
        <div className="sc-btnrow" style={{ marginTop: 10 }}>
          <button className="sc-btn sc-btnPrimary" onClick={() => onGoTab('symptoms')} type="button">
            Log symptoms/water
          </button>
          <button className="sc-btn" onClick={() => onGoTab('meal')} type="button">
            Log a meal
          </button>
          <button className="sc-btn" onClick={() => onGoTab('insights')} type="button">
            See patterns
          </button>
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Hydration: dynamic intelligence</h3>
          <div className="sc-card-sub">Not “8 glasses”</div>
        </div>
        <div className="sc-metric" style={{ marginBottom: 10 }}>
          <div>
            <div className="label">Your target today</div>
            <div className="value">{targetMl} ml</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="label">Risk</div>
            <div className="value" style={{ fontSize: 22 }}>
              {hydrationRisk >= 70 ? 'High' : hydrationRisk >= 40 ? 'Moderate' : 'Low'}
            </div>
          </div>
        </div>
        <div className="sc-list">
          <div className="sc-li">{hydrationPattern.statement}</div>
          <div className="sc-li">
            {exam.active ? 'Exam week increases dehydration risk—hydrate in small sips.' : 'Hydration changes with cycle phase, sodium, and stress.'}
          </div>
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          <b>Before symptoms hit:</b> if your water is behind by 20–30%, consider a “small reset sip” and check sleep too.
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Digestive Prediction & Prevention</h3>
          <div className="sc-card-sub">Food → symptoms</div>
        </div>

        <div className="sc-form">
          <div className="sc-field">
            <div className="sc-label">Meal style</div>
            <select className="sc-select" value={previewMealStyle} onChange={(e) => setPreviewMealStyle(e.target.value as MealStyle)}>
              <option value="sabzi">Sabzi</option>
              <option value="dal">Dal</option>
              <option value="chole/rajma">Chole/Rajma</option>
              <option value="rice+dal">Rice+Dal</option>
              <option value="snack">Snack</option>
              <option value="breads">Breads</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="sc-field">
            <div className="sc-label">Source</div>
            <select className="sc-select" value={previewMealSource} onChange={(e) => setPreviewMealSource(e.target.value as MealSource)}>
              <option value="homemade">Homemade</option>
              <option value="street">Street</option>
              <option value="mess">Mess</option>
            </select>
          </div>
          <div className="sc-field">
            <div className="sc-label">Spice level (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={previewSpice} onChange={(e) => setPreviewSpice(Number(e.target.value))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Estimated oil (ml)</div>
            <input className="sc-input" type="number" min={0} max={60} value={previewOilMl} onChange={(e) => setPreviewOilMl(Number(e.target.value))} />
          </div>
        </div>

        <div className="sc-metric" style={{ marginTop: 12 }}>
          <div>
            <div className="label">Overall indigestion risk</div>
            <div className="value">{digestionPreview.overallRisk}/100</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="label">Bloating</div>
            <div className="value" style={{ fontSize: 22 }}>
              {digestionPreview.bloatingRisk}
            </div>
          </div>
        </div>

        <div className="sc-help" style={{ marginTop: 10 }}>
          {digestionPreview.diagnosticAngle}
        </div>

        <div className="sc-list" style={{ marginTop: 10 }}>
          {digestionPreview.suggestions.slice(0, 3).map((s, idx) => (
            <div key={idx} className="sc-li">
              {s}
            </div>
          ))}
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          <b>Learned pattern:</b> {learnedDigestionPattern}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Hormone-Smart Nutrition</h3>
          <div className="sc-card-sub">Cycle-aware</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">
            <b>Iron:</b> {hormone.ironAdvice}
          </div>
          <div className="sc-li">{hormone.pmsCravingPrediction}</div>
          {hormone.suggestions.slice(0, 3).map((s, idx) => (
            <div className="sc-li" key={idx}>
              {s}
            </div>
          ))}
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          Pro tip: track “what you ate” + “how bloated” for 7 days and the digestion model will personalize.
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Exam Mode Nutrition AI</h3>
          <div className="sc-card-sub">{exam.active ? 'Active' : 'Inactive'}</div>
        </div>
        <div className="sc-help">{exam.message}</div>
        <div className="sc-list" style={{ marginTop: 10 }}>
          {examSuggestions.length ? (
            examSuggestions.map((s, idx) => (
              <div className="sc-li" key={idx}>
                {s}
              </div>
            ))
          ) : (
            <div className="sc-li">
              Enable exam dates in <b>Profile</b> to unlock exam-mode meal + caffeine timing adjustments.
            </div>
          )}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Anemia Risk Predictor AI</h3>
          <div className="sc-card-sub">Pattern-based</div>
        </div>
        <div className="sc-metric" style={{ marginBottom: 10 }}>
          <div>
            <div className="label">Risk score</div>
            <div className="value">{anemia.score}/100</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="label">Band</div>
            <div className="value" style={{ fontSize: 22 }}>
              {anemia.riskBand}
            </div>
          </div>
        </div>
        <div className="sc-list">
          <div className="sc-li">
            <b>Fatigue avg:</b> {anemia.fatigueAvg}/10
          </div>
          <div className="sc-li">
            <b>Bleeding heavy avg:</b> {anemia.bloodLossAvg}/10
          </div>
          <div className="sc-li">
            <b>Iron-forward meals/week:</b> {anemia.ironPerWeekEstimate}
          </div>
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          <b>Iron foods:</b> {anemia.ironFoods.slice(0, 4).join(', ')}…
        </div>
        <div className="sc-list" style={{ marginTop: 10 }}>
          {anemia.suggestions.slice(0, 3).map((s, idx) => (
            <div className="sc-li" key={idx}>
              {s}
            </div>
          ))}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Causal Pattern Detection (weight)</h3>
          <div className="sc-card-sub">Explain “why”</div>
        </div>
        <div className="sc-help">{weightCause.explanation}</div>
        <div className="sc-hr" />
        <div className="sc-help">
          <b>Best way to improve accuracy:</b> log weight + bloating + sodium rating on the same days for 1 week.
        </div>
      </div>

      <div className="sc-card" style={{ gridColumn: '1 / -1' }}>
        <div className="sc-card-title">
          <h3>Context-Aware Regional Food Intelligence</h3>
          <div className="sc-card-sub">{regional.phase !== 'unknown' ? `Cycle influence: ${regional.phase}` : 'Add last period date'}</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">{regional.unitText}</div>
          <div className="sc-li">
            Learned multipliers — Sabzi oil ×{regional.learned.sabziOilMlMultiplier.toFixed(2)} · Sabzi calories ×{regional.learned.sabziCaloriesMultiplier.toFixed(2)} · Street calories ×{regional.learned.streetCaloriesMultiplier.toFixed(2)}
          </div>
          {regional.todaysAdjustments.length ? (
            regional.todaysAdjustments.map((x) => (
              <div className="sc-li" key={x.id}>
                <b>{x.mealName}:</b> adjusted oil ~{x.oilAdjustedMl}ml · refined calories ~{x.caloriesAdjusted}
              </div>
            ))
          ) : (
            <div className="sc-li">
              Log 1–2 meals to see your “family pattern” corrections show up here.
            </div>
          )}
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          <b>Constraint realism:</b> {constraints.suggestions[0]}
        </div>
        <div className="sc-btnrow">
          <button className="sc-btn sc-btnPrimary" onClick={() => onGoTab('profile')} type="button">
            Improve constraints/profile
          </button>
          <button className="sc-btn" onClick={() => onGoTab('meal')} type="button">
            Log food + spice
          </button>
        </div>
      </div>
    </div>
  )
}

