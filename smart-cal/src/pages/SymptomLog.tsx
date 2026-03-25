import { useState } from 'react'
import type { SymptomLog, UserProfile } from '../lib/types'
import { addSymptomLog } from '../lib/storage'

type Props = {
  profile: UserProfile
  symptoms: SymptomLog[]
  onSaved: () => void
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

export default function SymptomLogPage({ profile, symptoms, onSaved }: Props) {
  const dateISO = todayISO()

  const existingToday = symptoms.find((s) => s.dateISO === dateISO) ?? null

  const [waterConsumedMl, setWaterConsumedMl] = useState<number>(existingToday?.waterConsumedMl ?? 0)
  const [thirst, setThirst] = useState<number>(existingToday?.thirst ?? 3)
  const [headaches, setHeadaches] = useState<number>(existingToday?.headaches ?? 2)

  const [bloating, setBloating] = useState<number>(existingToday?.bloating ?? 2)
  const [acidReflux, setAcidReflux] = useState<number>(existingToday?.acidReflux ?? 1)
  const [ibsLike, setIbsLike] = useState<number>(existingToday?.ibsLike ?? 1)

  const [fatigue, setFatigue] = useState<number>(existingToday?.fatigue ?? 3)
  const [sodiumDayRating, setSodiumDayRating] = useState<number>(existingToday?.sodiumDayRating ?? (profile.lifestyle.saltIntakeHigh ? 6 : 3))
  const [stressLevel, setStressLevel] = useState<number>(existingToday?.stressLevel ?? profile.lifestyle.stressLevel)
  const [sleepHours, setSleepHours] = useState<number>(existingToday?.sleepHours ?? profile.lifestyle.sleepHours)

  const [weightKg, setWeightKg] = useState<number>(existingToday?.weightKg ?? profile.lifestyle.weightKg)
  const [bloodLossHeavyRating, setBloodLossHeavyRating] = useState<number>(existingToday?.bloodLossHeavyRating ?? 4)

  const [includePeriodRating, setIncludePeriodRating] = useState<boolean>(typeof existingToday?.bloodLossHeavyRating === 'number')

  const [includeWeight, setIncludeWeight] = useState<boolean>(typeof existingToday?.weightKg === 'number')

  const submit = () => {
    const log: SymptomLog = {
      id: uid(),
      createdAtISO: new Date().toISOString(),
      dateISO,
      waterConsumedMl: Math.max(0, Math.round(waterConsumedMl)),
      thirst: Math.round(Math.max(0, Math.min(10, thirst))),
      headaches: Math.round(Math.max(0, Math.min(10, headaches))),

      bloating: Math.round(Math.max(0, Math.min(10, bloating))),
      acidReflux: Math.round(Math.max(0, Math.min(10, acidReflux))),
      ibsLike: Math.round(Math.max(0, Math.min(10, ibsLike))),

      fatigue: Math.round(Math.max(0, Math.min(10, fatigue))),

      sodiumDayRating: Math.round(Math.max(0, Math.min(10, sodiumDayRating))),
      stressLevel: Math.round(Math.max(0, Math.min(10, stressLevel))),
      sleepHours: Math.max(0, Math.min(12, Number(sleepHours))),

      weightKg: includeWeight ? Math.round(weightKg * 10) / 10 : null,
      bloodLossHeavyRating: includePeriodRating ? Math.round(Math.max(0, Math.min(10, bloodLossHeavyRating))) : null
    }

    addSymptomLog(log)
    onSaved()
  }

  return (
    <div className="sc-grid2">
      <div className="sc-card" style={{ alignSelf: 'start' }}>
        <div className="sc-card-title">
          <h3>Log symptoms + water</h3>
          <div className="sc-card-sub">{dateISO}</div>
        </div>
        <div className="sc-help" style={{ marginBottom: 10 }}>
          This powers the hydration + digestive prediction systems and helps the app learn your patterns (cycle/stress/sleep).
        </div>

        <div className="sc-form">
          <div className="sc-field">
            <div className="sc-label">Water consumed today (ml)</div>
            <input className="sc-input" type="number" min={0} value={waterConsumedMl} onChange={(e) => setWaterConsumedMl(Number(e.target.value))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Thirst (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={thirst} onChange={(e) => setThirst(Number(e.target.value))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Headaches (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={headaches} onChange={(e) => setHeadaches(Number(e.target.value))} />
          </div>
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
            <div className="sc-label">Fatigue / energy (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={fatigue} onChange={(e) => setFatigue(Number(e.target.value))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Sodium day rating (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={sodiumDayRating} onChange={(e) => setSodiumDayRating(Number(e.target.value))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Stress level (0–10)</div>
            <input className="sc-input" type="number" min={0} max={10} value={stressLevel} onChange={(e) => setStressLevel(Number(e.target.value))} />
          </div>
          <div className="sc-field">
            <div className="sc-label">Sleep hours</div>
            <input className="sc-input" type="number" step={0.5} min={0} max={12} value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value))} />
          </div>

          <div className="sc-field">
            <div className="sc-label">Weight (kg) - optional</div>
            <input
              className="sc-input"
              type="number"
              step={0.1}
              min={30}
              max={200}
              value={weightKg}
              disabled={!includeWeight}
              onChange={(e) => setWeightKg(Number(e.target.value))}
            />
            <label className="sc-pill" style={{ cursor: 'pointer', marginTop: 6 }}>
              <input type="checkbox" checked={includeWeight} onChange={(e) => setIncludeWeight(e.target.checked)} /> Include weight
            </label>
          </div>

          <div className="sc-field wide">
            <div className="sc-label">Blood loss heaviness - optional (period days)</div>
            <input
              className="sc-input"
              type="number"
              min={0}
              max={10}
              value={bloodLossHeavyRating}
              disabled={!includePeriodRating}
              onChange={(e) => setBloodLossHeavyRating(Number(e.target.value))}
            />
            <label className="sc-pill" style={{ cursor: 'pointer', marginTop: 6 }}>
              <input type="checkbox" checked={includePeriodRating} onChange={(e) => setIncludePeriodRating(e.target.checked)} /> I’m on/near my period
            </label>
          </div>
        </div>

        <div className="sc-btnrow">
          <button className="sc-btn sc-btnPrimary" type="button" onClick={submit}>
            Save symptoms
          </button>
        </div>

        <div className="sc-help" style={{ marginTop: 10 }}>
          Safety: this is a pattern tracker. If you suspect anemia, consult a clinician and consider tests like hemoglobin/ferritin.
        </div>
      </div>

      <div className="sc-card">
        <div className="sc-card-title">
          <h3>What the AI learns</h3>
          <div className="sc-card-sub">Food + cycle + stress + sleep</div>
        </div>
        <div className="sc-list">
          <div className="sc-li"><b>Hydration:</b> “Headaches when water is low” → personalized risk prediction.</div>
          <div className="sc-li"><b>Digestion:</b> “Spicy + luteal phase” → higher bloating probability.</div>
          <div className="sc-li"><b>Anemia risk:</b> period blood loss heaviness + fatigue patterns → iron-forward suggestions.</div>
          <div className="sc-li"><b>Weight explanations:</b> bloating + sodium + luteal phase → likely water retention vs fat change.</div>
        </div>
      </div>
    </div>
  )
}

