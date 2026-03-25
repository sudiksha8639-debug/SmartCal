import type { CyclePhase, FoodLog, MealStyle, MealSource, SymptomLog, UserProfile } from '../types'

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function parseISODate(dateISO: string) {
  // Date-only string => midnight local time to avoid timezone drift.
  const [y, m, d] = dateISO.split('-').map((x) => Number(x))
  return new Date(y, m - 1, d)
}

function daysBetweenISO(aISO: string, bISO: string) {
  const a = parseISODate(aISO).getTime()
  const b = parseISODate(bISO).getTime()
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

export function cyclePhaseForDate(profile: UserProfile, dateISO: string): CyclePhase {
  const last = profile.cycle.lastPeriodStartISO
  if (!last) return 'unknown'

  const cycleLen = Math.max(20, Math.round(profile.cycle.cycleLengthDays))
  const dayInCycleRaw = daysBetweenISO(last, dateISO) + 1 // 1-based
  const dayInCycle = ((dayInCycleRaw - 1) % cycleLen + cycleLen) % cycleLen + 1

  const periodLen = clamp(Math.round(profile.cycle.periodLengthDays), 2, 10)
  if (dayInCycle <= periodLen) return 'period'

  const ovulationDay = clamp(cycleLen - 14, 8, cycleLen - 5) // ~14 days before next period
  if (Math.abs(dayInCycle - ovulationDay) <= 1) return 'ovulation'

  const pmsStartDayInCycle = clamp(cycleLen - profile.cycle.pmsStartDayOffset, 10, cycleLen - 2)
  if (dayInCycle >= pmsStartDayInCycle && dayInCycle < cycleLen) return 'luteal'

  return 'follicular'
}

export function examModeActive(profile: UserProfile, dateISO: string) {
  if (!profile.examMode.enabled) return false
  if (!profile.examMode.examStartISO || !profile.examMode.examEndISO) return false
  const d = parseISODate(dateISO).getTime()
  const a = parseISODate(profile.examMode.examStartISO).getTime()
  const b = parseISODate(profile.examMode.examEndISO).getTime()
  return d >= Math.min(a, b) && d <= Math.max(a, b)
}

export function intakeCostForBudgetTier(budgetPerDayINR: number) {
  if (budgetPerDayINR < 120) return 'tight'
  if (budgetPerDayINR < 200) return 'medium'
  return 'comfortable'
}

export function hydrationTargetMl(profile: UserProfile, opts: { dateISO: string; phase: CyclePhase; symptomToday?: SymptomLog | null }) {
  const { dateISO, phase, symptomToday } = opts
  const weight = clamp(profile.lifestyle.weightKg, 35, 150)

  // Baseline: 30 ml/kg/day (kept conservative for safety; app can personalize further later).
  let goal = weight * 30

  // Climate adjustment
  if (profile.lifestyle.climate === 'hot') goal += 600
  if (profile.lifestyle.climate === 'cool') goal -= 150

  // Activity adjustment
  if (profile.lifestyle.activityLevel === 'low') goal -= 100
  if (profile.lifestyle.activityLevel === 'high') goal += 650
  if (profile.lifestyle.activityLevel === 'medium') goal += 300

  // Cycle / bloating adjustment
  if (phase === 'period') goal += 450
  if (phase === 'luteal') goal += 250

  const sodiumHigh = profile.lifestyle.saltIntakeHigh || (symptomToday ? symptomToday.sodiumDayRating >= 7 : false)
  if (sodiumHigh) goal += 300

  const bloatHigh = symptomToday ? symptomToday.bloating >= 7 : false
  if (bloatHigh) goal += 200

  const exam = examModeActive(profile, dateISO)
  const stressHigh = profile.lifestyle.stressLevel >= 7 || (symptomToday ? symptomToday.stressLevel >= 7 : false)
  if (exam) goal += 350
  if (stressHigh) goal += 200

  // IBS-like days: we don't increase aggressively; instead the UI recommends smaller, more frequent sips.
  if (symptomToday ? symptomToday.ibsLike >= 7 : false) goal -= 100

  return Math.round(clamp(goal, 1200, 5200))
}

export function dehydrationRiskScore(profile: UserProfile, opts: { dateISO: string; targetMl: number; waterConsumedMl: number; symptomToday?: SymptomLog | null }) {
  const { waterConsumedMl, targetMl, symptomToday } = opts
  const consumedRatio = clamp(waterConsumedMl / Math.max(1, targetMl), 0, 2)

  const thirst = symptomToday?.thirst ?? 0
  const stress = symptomToday?.stressLevel ?? profile.lifestyle.stressLevel
  const sleep = symptomToday?.sleepHours ?? profile.lifestyle.sleepHours

  const sleepPenalty = clamp((7.5 - sleep) / 4, 0, 1) // <=7.5h increases risk

  // Higher score => higher likelihood of dehydration symptoms
  const risk =
    (1 - consumedRatio) * 70 +
    thirst * 3 +
    (stress >= 7 ? 12 : 0) +
    sleepPenalty * 18 +
    (profile.lifestyle.saltIntakeHigh ? 6 : 0)

  return Math.round(clamp(risk, 0, 100))
}

function learnedBloatingBoostFromHistory(profile: UserProfile, logs: FoodLog[], phase: CyclePhase) {
  const labeled = logs.filter((l) => l.digestion && l.digestion.bloating != null)
  if (labeled.length < 8) return 0

  const overall = labeled.reduce((sum, l) => sum + (l.digestion?.bloating ?? 0), 0) / labeled.length

  const spicy = labeled.filter((l) => l.spiceLevel >= 7)
  if (spicy.length < 6) return 0

  // Pattern: spicy food during luteal => high bloating risk
  const lutealSpicy = spicy.filter((l) => {
    if (l.dateISO == null) return false
    const p = cyclePhaseForDate(profile, l.dateISO)
    return p === 'luteal'
  })

  const relevant = phase === 'luteal' ? lutealSpicy : spicy
  if (relevant.length < 6) return 0

  const avg = relevant.reduce((sum, l) => sum + (l.digestion?.bloating ?? 0), 0) / relevant.length
  const diff = avg - overall
  return clamp(diff / 4.5, 0, 2) // 0..2 "boost"
}

function hasIronKeywords(mealName: string) {
  const s = mealName.toLowerCase()
  const keywords = ['dal', 'lentil', 'rajma', 'chana', 'chickpea', 'beans', 'spinach', 'palak', 'methi', 'sesame', 'egg', 'meat']
  return keywords.some((k) => s.includes(k))
}

function ironRichStyle(style: MealStyle) {
  return style === 'dal' || style === 'chole/rajma'
}

export function digestionRiskPrediction(profile: UserProfile, opts: {
  dateISO: string
  phase: CyclePhase
  mealStyle: MealStyle
  mealSource: MealSource
  predictedSpiceLevel: number
  predictedOilMl: number
  todaysSymptom?: SymptomLog | null
  historyFoods: FoodLog[]
}) {
  const { predictedSpiceLevel, predictedOilMl, historyFoods, phase, todaysSymptom } = opts

  const spice = clamp(predictedSpiceLevel / 10, 0, 1)
  const oil = clamp(predictedOilMl / Math.max(1, profile.foodModel.oilMlPerBowlSabzi), 0, 2)

  const stress = clamp((todaysSymptom?.stressLevel ?? profile.lifestyle.stressLevel) / 10, 0, 1)
  const sleepHours = todaysSymptom?.sleepHours ?? profile.lifestyle.sleepHours
  const sleepPenalty = clamp((7.5 - sleepHours) / 4, 0, 1)

  const luteal = phase === 'luteal' ? 1 : 0
  const period = phase === 'period' ? 1 : 0
  const sodiumHigh = profile.lifestyle.saltIntakeHigh || (todaysSymptom ? todaysSymptom.sodiumDayRating >= 7 : false)

  const learnedBloatBoost = learnedBloatingBoostFromHistory(profile, historyFoods, phase)

  const bloatingRisk =
    18 +
    spice * 36 +
    oil * 10 +
    stress * 16 +
    sleepPenalty * 14 +
    luteal * 18 +
    period * 6 +
    learnedBloatBoost * 16 +
    (sodiumHigh ? 4 : 0)

  const refluxRisk =
    10 +
    spice * 24 +
    oil * 14 +
    (sodiumHigh ? 18 : 0) +
    stress * 10 +
    sleepPenalty * 12 +
    (phase === 'luteal' ? 6 : 0)

  const ibsLikeRisk =
    8 +
    spice * 26 +
    oil * 12 +
    stress * 18 +
    sleepPenalty * 14 +
    (todaysSymptom ? clamp(todaysSymptom.ibsLike / 10, 0, 1) * 26 : 0)

  const normalize = (n: number) => Math.round(clamp(n, 0, 100))

  const overall = Math.round(clamp((bloatingRisk * 0.45 + refluxRisk * 0.25 + ibsLikeRisk * 0.3), 0, 100))

  const suggestions: string[] = []
  if (phase === 'luteal' && predictedSpiceLevel >= 7) {
    suggestions.push('During luteal phase, spicy meals raise bloating risk—try reducing spice by ~1–2 levels.')
    suggestions.push('Keep oil a bit lower: “less tempering / lighter sabzi” for this meal.')
  } else if (predictedSpiceLevel >= 7) {
    suggestions.push('Spice is the main trigger today—pair with something soothing (curd/raita, if it suits you) and slow down.')
  }
  if (predictedOilMl > profile.foodModel.oilMlPerBowlSabzi * 1.1) {
    suggestions.push('Oil looks higher than your household baseline—choose a lower-oil portion or blot extra oil.')
  }
  if (stress >= 0.75 && profile.lifestyle.sleepHours <= 7.5) {
    suggestions.push('Stress + shorter sleep amplifies gut reactivity—finish the meal earlier and go for smaller portions.')
  }
  if (sodiumHigh) {
    suggestions.push('High-sodium days correlate with reflux—balance the plate with water-rich foods and reduce pickles/chutneys.')
  }

  const diagnosticAngle =
    overall >= 75
      ? 'This pattern suggests a higher probability of indigestion. If symptoms are severe or persistent, consider medical advice.'
      : overall >= 45
        ? 'Indigestion probability is moderate—small adjustments should meaningfully reduce discomfort.'
        : 'Risk looks low—your usual meal choices should be relatively gut-friendly today.'

  return {
    overallRisk: overall,
    bloatingRisk: normalize(bloatingRisk),
    refluxRisk: normalize(refluxRisk),
    ibsLikeRisk: normalize(ibsLikeRisk),
    suggestions,
    diagnosticAngle
  }
}

export function digestionLearnedPatternText(profile: UserProfile, logs: FoodLog[]) {
  const labeled = logs.filter((l) => l.digestion && l.digestion.bloating != null)
  if (labeled.length < 10) {
    return 'Add a few logged meals + bloating ratings—then your app will learn your personal triggers (spice, luteal phase, stress, sleep).'
  }

  const spicy = labeled.filter((l) => l.spiceLevel >= 7)
  const lutealSpicy = spicy.filter((l) => cyclePhaseForDate(profile, l.dateISO) === 'luteal')
  if (lutealSpicy.length < 6) {
    return 'Your data is building. When you log spicy meals during luteal phase with bloating ratings, we’ll surface your strongest patterns.'
  }

  const overallAvg = labeled.reduce((s, l) => s + (l.digestion?.bloating ?? 0), 0) / labeled.length
  const avgLutealSpicy = lutealSpicy.reduce((s, l) => s + (l.digestion?.bloating ?? 0), 0) / lutealSpicy.length
  const diff = avgLutealSpicy - overallAvg

  if (diff >= 3) return 'Pattern detected: spicy food during luteal phase correlates with higher bloating risk for you.'
  if (diff >= 1.5) return 'Pattern detected: spicy meals during luteal phase slightly increase your bloating probability.'
  return 'Pattern detected: your luteal-phase bloating doesn’t strongly track spice (other factors may dominate).'
}

export function anemiaRiskPredictor(profile: UserProfile, foods: FoodLog[], symptoms: SymptomLog[]) {
  const recentSym = symptoms.slice(0, 21)
  const recentFoods = foods.slice(0, 50)

  const fatigueAvg =
    recentSym.length > 0 ? recentSym.reduce((s, x) => s + x.fatigue, 0) / recentSym.length : 0

  const bloodLossHeavy =
    recentSym.filter((x) => typeof x.bloodLossHeavyRating === 'number').map((x) => x.bloodLossHeavyRating as number)
  const bloodLossAvg = bloodLossHeavy.length ? bloodLossHeavy.reduce((a, b) => a + b, 0) / bloodLossHeavy.length : 3

  const ironMeals = recentFoods.filter((f) => {
    if (ironRichStyle(f.mealStyle)) return true
    if (f.mealName && hasIronKeywords(f.mealName)) return true
    return false
  })

  const ironPerWeekEstimate = (ironMeals.length / 21) * 7
  const dietBoost = profile.preferences.diet === 'nonveg' ? -6 : profile.preferences.diet === 'eggetarian' ? -3 : 6

  const known = profile.iron.knownIronDeficiency ? 12 : 0
  const heavyBleed = profile.cycle.typicalBleedingHeavy ? 6 : 0

  const fatigueSignal = (fatigueAvg / 10) * 38
  const bloodSignal = (bloodLossAvg / 10) * 32
  const ironSignal = clamp((4 - ironPerWeekEstimate) / 4, 0, 1) * 30 // lower iron => higher risk

  const pcosSignal = profile.cycle.pcos ? 4 : 0

  const score = Math.round(clamp(fatigueSignal + bloodSignal + ironSignal + dietBoost + known + heavyBleed + pcosSignal, 0, 100))

  const riskBand =
    score >= 70 ? 'high' : score >= 45 ? 'moderate' : score >= 25 ? 'low-moderate' : 'low'

  const ironFoods = (() => {
    const base = ['lentils/dal', 'chana/rajma', 'spinach (palak)/methi', 'sesame (til)']
    if (profile.preferences.diet === 'nonveg') {
      return ['eggs', 'lean meat', ...base]
    }
    if (profile.preferences.diet === 'eggetarian') {
      return ['eggs', ...base]
    }
    return base
  })()

  const suggestions: string[] = []
  suggestions.push('If fatigue persists, consider getting a hemoglobin + ferritin check with a clinician.')
  suggestions.push('Pair iron-rich foods with vitamin-C sources (lemon, amla, oranges) to improve absorption.')
  suggestions.push('Affordable add-ons: dal, chana/rajma, and seasonal leafy greens.')
  if (riskBand === 'high') suggestions.push('You’re in a higher-risk band—try adding one iron-forward meal on more days this week.')

  return {
    score,
    riskBand,
    fatigueAvg: Math.round(fatigueAvg * 10) / 10,
    bloodLossAvg: Math.round(bloodLossAvg * 10) / 10,
    ironPerWeekEstimate: Math.round(ironPerWeekEstimate * 10) / 10,
    ironFoods,
    suggestions
  }
}

export function calibrateFoodModel(profile: UserProfile, log: FoodLog): UserProfile {
  const next = structuredClone(profile) as UserProfile
  const { multipliers } = next.foodModel

  // Homemade sabzi oil calibration
  if (log.mealSource === 'homemade' && log.mealStyle === 'sabzi' && log.oilActualMl && log.oilActualMl > 0) {
    const ratio = log.oilActualMl / Math.max(1, log.oilEstimateMl)
    multipliers.sabziOilMlMultiplier = clamp(multipliers.sabziOilMlMultiplier * 0.65 + ratio * 0.35, 0.4, 1.8)
  }

  // Homemade sabzi calories calibration
  if (log.mealSource === 'homemade' && log.mealStyle === 'sabzi' && log.actualCalories && log.actualCalories > 0) {
    const ratio = log.actualCalories / Math.max(1, log.estimatedCalories)
    multipliers.sabziCaloriesMultiplier = clamp(multipliers.sabziCaloriesMultiplier * 0.65 + ratio * 0.35, 0.4, 2.0)
  }

  // Street calories calibration
  if (log.mealSource === 'street' && log.actualCalories && log.actualCalories > 0) {
    const ratio = log.actualCalories / Math.max(1, log.estimatedCalories)
    multipliers.streetCaloriesMultiplier = clamp(multipliers.streetCaloriesMultiplier * 0.65 + ratio * 0.35, 0.4, 2.0)
  }

  return next
}

export function regionalFoodIntelligence(profile: UserProfile, foods: FoodLog[], dateISO: string) {
  const phase = cyclePhaseForDate(profile, dateISO)

  const todaysFoods = foods.filter((f) => f.dateISO === dateISO).slice(0, 5)
  const learned = {
    sabziOilMlMultiplier: profile.foodModel.multipliers.sabziOilMlMultiplier,
    sabziCaloriesMultiplier: profile.foodModel.multipliers.sabziCaloriesMultiplier,
    streetCaloriesMultiplier: profile.foodModel.multipliers.streetCaloriesMultiplier
  }

  const nextEstimates = todaysFoods.map((f) => {
    let oilAdjusted = f.oilEstimateMl
    let caloriesAdjusted = f.estimatedCalories

    if (f.mealSource === 'homemade' && f.mealStyle === 'sabzi') {
      oilAdjusted *= learned.sabziOilMlMultiplier
      caloriesAdjusted *= learned.sabziCaloriesMultiplier
    }
    if (f.mealSource === 'street') {
      caloriesAdjusted *= learned.streetCaloriesMultiplier
    }

    if (phase === 'luteal') {
      // Not calories, but a “likely comfort snacking” adjustment signal.
      caloriesAdjusted *= 1.02
    }

    return {
      id: f.id,
      mealName: f.mealName,
      oilAdjustedMl: Math.round(oilAdjusted),
      caloriesAdjusted: Math.round(caloriesAdjusted)
    }
  })

  const unitText = `In your profile, “1 bowl” is normalized to ~${Math.round(profile.foodModel.bowlMl)} ml.`

  return {
    unitText,
    phase,
    learned,
    todaysAdjustments: nextEstimates
  }
}

export function hormoneSmartNutrition(profile: UserProfile, phase: CyclePhase) {
  const suggestions: string[] = []

  if (phase === 'period') {
    suggestions.push('Lean into iron + protein: dal/chana/rajma + vitamin-C on the side.')
    suggestions.push('If cramps are high, reduce very oily/spicy meals and prioritize warm, simple foods.')
  } else if (phase === 'luteal') {
    suggestions.push('PMS craving window: keep “safe sweet” options ready (fruit + nuts, curd, or mildly sweet lassi).')
    suggestions.push('Reduce spicy + high-oil meals a bit to lower bloating probability.')
  } else if (phase === 'follicular') {
    suggestions.push('Higher energy tolerance: you can enjoy more variety; focus on consistent meal timing.')
    if (profile.cycle.pcos) suggestions.push('With PCOS, prioritize high-fiber meals (dal/beans + veggies) and reduce sugary snacks.')
  } else if (phase === 'ovulation') {
    suggestions.push('Steady energy phase: hydrate well and aim for balanced carbs + protein.')
  } else {
    suggestions.push('Set your last period date to unlock cycle-aware recommendations.')
  }

  const ironAdvice = (() => {
    if (phase === 'period' || phase === 'luteal') return 'Increase iron-forward meals during your period/luteal days.'
    return 'Keep iron intake steady across the cycle.'
  })()

  return {
    phase,
    ironAdvice,
    suggestions,
    pmsCravingPrediction:
      phase === 'luteal'
        ? 'Cravings are more likely in this phase—plan a “stop point” snack so you don’t end up with crash foods.'
        : 'Cravings risk looks lower right now—stick with normal meal rhythm.'
  }
}

export function constraintBasedDiet(profile: UserProfile, opts: { skippedMealsToday: boolean; dateISO: string }) {
  const tier = intakeCostForBudgetTier(profile.constraints.budgetPerDayINR)
  const suggestions: string[] = []

  const baseMess = [
    'Mess default plate: dal + rice/roti + one veggie + curd/raita (if tolerated).',
    'Ask for lighter oil tempering and extra veggies.',
    'Choose fruit for dessert instead of sugary snacks.'
  ]

  const baseFastCook = [
    '15–20 min: dal + microwavable rice + sautéed frozen veggies.',
    'Veg option: chana/rajma (pressure-cook batch) + roti + curd.',
    'Snack upgrade: roasted chana + fruit (helps cravings without the sugar crash).'
  ]

  if (profile.constraints.hostelOrMess) suggestions.push(...baseMess)
  if (profile.constraints.cookingTimeAvailable && profile.constraints.ingredientAccess) suggestions.push(...baseFastCook)
  if (!profile.constraints.ingredientAccess) suggestions.push('Ingredient access seems limited—focus on mess staples and shelf-stable proteins like dal/eggs.')

  if (!profile.constraints.cookingTimeAvailable) {
    suggestions.push('Since cooking time is tight, prioritize no-cook/low-cook options: curd/raita + fruit + roti/dal.')
  }

  if (opts.skippedMealsToday) {
    suggestions.push('You skipped meals today: start with a smaller, gentler breakfast (curd/fruit/dal) to avoid late-night overcompensation.')
    suggestions.push('Recovery snack: nuts/roasted chana + water/ORS to prevent dehydration and energy crashes.')
  }

  if (tier === 'tight') {
    suggestions.push('Budget mode: keep it simple—dal + rice/roti + one veggie is usually the highest value meal.')
  } else if (tier === 'medium') {
    suggestions.push('Value mode: add one “upgrade” item (curd/eggs/chana) for better satiety.')
  } else {
    suggestions.push('Comfort mode: include a variety of iron + fiber sources to support cycle-aware goals.')
  }

  return {
    budgetTier: tier,
    suggestions: suggestions.slice(0, 7)
  }
}

export function examModeNutrition(profile: UserProfile, dateISO: string) {
  const active = examModeActive(profile, dateISO)
  if (!active) {
    return { active: false, title: 'Exam Mode', message: 'Not active today. Enable exam dates in Profile to unlock brain-boosting adjustments.' }
  }

  const safeCaffeineCutoff = Math.min(14, profile.preferences.caffeineLatestHour24) // keep early for sleep protection

  const suggestions = [
    'Brain-friendly meal rhythm: eat before you start intense studying (don’t run on empty).',
    'Lower the “crash” factor: swap very sugary snacks for fruit + nuts / roasted chana.',
    'Hydration checkpoints every 60–90 minutes—small sips beat chugging during exams.',
    `Caffeine timing: aim for last caffeine by ~${safeCaffeineCutoff}:00 to protect sleep.`
  ]

  return {
    active: true,
    title: 'Exam Mode Nutrition AI',
    message: 'You’re in exam week—switching recommendations to focus-friendly, sleep-protecting choices.',
    suggestions
  }
}

export function causalWeightExplanation(profile: UserProfile, symptoms: SymptomLog[], dateISO: string) {
  const phase = cyclePhaseForDate(profile, dateISO)
  if (symptoms.length < 3) return { likelyCause: 'unknown', explanation: 'Log weight + a quick bloating/sodium rating for a few days—then we’ll explain patterns when it changes.' }

  const today = symptoms.find((s) => s.dateISO === dateISO) ?? symptoms[0]
  const prev = symptoms.find((s) => s.dateISO < dateISO) ?? symptoms[1]
  const prevWeight = prev.weightKg ?? null
  const todayWeight = today.weightKg ?? null

  if (todayWeight == null || prevWeight == null) {
    return { likelyCause: 'unknown', explanation: 'Add daily weight entries to unlock causal explanations (water retention vs fat change signals).' }
  }

  const delta = todayWeight - prevWeight
  const deltaAbs = Math.abs(delta)
  const weightIncreasesLikely = delta >= 0.6

  const bloatHigh = today.bloating >= 7
  const sodiumHigh = profile.lifestyle.saltIntakeHigh || today.sodiumDayRating >= 7
  const sleepLow = today.sleepHours <= 6.5

  if (!weightIncreasesLikely || deltaAbs < 0.6) {
    return { likelyCause: 'stable', explanation: 'Your weight trend looks relatively stable. If you feel bloated or tired, that may be cycle/sleep driven.' }
  }

  const reasons: string[] = []
  if (phase === 'luteal') reasons.push('luteal-phase water retention')
  if (bloatHigh) reasons.push('elevated bloating today')
  if (sodiumHigh) reasons.push('higher sodium / water retention')
  if (sleepLow) reasons.push('shorter sleep (often worsens water balance)')

  const likelyCause = reasons.length ? 'water retention (likely)' : 'unknown driver'

  return {
    likelyCause,
    explanation:
      reasons.length > 0
        ? `Weight gain likely relates to ${reasons.join(' + ')}. This is often reversible and not the same as fat gain.`
        : 'Weight gain might be multi-factor. Log bloating/sodium/sleep to improve explanations.'
  }
}

export function hydrationPatternDetection(profile: UserProfile, symptoms: SymptomLog[], dateISO: string) {
  const today = symptoms.find((s) => s.dateISO === dateISO) ?? symptoms[0]
  const recent = symptoms.slice(0, 14)
  if (recent.length < 7) {
    return { statement: 'Hydration pattern detection needs a week of logs. Add daily water + headaches to personalize quickly.', strength: 'low' as const }
  }

  const avgHeadache = (arr: SymptomLog[]) => arr.reduce((s, x) => s + x.headaches, 0) / Math.max(1, arr.length)

  // Compare lower-water days to higher-water days using profile-based target for simplicity.
  const goal = hydrationTargetMl(profile, { dateISO, phase: cyclePhaseForDate(profile, dateISO), symptomToday: today })
  const low = recent.filter((s) => s.waterConsumedMl < goal * 0.6)
  const high = recent.filter((s) => s.waterConsumedMl >= goal * 0.6)

  if (low.length < 3 || high.length < 3) {
    return { statement: 'Not enough variation yet—keep logging water for clearer dehydration headache patterns.', strength: 'low' as const }
  }

  const diff = avgHeadache(low) - avgHeadache(high)
  if (diff >= 2.2) {
    return { statement: 'Pattern detected: you tend to get more headaches on lower-hydration days.', strength: 'high' as const }
  }
  if (diff >= 1.2) {
    return { statement: 'Pattern detected: low hydration days slightly increase headache likelihood for you.', strength: 'medium' as const }
  }
  return { statement: 'Headaches don’t strongly track hydration in your recent logs—other triggers may dominate.', strength: 'low' as const }
}

export function dailyRegionalLearningSummary(profile: UserProfile, foods: FoodLog[], dateISO: string) {
  const relevant = foods.filter((f) => f.dateISO === dateISO)
  const sabziLogs = relevant.filter((f) => f.mealSource === 'homemade' && f.mealStyle === 'sabzi')
  const streetLogs = relevant.filter((f) => f.mealSource === 'street')

  const learned = profile.foodModel.multipliers

  const bits: string[] = []
  if (sabziLogs.length) {
    const last = sabziLogs[0]
    bits.push(`Sabzi oil now uses multiplier ×${learned.sabziOilMlMultiplier.toFixed(2)} based on your calibrations.`)
    if (last.oilActualMl) bits.push('Last entry included actual oil—nice calibration signal.')
  }
  if (streetLogs.length) bits.push(`Street calories use multiplier ×${learned.streetCaloriesMultiplier.toFixed(2)}.`)
  if (!bits.length) bits.push('Log a couple meals with spice + optional calibration values to activate personalized regional estimates.')

  return bits
}

