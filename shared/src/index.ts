/** A household context used to tailor practical air-quality advice. */
export interface Profile {
  commuteMode?: 'car' | 'public' | 'bike' | 'walk';
  hasPurifier?: boolean;
  homeType?: 'apartment' | 'house';
  cookingFuel?: 'gas' | 'electric' | 'biomass';
  hasChildren?: boolean;
  hasElderly?: boolean;
  hasRespiratoryCondition?: boolean;
  pregnancy?: boolean;
}

/** A single, actionable recommendation with deliberately conservative impact estimates. */
export interface Recommendation {
  id: string;
  title: string;
  why: string;
  priority: 'high' | 'medium' | 'low';
  impact: { exposureReductionPctRange: string; co2SavedGrams?: number; basis: string };
}

/** The deterministic advice returned by the decision engine. */
export interface Advice {
  location: string;
  aqi: number;
  pm25: number;
  category: string;
  risk: string;
  summary: string;
  dailyRoutine: Recommendation[];
  indoorAir: Recommendation[];
  sustainableAlternatives: Recommendation[];
  medicalNote?: string;
}

/** A single modelled hour supplied to the deterministic advice engine. */
export interface AdviceForecastPoint {
  time: string;
  aqi: number;
  pm25: number;
}

/** Context used to tailor timing recommendations to the next-day forecast. */
export interface AdviceContext {
  forecast?: readonly AdviceForecastPoint[];
}

const IMPACT_BASIS =
  'Approximate exposure reduction; actual benefit depends on fit, room size, and outdoor pollution.';
const categoryFor = (aqi: number): { category: string; risk: string } => {
  if (aqi <= 50) return { category: 'Good', risk: 'Low' };
  if (aqi <= 100) return { category: 'Moderate', risk: 'Moderate' };
  if (aqi <= 150)
    return { category: 'Unhealthy for sensitive groups', risk: 'High for sensitive groups' };
  if (aqi <= 200) return { category: 'Unhealthy', risk: 'High' };
  if (aqi <= 300) return { category: 'Very unhealthy', risk: 'Very high' };
  return { category: 'Hazardous', risk: 'Emergency-level' };
};

