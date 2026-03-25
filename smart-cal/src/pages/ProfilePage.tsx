import { useMemo, useState } from 'react'
import type { UserProfile } from '../lib/types'
import { cyclePhaseForDate } from '../lib/ai/ai'

type Props = {
  profile: UserProfile
  onProfileUpdate: (p: UserProfile) => void
  onReset: () => void
}

function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function ProfilePage({ profile, onProfileUpdate, onReset }: Props) {
  const dateISO = todayISO()
  const phase = useMemo(() => cyclePhaseForDate(profile, dateISO), [profile, dateISO])

  const [draft, setDraft] = useState<UserProfile>(() => structuredClone(profile) as UserProfile)

  const save = () => {
    onProfileUpdate(draft)
  }

  return (
    <div className="sc-grid2">
      <div className="sc-card" style={{ alignSelf: 'start' }}>
        <div className="sc-card-title">
          <h3>Profile</h3>
          <div className="sc-card-sub">Current cycle: {phase}</div>
        </div>
        <div className="sc-help" style={{ marginBottom: 10 }}>
          Update your constraints + household cooking baseline. The app’s “AI” learns from your logged entries (stored locally).
        </div>

        <div className="sc-form">
          <div className="sc-field wide">
            <div className="sc-label">Name</div>
            <input className="sc-input" value={draft.displayName} onChange={(e) => setDraft((p) => ({ ...p, displayName: e.target.value }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Weight (kg)</div>
            <input className="sc-input" type="number" min={30} max={150} value={draft.lifestyle.weightKg} onChange={(e) => setDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, weightKg: Number(e.target.value) } }))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Sleep hours</div>
            <input className="sc-input" type="number" step={0.5} min={3} max={10} value={draft.lifestyle.sleepHours} onChange={(e) => setDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, sleepHours: Number(e.target.value) } }))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Stress (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={draft.lifestyle.stressLevel} onChange={(e) => setDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, stressLevel: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Climate</div>
            <select
              className="sc-select"
              value={draft.lifestyle.climate}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  lifestyle: { ...p.lifestyle, climate: e.target.value as 'hot' | 'moderate' | 'cool' }
                }))
              }
            >
              <option value="hot">Hot</option>
              <option value="moderate">Moderate</option>
              <option value="cool">Cool</option>
            </select>
          </div>

          <div className="sc-field">
            <div className="sc-label">Activity level</div>
            <select
              className="sc-select"
              value={draft.lifestyle.activityLevel}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  lifestyle: { ...p.lifestyle, activityLevel: e.target.value as 'low' | 'medium' | 'high' }
                }))
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="sc-field wide">
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.lifestyle.saltIntakeHigh} onChange={(e) => setDraft((p) => ({ ...p, lifestyle: { ...p.lifestyle, saltIntakeHigh: e.target.checked } }))} />{' '}
              High sodium / salty days
            </label>
          </div>

          <div className="sc-field">
            <div className="sc-label">Budget per day (INR)</div>
            <input className="sc-input" type="number" min={40} max={600} value={draft.constraints.budgetPerDayINR} onChange={(e) => setDraft((p) => ({ ...p, constraints: { ...p.constraints, budgetPerDayINR: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Hostel/Mess</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.constraints.hostelOrMess} onChange={(e) => setDraft((p) => ({ ...p, constraints: { ...p.constraints, hostelOrMess: e.target.checked } }))} /> Yes
            </label>
          </div>

          <div className="sc-field">
            <div className="sc-label">Cooking time available</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.constraints.cookingTimeAvailable} onChange={(e) => setDraft((p) => ({ ...p, constraints: { ...p.constraints, cookingTimeAvailable: e.target.checked } }))} /> Yes
            </label>
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Ingredient access</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.constraints.ingredientAccess} onChange={(e) => setDraft((p) => ({ ...p, constraints: { ...p.constraints, ingredientAccess: e.target.checked } }))} /> Yes
            </label>
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Last period start date</div>
            <input className="sc-input" type="date" value={draft.cycle.lastPeriodStartISO ?? ''} onChange={(e) => setDraft((p) => ({ ...p, cycle: { ...p.cycle, lastPeriodStartISO: e.target.value ? e.target.value : null } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Cycle length (days)</div>
            <input className="sc-input" type="number" min={20} max={45} value={draft.cycle.cycleLengthDays} onChange={(e) => setDraft((p) => ({ ...p, cycle: { ...p.cycle, cycleLengthDays: Number(e.target.value) } }))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Period length (days)</div>
            <input className="sc-input" type="number" min={2} max={10} value={draft.cycle.periodLengthDays} onChange={(e) => setDraft((p) => ({ ...p, cycle: { ...p.cycle, periodLengthDays: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">PMS offset (days before period)</div>
            <input className="sc-input" type="number" min={2} max={10} value={draft.cycle.pmsStartDayOffset} onChange={(e) => setDraft((p) => ({ ...p, cycle: { ...p.cycle, pmsStartDayOffset: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">PCOS</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.cycle.pcos} onChange={(e) => setDraft((p) => ({ ...p, cycle: { ...p.cycle, pcos: e.target.checked } }))} /> Yes
            </label>
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Primary cuisine tag</div>
            <input className="sc-input" value={draft.foodModel.primaryCuisineTag} onChange={(e) => setDraft((p) => ({ ...p, foodModel: { ...p.foodModel, primaryCuisineTag: e.target.value } }))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Bowl size (ml)</div>
            <input className="sc-input" type="number" min={200} max={800} value={draft.foodModel.bowlMl} onChange={(e) => setDraft((p) => ({ ...p, foodModel: { ...p.foodModel, bowlMl: Number(e.target.value) } }))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Oil in sabzi bowl (ml)</div>
            <input className="sc-input" type="number" min={0} max={60} value={draft.foodModel.oilMlPerBowlSabzi} onChange={(e) => setDraft((p) => ({ ...p, foodModel: { ...p.foodModel, oilMlPerBowlSabzi: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Spice baseline (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={draft.foodModel.spiceBaseline} onChange={(e) => setDraft((p) => ({ ...p, foodModel: { ...p.foodModel, spiceBaseline: Number(e.target.value) } }))} />
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Exam Mode</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.examMode.enabled} onChange={(e) => setDraft((p) => ({ ...p, examMode: { ...p.examMode, enabled: e.target.checked } }))} /> Enable
            </label>
          </div>
          <div className="sc-field">
            <div className="sc-label">Exam start</div>
            <input className="sc-input" type="date" value={draft.examMode.examStartISO ?? ''} disabled={!draft.examMode.enabled} onChange={(e) => setDraft((p) => ({ ...p, examMode: { ...p.examMode, examStartISO: e.target.value ? e.target.value : null } }))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Exam end</div>
            <input className="sc-input" type="date" value={draft.examMode.examEndISO ?? ''} disabled={!draft.examMode.enabled} onChange={(e) => setDraft((p) => ({ ...p, examMode: { ...p.examMode, examEndISO: e.target.value ? e.target.value : null } }))} />
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Known iron deficiency</div>
            <label className="sc-pill" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={draft.iron.knownIronDeficiency} onChange={(e) => setDraft((p) => ({ ...p, iron: { ...p.iron, knownIronDeficiency: e.target.checked } }))} /> Yes
            </label>
          </div>

          <div className="sc-btnrow">
            <button className="sc-btn sc-btnPrimary" type="button" onClick={save}>
              Save changes
            </button>
            <button className="sc-btn" type="button" onClick={onReset}>
              Reset local data
            </button>
          </div>

          <div className="sc-help">
            Multipliers for oil/calories are learned automatically from your “actual oil/calories” logs.
          </div>
        </div>
      </div>

      <div className="sc-card" style={{ alignSelf: 'start' }}>
        <div className="sc-card-title">
          <h3>Current learning multipliers</h3>
          <div className="sc-card-sub">From calibration logs</div>
        </div>
        <div className="sc-list">
          <div className="sc-li">
            Sabzi oil multiplier: <b>{draft.foodModel.multipliers.sabziOilMlMultiplier.toFixed(2)}</b>
          </div>
          <div className="sc-li">
            Sabzi calories multiplier: <b>{draft.foodModel.multipliers.sabziCaloriesMultiplier.toFixed(2)}</b>
          </div>
          <div className="sc-li">
            Street calories multiplier: <b>{draft.foodModel.multipliers.streetCaloriesMultiplier.toFixed(2)}</b>
          </div>
        </div>
        <div className="sc-hr" />
        <div className="sc-help">
          If “street calories” feel off, log street meals and optionally enter real-ish calories occasionally. The app updates the multiplier.
        </div>
      </div>
    </div>
  )
}

