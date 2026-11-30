import type { Advice } from '../../shared/src/index';
import { Icon } from './icons';
import type { Copy } from './i18n';
import type { Language } from './i18n';
import type { AirMeasurement } from './locationTypes';

const AQI_TONES = ['good', 'moderate', 'sensitive', 'unhealthy', 'very', 'hazardous'] as const;
const CATEGORY_TRANSLATIONS: Partial<Record<Language, readonly string[]>> = {
  hi: ['अच्छी', 'मध्यम', 'संवेदनशील समूहों के लिए अस्वस्थ', 'अस्वस्थ', 'बहुत अस्वस्थ', 'खतरनाक'],
  ta: [
    'நல்லது',
    'மிதமானது',
    'உணர்திறன் குழுக்களுக்கு ஆரோக்கியமற்றது',
    'ஆரோக்கியமற்றது',
    'மிகவும் ஆரோக்கியமற்றது',
    'ஆபத்தானது',
  ],
};

function aqiBand(aqi: number): number {
  if (aqi <= 50) return 0;
  if (aqi <= 100) return 1;
  if (aqi <= 150) return 2;
  if (aqi <= 200) return 3;
  if (aqi <= 300) return 4;
  return 5;
}

function localizedCategory(language: Language, band: number, fallback: string): string {
  return CATEGORY_TRANSLATIONS[language]?.[band] ?? fallback;
}

function summaryFor(
  language: Language,
  location: string,
  category: string,
  fallback: string
): string {
  if (language === 'en') return fallback;
  if (language === 'hi')
    return `${location} में वायु गुणवत्ता ${category} है। नीचे दिए गए कदमों से प्रदूषण के संपर्क को कम करें।`;
  return `${location} பகுதியில் காற்றுத் தரம் ${category}. கீழே உள்ள வழிமுறைகள் மாசு வெளிப்பாட்டைக் குறைக்க உதவும்.`;
}

function pollutantValues(
  measurement: AirMeasurement | undefined,
  labels: Copy
): ReadonlyArray<readonly [string, number | null]> {
  if (!measurement) return [];
  return [
    [labels.pm25, measurement.pm25],
    [labels.pm10, measurement.pm10],
    [labels.no2, measurement.no2],
    [labels.so2, measurement.so2],
    [labels.o3, measurement.o3],
    [labels.co, measurement.co],
  ];
}

/** Displays the AQI score, pollutant values, and refresh control. */
export function AqiCard({
  advice,
  measurement,
  onRefresh,
  loading,
  labels,
  language,
}: {
  advice: Advice;
  measurement?: AirMeasurement;
  onRefresh: () => void;
  loading: boolean;
  labels: Copy;
  language: Language;
}): JSX.Element {
  const band = aqiBand(advice.aqi);
  const tone = AQI_TONES[band];
  const category = localizedCategory(language, band, advice.category);
  const location = advice.location === 'Your location' ? labels.yourLocation : advice.location;
  const summary = summaryFor(language, location, category, advice.summary);
  const pollutants = pollutantValues(measurement, labels);
  return (
    <section className="card aqi-card" aria-labelledby="aqi-title" aria-busy={loading}>
      <div className="aqi-top">
        <div>
          <p className="muted">{labels.liveTitle}</p>
          <h2 id="aqi-title" className="aqi-value">
            {advice.aqi}
          </h2>
        </div>
        <span className={`band ${tone}`}>
          <Icon name="air" />
          {category}
        </span>
      </div>
      <p>{summary}</p>
      {pollutants.length > 0 && (
        <section className="pollutants" aria-labelledby="pollutants-title">
          <h3 id="pollutants-title">{labels.pollutants}</h3>
          {pollutants.map(([name, value]) => (
            <p key={name}>
              <strong>{name}</strong> {value === null ? '—' : value.toFixed(1)}
            </p>
          ))}
        </section>
      )}
      <div className="aqi-meta">
        <button
          className="icon-button"
          type="button"
          disabled={loading}
          onClick={onRefresh}
          aria-label={labels.refresh}
        >
          <Icon name="refresh" />
        </button>
      </div>
    </section>
  );
}
