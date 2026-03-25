import type { FoodLog, SymptomLog, UserProfile } from '../lib/types'
import {
  anemiaRiskPredictor,
  causalWeightExplanation,
  constraintBasedDiet,
  cyclePhaseForDate,
  digestionLearnedPatternText,
  examModeNutrition,
  hydrationPatternDetection,
  hydrationTargetMl,
  hormoneSmartNutrition,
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

export default function Insights({ profile, foods, symptoms, onGoTab }: Props) {
  const dateISO = todayISO()
  const phase = cyclePhaseForDate(profile, dateISO)

  const todaysSymptom = symptoms.find((s) => s.dateISO === dateISO) ?? null

  const todaysFoods = foods.filter((f) => f.dateISO === dateISO)
  const skippedMealsToday = todaysFoods.some((f) => f.skippedMealsToday)

  const waterTarget = hydrationTargetMl(profile, { dateISO, phase, symptomToday: todaysSymptom })
  const hydrationPattern = hydrationPatternDetection(profile, symptoms, dateISO)

  const hormone = hormoneSmartNutrition(profile, phase)
  const exam = examModeNutrition(profile, dateISO)
  const examSuggestions = exam.active ? (exam.suggestions ?? []) : []
  const constraints = constraintBasedDiet(profile, { skippedMealsToday, dateISO })
  const anemia = anemiaRiskPredictor(profile, foods, symptoms)
  const weightExplain = causalWeightExplanation(profile, symptoms, dateISO)
  const learnedDigestPattern = digestionLearnedPatternText(profile, foods)
  const regional = regionalFoodIntelligence(profile, foods, dateISO)

  const latestFood = todaysFoods[0] ?? null

  return (
    <div className="sc-grid2">
      <div className="sc-card" style={{ alignSelf: 'start' }}>
        <div className="sc-card-title">
          <h3>AI insights</h3>
          <div className="sc-card-sub">Explain patterns, not just calories</div>
        </div>
        <div className="sc-help">
          {phase !== 'unknown' ? (
            <>
              Today is <b>{phase}</b>. Your recommendations combine cycle phase, hydration, digestion signals, and constraints.
            </>
          ) : (
            <>
              Add your last period date in <b>Profile</b> to unlock accurate cycle-aware predictions.
            </>
          )}
        </div>
        <div className="sc-btnrow">
          <button className="sc-btn sc-btnPrimary" onClick={() => onGoTab('today')} type="button">
            Back to Today
          </button>
          <button className="sc-btn" onClick={() => onGoTab('meal')} type="button">
            Log meal
          </button>
          <button className="sc-btn" onClick={() => onGoTab('symptoms')} type="button">
            Log symptoms
          </button>
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Why your body feels the way it does</h3>
          <div className="sc-card-sub">Digestive + hydration + weight</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">
            <b>Hydration intelligence:</b> target {waterTarget}ml. {hydrationPattern.statement}
          </div>
          <div className="sc-li">
            <b>Digestive pattern:</b> {learnedDigestPattern}
          </div>
          <div className="sc-li">
            <b>Weight explanation:</b> {weightExplain.explanation}
          </div>
          <div className="sc-li">
            <b>Latest logged meal:</b>{' '}
            {latestFood
              ? `${latestFood.mealName} (${latestFood.mealSource}/${latestFood.mealStyle}), spice ${latestFood.spiceLevel}/10`
              : 'Log a meal to connect food → symptoms.'}
          </div>
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Hormone-Smart Nutrition</h3>
          <div className="sc-card-sub">Cycle phase → advice</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">{hormone.ironAdvice}</div>
          <div className="sc-li">{hormone.pmsCravingPrediction}</div>
          {hormone.suggestions.slice(0, 3).map((s, idx) => (
            <div className="sc-li" key={idx}>
              {s}
            </div>
          ))}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Constraint-Based Diet</h3>
          <div className="sc-card-sub">Budget + hostel reality</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">
            Budget tier: <b>{constraints.budgetTier}</b>
          </div>
          {constraints.suggestions.map((s, idx) => (
            <div className="sc-li" key={idx}>
              {s}
            </div>
          ))}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Regional Food Intelligence</h3>
          <div className="sc-card-sub">Household learning</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">{regional.unitText}</div>
          <div className="sc-li">
            Multipliers: Sabzi oil ×{regional.learned.sabziOilMlMultiplier.toFixed(2)} · Sabzi calories ×{regional.learned.sabziCaloriesMultiplier.toFixed(2)} · Street ×{regional.learned.streetCaloriesMultiplier.toFixed(2)}
          </div>
          {todaysFoods.length ? (
            todaysFoods.slice(0, 4).map((f) => (
              <div key={f.id} className="sc-li">
                {f.mealName}: spice {f.spiceLevel}/10, oil {f.oilEstimateMl}ml, est {f.estimatedCalories} kcal{f.digestion ? `, bloating ${f.digestion.bloating}/10` : ''}
              </div>
            ))
          ) : (
            <div className="sc-li">Log 1–2 meals to activate your personalized regional estimation.</div>
          )}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Exam Mode Nutrition AI</h3>
          <div className="sc-card-sub">Caffeine timing + crash avoidance</div>
        </div>
        <div className="sc-help">{exam.message}</div>
        <div className="sc-list">
          {examSuggestions.length ? (
            examSuggestions.slice(0, 4).map((s, idx) => (
              <div className="sc-li" key={idx}>
                {s}
              </div>
            ))
          ) : (
            <div className="sc-li">
              Not in exam window. Enable exam dates in <b>Profile</b> for brain-mode caffeine + meal adjustments.
            </div>
          )}
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>Anemia Risk Predictor</h3>
          <div className="sc-card-sub">Fatigue + period signals</div>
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
          {anemia.suggestions.slice(0, 4).map((s, idx) => (
            <div className="sc-li" key={idx}>
              {s}
            </div>
          ))}
          <div className="sc-li">
            <b>Iron-forward affordable foods:</b> {anemia.ironFoods.slice(0, 6).join(', ')}
          </div>
        </div>
      </div>
    </div>
  )
}

