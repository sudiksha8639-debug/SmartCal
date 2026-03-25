import { useMemo, useState } from 'react'
import type { UserProfile } from '../lib/types'
import { hydrationTargetMl } from '../lib/ai/ai'

type Props = {
  onComplete: (profile: UserProfile) => void
}

function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function Onboarding({ onComplete }: Props) {
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const [profileDraft, setProfileDraft] = useState<UserProfile>(() => {
    return {
      createdAtISO: new Date().toISOString(),
      displayName: 'College student',
      lifestyle: {
        weightKg: 56,
        climate: 'moderate',
        activityLevel: 'medium',
        sleepHours: 6.5,
        stressLevel: 6,
        saltIntakeHigh: false
      },
      cycle: {
        cycleLengthDays: 28,
        periodLengthDays: 5,
        lastPeriodStartISO: null,
        pmsStartDayOffset: 5,
        pcos: false,
        typicalBleedingHeavy: false,
        typicalCrampSeverity: 5
      },
      constraints: {
        budgetPerDayINR: 160,
        hostelOrMess: true,
        cookingTimeAvailable: false,
        ingredientAccess: true
      },
      foodModel: {
        primaryCuisineTag: 'North Indian',
        bowlMl: 420,
        oilMlPerBowlSabzi: 10,
        spiceBaseline: 6,
        multipliers: {
          sabziOilMlMultiplier: 1,
          sabziCaloriesMultiplier: 1,
          streetCaloriesMultiplier: 1
        }
      },
      preferences: {
        diet: 'veg',
        spicePreference: 6,
        caffeineLatestHour24: 20
      },
      examMode: {
        enabled: false,
        examStartISO: null,
        examEndISO: null
      },
      iron: {
        knownIronDeficiency: false
      }
    }
  })

  const phasePreview = useMemo(() => {
    if (!profileDraft.cycle.lastPeriodStartISO) return 'unknown'
    // Simple: hydrate preview using hydration target only
    return 'luteal' as const
  }, [profileDraft.cycle.lastPeriodStartISO])

  const approxHydration = useMemo(() => {
    return hydrationTargetMl(profileDraft, {
      dateISO: todayISO(),
      phase: phasePreview
    })
  }, [profileDraft, phasePreview])

  const steps = [
    { title: 'Basics & constraints', subtitle: 'Make recommendations realistic for your day.' },
    { title: 'Cycle-smart settings', subtitle: 'Unlock hormone-aware nutrition + cravings.' },
    { title: 'Household food intelligence', subtitle: 'Normalize “1 bowl sabzi”, oil variance & spice.' },
    { title: 'Exam + iron safety', subtitle: 'Focus mode + anemia risk guidance.' }
  ]

  const next = () => {
    setError(null)
    if (step === 1 && !profileDraft.cycle.lastPeriodStartISO) {
      // We allow missing last period date, but it reduces predictive power.
    }
    setStep((s) => Math.min(steps.length - 1, s + 1))
  }

  const back = () => {
    setError(null)
    setStep((s) => Math.max(0, s - 1))
  }

  const submit = () => {
    setError(null)

    if (!profileDraft.displayName.trim()) {
      setError('Please enter a name.')
      return
    }
    if (profileDraft.lifestyle.weightKg < 30) {
      setError('Weight looks too low—check the number.')
      return
    }
    if (profileDraft.foodModel.bowlMl < 200 || profileDraft.foodModel.bowlMl > 800) {
      setError('Bowl size should be roughly 200–800 ml.')
      return
    }

    onComplete(profileDraft)
  }

  return (
    <div className="sc-grid2">
      <div className="sc-card">
        <div className="sc-card-title">
          <h3>{steps[step]?.title ?? 'Setup'}</h3>
          <div className="sc-card-sub">Step {step + 1}/{steps.length}</div>
        </div>
        <div className="sc-help" style={{ marginBottom: 12 }}>
          {steps[step]?.subtitle}
        </div>

        {step === 0 && (
          <div className="sc-form">
            <div className="sc-field wide">
              <div className="sc-label">Your name</div>
              <input
                className="sc-input"
                value={profileDraft.displayName}
                onChange={(e) => setProfileDraft((p) => ({ ...p, displayName: e.target.value }))}
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Weight (kg)</div>
              <input
                className="sc-input"
                type="number"
                min={30}
                max={150}
                value={profileDraft.lifestyle.weightKg}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    lifestyle: { ...p.lifestyle, weightKg: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Climate</div>
              <select
                className="sc-select"
                value={profileDraft.lifestyle.climate}
                onChange={(e) => setProfileDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, climate: e.target.value as 'hot' | 'moderate' | 'cool' } }))}
              >
                <option value="hot">Hot</option>
                <option value="moderate">Moderate</option>
                <option value="cool">Cool</option>
              </select>
            </div>

            <div className="sc-field">
              <div className="sc-label">Activity</div>
              <select
                className="sc-select"
                value={profileDraft.lifestyle.activityLevel}
                onChange={(e) => setProfileDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, activityLevel: e.target.value as 'low' | 'medium' | 'high' } }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="sc-field">
              <div className="sc-label">Avg sleep (hours)</div>
              <input
                className="sc-input"
                type="number"
                step={0.5}
                min={3}
                max={10}
                value={profileDraft.lifestyle.sleepHours}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    lifestyle: { ...p.lifestyle, sleepHours: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Stress (0–10)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={10}
                value={profileDraft.lifestyle.stressLevel}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    lifestyle: { ...p.lifestyle, stressLevel: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field wide">
              <div className="sc-hlabel">Salt intake</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.lifestyle.saltIntakeHigh}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      lifestyle: { ...p.lifestyle, saltIntakeHigh: e.target.checked }
                    }))
                  }
                />{' '}
                High sodium / salty days
              </label>
            </div>

            <div className="sc-field">
              <div className="sc-label">Budget / day (INR)</div>
              <input
                className="sc-input"
                type="number"
                min={40}
                max={600}
                value={profileDraft.constraints.budgetPerDayINR}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    constraints: { ...p.constraints, budgetPerDayINR: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Hostel/Mess lifestyle</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.constraints.hostelOrMess}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      constraints: { ...p.constraints, hostelOrMess: e.target.checked }
                    }))
                  }
                />{' '}
                Yes
              </label>
            </div>

            <div className="sc-field">
              <div className="sc-label">Cooking time available</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.constraints.cookingTimeAvailable}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      constraints: { ...p.constraints, cookingTimeAvailable: e.target.checked }
                    }))
                  }
                />{' '}
                Yes
              </label>
            </div>

            <div className="sc-field wide">
              <div className="sc-label">Ingredient access</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.constraints.ingredientAccess}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      constraints: { ...p.constraints, ingredientAccess: e.target.checked }
                    }))
                  }
                />{' '}
                Yes (you can access specific ingredients)
              </label>
            </div>

            <div className="sc-card" style={{ padding: 12, gridColumn: '1 / -1', background: 'color-mix(in oklab, var(--accent-bg) 22%, transparent)' }}>
              <div className="sc-help">
                Approx hydration target preview: <b>~{approxHydration} ml/day</b>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="sc-form">
            <div className="sc-field">
              <div className="sc-label">Diet</div>
              <select
                className="sc-select"
                value={profileDraft.preferences.diet}
                onChange={(e) => setProfileDraft((p) => ({ ...p, preferences: { ...p.preferences, diet: e.target.value as 'veg' | 'eggetarian' | 'nonveg' } }))}
              >
                <option value="veg">Veg</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-veg</option>
              </select>
            </div>

            <div className="sc-field">
              <div className="sc-label">Spice preference (0–10)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={10}
                value={profileDraft.preferences.spicePreference}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    preferences: { ...p.preferences, spicePreference: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Cycle length (days)</div>
              <input
                className="sc-input"
                type="number"
                min={20}
                max={45}
                value={profileDraft.cycle.cycleLengthDays}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    cycle: { ...p.cycle, cycleLengthDays: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Period length (days)</div>
              <input
                className="sc-input"
                type="number"
                min={2}
                max={10}
                value={profileDraft.cycle.periodLengthDays}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    cycle: { ...p.cycle, periodLengthDays: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field wide">
              <div className="sc-label">Last period start date</div>
              <input
                className="sc-input"
                type="date"
                value={profileDraft.cycle.lastPeriodStartISO ?? ''}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    cycle: { ...p.cycle, lastPeriodStartISO: e.target.value ? e.target.value : null }
                  }))
                }
              />
              <div className="sc-help">
                Leave empty if you don’t know—cycle-aware features will be less precise.
              </div>
            </div>

            <div className="sc-field">
              <div className="sc-label">PMS starts ~days before period</div>
              <input
                className="sc-input"
                type="number"
                min={2}
                max={10}
                value={profileDraft.cycle.pmsStartDayOffset}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    cycle: { ...p.cycle, pmsStartDayOffset: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">PCOS / hormone variation</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.cycle.pcos}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      cycle: { ...p.cycle, pcos: e.target.checked }
                    }))
                  }
                />{' '}
                Yes
              </label>
            </div>

            <div className="sc-field wide">
              <div className="sc-label">Typical bleeding heavy?</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.cycle.typicalBleedingHeavy}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      cycle: { ...p.cycle, typicalBleedingHeavy: e.target.checked }
                    }))
                  }
                />{' '}
                Yes (helps anemia risk prediction)
              </label>
            </div>

            <div className="sc-field">
              <div className="sc-label">Cramp severity (0–10)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={10}
                value={profileDraft.cycle.typicalCrampSeverity}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    cycle: { ...p.cycle, typicalCrampSeverity: Number(e.target.value) }
                  }))
                }
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="sc-form">
            <div className="sc-field wide">
              <div className="sc-label">Household cuisine tag</div>
              <input
                className="sc-input"
                value={profileDraft.foodModel.primaryCuisineTag}
                onChange={(e) => setProfileDraft((p) => ({ ...p, foodModel: { ...p.foodModel, primaryCuisineTag: e.target.value } }))}
              />
              <div className="sc-help">
                Example: “North Indian home-cooked”, “Bengali-style”, “South Indian sambar”, etc.
              </div>
            </div>

            <div className="sc-field">
              <div className="sc-label">“1 bowl sabzi” size (ml)</div>
              <input
                className="sc-input"
                type="number"
                min={200}
                max={800}
                value={profileDraft.foodModel.bowlMl}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    foodModel: { ...p.foodModel, bowlMl: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Oil in 1 bowl sabzi (ml)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={50}
                value={profileDraft.foodModel.oilMlPerBowlSabzi}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    foodModel: { ...p.foodModel, oilMlPerBowlSabzi: Number(e.target.value) }
                  }))
                }
              />
              <div className="sc-help">
                Don’t worry—later you can add “actual oil” when you calibrate.
              </div>
            </div>

            <div className="sc-field">
              <div className="sc-label">Household spice baseline (0–10)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={10}
                value={profileDraft.foodModel.spiceBaseline}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    foodModel: { ...p.foodModel, spiceBaseline: Number(e.target.value) }
                  }))
                }
              />
            </div>

            <div className="sc-card" style={{ padding: 12, gridColumn: '1 / -1', background: 'color-mix(in oklab, var(--social-bg) 55%, transparent)' }}>
              <div className="sc-help">
                You’ll be able to <b>log meals</b> and optionally add calibration values (oil + calories) so the app learns your family pattern.
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="sc-form">
            <div className="sc-field">
              <div className="sc-label">Caffeine latest time (24h)</div>
              <input
                className="sc-input"
                type="number"
                min={0}
                max={23}
                value={profileDraft.preferences.caffeineLatestHour24}
                onChange={(e) =>
                  setProfileDraft((p) => ({
                    ...p,
                    preferences: { ...p.preferences, caffeineLatestHour24: Number(e.target.value) }
                  }))
                }
              />
              <div className="sc-help">Used for Exam Mode caffeine timing guidance.</div>
            </div>

            <div className="sc-field wide">
              <div className="sc-label">Exam Mode</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.examMode.enabled}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, examMode: { ...p.examMode, enabled: e.target.checked } }))}
                />{' '}
                Enable exam-mode nutrition
              </label>
            </div>

            <div className="sc-field">
              <div className="sc-label">Exam start</div>
              <input
                className="sc-input"
                type="date"
                value={profileDraft.examMode.examStartISO ?? ''}
                disabled={!profileDraft.examMode.enabled}
                onChange={(e) =>
                  setProfileDraft((p) => ({ ...p, examMode: { ...p.examMode, examStartISO: e.target.value ? e.target.value : null } }))
                }
              />
            </div>

            <div className="sc-field">
              <div className="sc-label">Exam end</div>
              <input
                className="sc-input"
                type="date"
                value={profileDraft.examMode.examEndISO ?? ''}
                disabled={!profileDraft.examMode.enabled}
                onChange={(e) =>
                  setProfileDraft((p) => ({ ...p, examMode: { ...p.examMode, examEndISO: e.target.value ? e.target.value : null } }))
                }
              />
            </div>

            <div className="sc-field wide">
              <div className="sc-label">Iron deficiency known?</div>
              <label className="sc-pill" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={profileDraft.iron.knownIronDeficiency}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, iron: { ...p.iron, knownIronDeficiency: e.target.checked } }))}
                />{' '}
                Yes (improves anemia risk estimator)
              </label>
            </div>

            <div className="sc-help" style={{ gridColumn: '1 / -1' }}>
              Safety reminder: this prototype predicts patterns; it doesn’t diagnose medical conditions. If you suspect anemia or gut issues, talk to a clinician.
            </div>
          </div>
        )}

        {error && <div className="sc-toast" style={{ marginTop: 12, borderColor: 'rgba(255, 0, 80, 0.4)' }}>{error}</div>}

        <div className="sc-btnrow">
          {step > 0 && (
            <button className="sc-btn" type="button" onClick={back}>
              Back
            </button>
          )}
          {step < steps.length - 1 ? (
            <button className="sc-btn sc-btnPrimary" type="button" onClick={next}>
              Next
            </button>
          ) : (
            <button className="sc-btn sc-btnPrimary" type="button" onClick={submit}>
              Create Smart Cal profile
            </button>
          )}
        </div>
      </div>

      <div className="sc-grid2">
        <div className="sc-card">
          <div className="sc-card-title">
            <h3>What your AI does</h3>
          </div>
          <div className="sc-list">
            <div className="sc-li"><b>Regional Food Intelligence</b>: learns your household oil + spice pattern so “estimates” match your real cooking.</div>
            <div className="sc-li"><b>Hormone-Smart Nutrition</b>: adjusts recommendations by cycle phase and PMS cravings.</div>
            <div className="sc-li"><b>Constraint-Based Diet</b>: asks budget + hostel/mess info to suggest meals you can actually do.</div>
            <div className="sc-li"><b>Hydration + Digestion prevention</b>: predicts likely discomfort before it hits.</div>
            <div className="sc-li"><b>Exam Mode + Anemia safety</b>: focus-friendly nutrition and an anemia risk score.</div>
          </div>
        </div>

        <div className="sc-card">
          <div className="sc-card-title">
            <h3>Quick start</h3>
          </div>
          <div className="sc-help" style={{ marginBottom: 10 }}>
            After onboarding, you’ll see a “Today AI” dashboard. For best results:
          </div>
          <div className="sc-list">
            <div className="sc-li">Log 1–2 meals (include spice level). Add optional “actual oil/calories” occasionally.</div>
            <div className="sc-li">Log water + headaches/bloating ratings daily for a week.</div>
            <div className="sc-li">During periods: rate blood loss heaviness + fatigue for anemia prediction.</div>
          </div>
        </div>
      </div>
    </div>
  )
}

