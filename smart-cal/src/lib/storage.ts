import type { FoodLog, SymptomLog, UserProfile } from './types'

const PROFILE_KEY = 'smartcal_profile_v1'
const FOODS_KEY = 'smartcal_foodlogs_v1'
const SYMPTOMS_KEY = 'smartcal_symptomlogs_v1'

function safeParseJSON<T>(value: string | null): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export function loadProfile(): UserProfile | null {
  return safeParseJSON<UserProfile>(localStorage.getItem(PROFILE_KEY))
}

export function saveProfile(profile: UserProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
}

export function loadFoodLogs(): FoodLog[] {
  const parsed = safeParseJSON<FoodLog[]>(localStorage.getItem(FOODS_KEY))
  return parsed ?? []
}

export function saveFoodLogs(logs: FoodLog[]) {
  localStorage.setItem(FOODS_KEY, JSON.stringify(logs))
}

export function addFoodLog(log: FoodLog) {
  const logs = loadFoodLogs()
  logs.unshift(log)
  saveFoodLogs(logs.slice(0, 500))
}

export function loadSymptomLogs(): SymptomLog[] {
  const parsed = safeParseJSON<SymptomLog[]>(localStorage.getItem(SYMPTOMS_KEY))
  return parsed ?? []
}

export function saveSymptomLogs(logs: SymptomLog[]) {
  localStorage.setItem(SYMPTOMS_KEY, JSON.stringify(logs))
}

export function addSymptomLog(log: SymptomLog) {
  const logs = loadSymptomLogs()
  logs.unshift(log)
  saveSymptomLogs(logs.slice(0, 500))
}

export function resetAllData() {
  localStorage.removeItem(PROFILE_KEY)
  localStorage.removeItem(FOODS_KEY)
  localStorage.removeItem(SYMPTOMS_KEY)
}

