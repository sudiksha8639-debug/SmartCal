export type Climate = 'hot' | 'moderate' | 'cool'
export type ActivityLevel = 'low' | 'medium' | 'high'
export type DietType = 'veg' | 'eggetarian' | 'nonveg'
export type MealSource = 'homemade' | 'street' | 'mess'
export type MealStyle =
  | 'sabzi'
  | 'dal'
  | 'chole/rajma'
  | 'rice+dal'
  | 'snack'
  | 'breads'
  | 'other'

export type CyclePhase = 'period' | 'follicular' | 'ovulation' | 'luteal' | 'unknown'

export interface UserProfile {
  createdAtISO: string

  displayName: string

  lifestyle: {
    weightKg: number
    climate: Climate
    activityLevel: ActivityLevel
    sleepHours: number
    stressLevel: number
    saltIntakeHigh: boolean
  }

  cycle: {
    cycleLengthDays: number
    periodLengthDays: number
    lastPeriodStartISO: string | null
    pmsStartDayOffset: number // days before next expected period
    pcos: boolean

    // Bleeding intensity template (used for anemia risk & cycle-aware models)
    typicalBleedingHeavy: boolean
    typicalCrampSeverity: number // 0-10
  }

  constraints: {
    budgetPerDayINR: number
    hostelOrMess: boolean
    cookingTimeAvailable: boolean
    ingredientAccess: boolean
  }

  foodModel: {
    primaryCuisineTag: string
    // "1 bowl sabzi" normalization
    bowlMl: number
    // "Homemade oil amount varies"
    oilMlPerBowlSabzi: number
    spiceBaseline: number // 0-10 (household average)

    // Learns/adjusts from repeated user confirmation
    multipliers: {
      sabziOilMlMultiplier: number
      sabziCaloriesMultiplier: number
      streetCaloriesMultiplier: number
    }
  }

  preferences: {
    diet: DietType
    spicePreference: number // 0-10
    caffeineLatestHour24: number // 0-23
  }

  examMode: {
    enabled: boolean
    examStartISO: string | null
    examEndISO: string | null
  }

  iron: {
    knownIronDeficiency: boolean
  }
}

export interface FoodLog {
  id: string
  createdAtISO: string
  dateISO: string // yyyy-mm-dd
  mealSource: MealSource
  mealStyle: MealStyle
  mealName: string
  servings: number

  spiceLevel: number // 0-10
  oilEstimateMl: number
  oilActualMl?: number | null // optional user-provided calibration

  // We estimate calories; user can optionally provide "actual-ish" calories for calibration.
  estimatedCalories: number
  actualCalories?: number | null

  // Constraint realism
  skippedMealsToday?: boolean

  // Digestive response labels for predictive models
  digestion?: {
    bloating: number // 0-10
    acidReflux: number // 0-10
    ibsLike: number // 0-10
    fatigue: number // 0-10
    headaches: number // 0-10
  }
}

export interface SymptomLog {
  id: string
  createdAtISO: string
  dateISO: string // yyyy-mm-dd

  // Hydration system + dehydration symptom patterns
  waterConsumedMl: number
  thirst: number // 0-10
  headaches: number // 0-10

  // Digestive & cycle-aware symptom patterns
  bloating: number // 0-10
  acidReflux: number // 0-10
  ibsLike: number // 0-10

  // Fatigue / anemia signal
  fatigue: number // 0-10

  // Sodium & stress signals
  sodiumDayRating: number // 0-10
  stressLevel: number // 0-10
  sleepHours: number

  // Weight trend + causal explanations
  weightKg?: number | null

  // Used for anemia risk predictor (optional; particularly fill during/around period)
  bloodLossHeavyRating?: number | null // 0-10
}