/** Converts an AQI-style score and household profile into transparent, local advice. */
export function buildAdvice(
  location: string,
  aqi: number,
  pm25: number,
  profile: Profile = {},
  context: AdviceContext = {}
): Advice {
  const safeAqi = Math.max(0, Math.round(aqi));
  const level = categoryFor(safeAqi);
  const sensitive = Boolean(
    profile.hasChildren ||
    profile.hasElderly ||
    profile.hasRespiratoryCondition ||
    profile.pregnancy
  );
  const highPollution = safeAqi > 100;
  const forecastWindow = bestCleanerWindow(context.forecast, safeAqi);
  const routine: Recommendation[] = [
    {
      id: 'timing',
      title: highPollution
        ? 'Move outdoor plans to a cleaner window'
        : 'Check conditions before outdoor plans',
      why: forecastWindow
        ? `The cleaner forecast window is ${forecastWindow}; move optional outdoor activity to that time.`
        : highPollution
          ? 'Avoid strenuous roadside activity while pollution is elevated.'
          : 'Conditions can change quickly during winter inversions.',
      priority: highPollution ? 'high' : 'low',
      impact: {
        exposureReductionPctRange: highPollution ? '20–50%' : '5–15%',
        basis: IMPACT_BASIS,
      },
    },
    {
      id: 'mask',
      title: highPollution
        ? 'Use a well-fitted N95/FFP2 outdoors'
        : 'Keep a well-fitted mask ready',
      why: 'Cloth masks do not filter fine particles effectively.',
      priority: highPollution ? 'high' : 'low',
      impact: { exposureReductionPctRange: '30–60%', basis: IMPACT_BASIS },
    },
  ];
  if (profile.commuteMode === 'car')
    routine.push({
      id: 'car',
      title: 'Use recirculation in slow traffic',
      why: 'This can reduce intake of roadside exhaust; open windows after leaving traffic.',
      priority: 'medium',
      impact: { exposureReductionPctRange: '10–30%', basis: IMPACT_BASIS },
    });
  if (profile.commuteMode === 'bike' || profile.commuteMode === 'walk')
    routine.push({
      id: 'route',
      title: 'Choose a quieter, greener route',
      why: 'A street one block from traffic can have less direct exhaust exposure.',
      priority: 'medium',
      impact: { exposureReductionPctRange: '10–25%', basis: IMPACT_BASIS },
    });
  const indoor: Recommendation[] = [
    {
      id: 'seal',
      title: 'Close gaps facing busy roads',
      why:
        profile.homeType === 'house'
          ? 'Seal obvious gaps around exterior doors and windows during pollution peaks.'
          : 'Keep apartment windows facing busy roads closed during pollution peaks.',
      priority: highPollution ? 'high' : 'medium',
      impact: { exposureReductionPctRange: '10–25%', basis: IMPACT_BASIS },
    },
    {
      id: 'clean',
      title: 'Wet-mop instead of dry dusting',
      why: 'Wet cleaning avoids stirring settled particles back into the air.',
      priority: 'medium',
      impact: { exposureReductionPctRange: '5–15%', basis: IMPACT_BASIS },
    },
    {
      id: 'burning',
      title: 'Skip incense, candles, smoking and indoor burning',
      why: 'These sources add fine particles indoors when outdoor air is already polluted.',
      priority: 'high',
      impact: { exposureReductionPctRange: '10–35%', basis: IMPACT_BASIS },
    },
  ];
  indoor.unshift(
    profile.hasPurifier
      ? {
          id: 'purifier',
          title: 'Run your purifier on an appropriate setting',
          why: 'Use a clean HEPA filter in the room where people spend the most time.',
          priority: 'high',
          impact: { exposureReductionPctRange: '30–70%', basis: IMPACT_BASIS },
        }
      : {
          id: 'filter-room',
          title: 'Create one cleaner room',
          why: 'Keep doors closed and reduce particle sources in the room used for sleeping.',
          priority: 'high',
          impact: { exposureReductionPctRange: '10–30%', basis: IMPACT_BASIS },
        }
  );
  const sustainable: Recommendation[] = [
    {
      id: 'transit',
      title: 'Combine trips or use public transit when practical',
      why: 'Fewer individual car trips reduce local tailpipe pollution.',
      priority: 'medium',
      impact: {
        exposureReductionPctRange: 'community benefit',
        co2SavedGrams: 1200,
        basis: 'Approximate CO₂ avoided per replaced short car trip.',
      },
    },
    {
      id: 'cooking',
      title:
        profile.cookingFuel === 'biomass'
          ? 'Plan a gradual switch away from biomass cooking'
          : 'Use exhaust ventilation while cooking',
      why: 'Cleaner cooking reduces harmful indoor smoke and neighbourhood emissions.',
      priority: profile.cookingFuel === 'biomass' ? 'high' : 'medium',
      impact: { exposureReductionPctRange: '10–40%', basis: IMPACT_BASIS },
    },
  ];
  return {
    location,
    aqi: safeAqi,
    pm25: Math.max(0, Math.round(pm25)),
    category: level.category,
    risk: level.risk,
    summary: `${level.category} air quality in ${location}. ${sensitive && highPollution ? 'Sensitive household members should reduce outdoor exposure today.' : 'Use the steps below to reduce avoidable exposure.'}`,
    dailyRoutine: routine,
    indoorAir: indoor,
    sustainableAlternatives: sustainable,
    medicalNote: sensitive
      ? 'This is general air-quality guidance, not medical advice. If symptoms worsen or you have a heart or lung condition, contact a clinician.'
      : undefined,
  };
}

/** Selects the lowest forecast AQI below current conditions, preserving provider order on ties. */
function bestCleanerWindow(
  forecast: readonly AdviceForecastPoint[] | undefined,
  currentAqi: number
): string | null {
  let best: AdviceForecastPoint | undefined;
  for (const point of forecast ?? []) {
    if (!Number.isFinite(point.aqi) || !point.time || point.aqi >= currentAqi) continue;
    if (!best || point.aqi < best.aqi) best = point;
  }
  return best?.time ?? null;
}

/** Backwards-compatible concise advice helper. */
export function getAdvice(input: { location: string; aqi: number }): string {
  const summary = buildAdvice(input.location, input.aqi, 0).summary;
  return input.aqi <= 50 ? `Air quality is acceptable. ${summary}` : summary;
}
