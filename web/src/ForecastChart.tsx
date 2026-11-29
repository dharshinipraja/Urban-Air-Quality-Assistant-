import type { Copy } from './i18n';
/** A forecast data point returned by the backend, explicitly not an observation. */
export interface ForecastPoint {
  time: string;
  pm25: number;
  aqi: number;
}

/** Lazy-loaded accessible chart for provider forecast points. */
export default function ForecastChart({
  points,
  labels,
}: {
  points: ForecastPoint[];
  labels: Copy;
}): JSX.Element {
  if (!points.length)
    return (
      <section className="card">
        <h2>{labels.forecast}</h2>
        <p className="muted">{labels.forecastUnavailable}</p>
      </section>
    );
  const best = points.reduce((current, point) => (point.aqi < current.aqi ? point : current));
  const worst = points.reduce((current, point) => (point.aqi > current.aqi ? point : current));
  const max = Math.max(...points.map(point => point.aqi), 1);
  return (
    <section className="card chart" aria-labelledby="forecast-title">
      <h2 id="forecast-title">{labels.forecast}</h2>
      <p className="muted">
        {labels.lowest}: {best.time} · {labels.highest}: {worst.time}. {labels.forecastNote}
      </p>
      <svg viewBox="0 0 320 190" role="img" aria-label={labels.forecast}>
        <line x1="0" y1="170" x2="320" y2="170" stroke="currentColor" opacity=".3" />
        {points.map((point, index) => (
          <rect
            key={point.time}
            x={index * (320 / points.length)}
            y={170 - (point.aqi / max) * 150}
            width={Math.max(2, 300 / points.length)}
            height={(point.aqi / max) * 150}
            fill="currentColor"
            opacity=".55"
          />
        ))}
      </svg>
      <table className="visually-hidden">
        <caption>{labels.forecast}</caption>
        <tbody>
          {points.map(point => (
            <tr key={point.time}>
              <th>{point.time}</th>
              <td>{point.aqi}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
