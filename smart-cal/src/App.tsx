import { useMemo, useState } from 'react'
import './styles/designer.css'
import type { FoodLog, SymptomLog, UserProfile } from './lib/types'
import { loadFoodLogs, loadProfile, loadSymptomLogs, resetAllData, saveProfile } from './lib/storage'
import { cyclePhaseForDate, examModeActive } from './lib/ai/ai'
import Dashboard from './pages/Dashboard'
import MealLog from './pages/MealLog'
import SymptomLogPage from './pages/SymptomLog'
import Insights from './pages/Insights'
import Onboarding from './pages/Onboarding'
import ProfilePage from './pages/ProfilePage'

type Tab = 'today' | 'meal' | 'symptoms' | 'insights' | 'profile'

function todayISO() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() => loadProfile())
  const [foods, setFoods] = useState<FoodLog[]>(() => loadFoodLogs())
  const [symptoms, setSymptoms] = useState<SymptomLog[]>(() => loadSymptomLogs())
  const [tab, setTab] = useState<Tab>('today')
  const [toast, setToast] = useState<string | null>(null)

  const dateISO = todayISO()

  const phase = useMemo(() => {
    if (!profile) return 'unknown'
    return cyclePhaseForDate(profile, dateISO)
  }, [profile, dateISO])

  const examActive = useMemo(() => {
    if (!profile) return false
    return examModeActive(profile, dateISO)
  }, [profile, dateISO])

  const reloadLogs = () => {
    setFoods(loadFoodLogs())
    setSymptoms(loadSymptomLogs())
  }

  const handleProfileUpdate = (next: UserProfile) => {
    setProfile(next)
    saveProfile(next)
    setToast('Profile updated.')
    window.setTimeout(() => setToast(null), 1600)
  }

  const handleReset = () => {
    resetAllData()
    setProfile(null)
    setFoods([])
    setSymptoms([])
    setTab('today')
    setToast('Cleared local data. Starting fresh…')
    window.setTimeout(() => setToast(null), 2200)
  }

  const navTabs: Array<{ id: Tab; label: string }> = [
    { id: 'today', label: 'Today AI' },
    { id: 'meal', label: 'Log meal' },
    { id: 'symptoms', label: 'Log symptoms' },
    { id: 'insights', label: 'Insights' },
    { id: 'profile', label: 'Profile' }
  ]

  const content = (() => {
    if (!profile) {
      return (
        <Onboarding
          onComplete={(p) => {
            handleProfileUpdate(p)
            setTab('today')
          }}
        />
      )
    }

    if (tab === 'today') return <Dashboard profile={profile} foods={foods} symptoms={symptoms} onGoTab={setTab} />
    if (tab === 'meal') return <MealLog profile={profile} onProfileUpdate={handleProfileUpdate} foods={foods} onSaved={reloadLogs} />
    if (tab === 'symptoms')
      return (
        <SymptomLogPage
          profile={profile}
          symptoms={symptoms}
          onSaved={reloadLogs}
        />
      )
    if (tab === 'insights')
      return (
        <Insights
          profile={profile}
          foods={foods}
          symptoms={symptoms}
          onGoTab={setTab}
        />
      )
    return <ProfilePage profile={profile} onProfileUpdate={handleProfileUpdate} onReset={handleReset} />
  })()

  return (
    <div className="sc-app">
      <div className="sc-shell">
        <header className="sc-topbar">
          <div className="sc-brand">
            <div className="sc-brand-mark" aria-hidden="true" />
            <div>
              <div className="sc-brand-title">Smart Cal</div>
              <div className="sc-brand-sub">
                Context-aware nutrition for real life
              </div>
            </div>
          </div>
          <div className="sc-navrow">
            {navTabs.map((t) => (
              <button
                key={t.id}
                className="sc-tab"
                data-active={tab === t.id}
                onClick={() => setTab(t.id)}
                type="button"
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        {profile && (
          <div className="sc-sidebar" aria-hidden="true">
            <div className="sc-sidebar-card">
              <div className="sc-sidebar-section">
                <div className="sc-hlabel">Today snapshot</div>
                <div className="sc-pillrow">
                  <span className="sc-pill">Cycle: {phase}</span>
                  <span className="sc-pill">{examActive ? 'Exam Mode ON' : 'Exam Mode OFF'}</span>
                  <span className="sc-pill">Weight {profile.lifestyle.weightKg}kg</span>
                </div>
              </div>

              <div className="sc-hr" />

              <div className="sc-help">
                <b>Note:</b> This is a prototype for student-friendly, cycle-aware guidance. It’s not medical advice.
              </div>
            </div>
          </div>
        )}

        <div className="sc-layout">
          <div className="sc-main">{content}</div>
        </div>

        {toast && <div style={{ marginTop: 14 }} className="sc-toast">{toast}</div>}
      </div>
    </div>
  )
}

export default App
