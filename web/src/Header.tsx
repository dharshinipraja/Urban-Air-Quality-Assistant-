import { Icon } from './icons';
import type { Theme } from './themeStorage';
import { COPY, type Language } from './i18n';

/** Sticky navigation with location, language and theme controls. */
export function Header({
  location,
  onLocate,
  theme: _theme,
  onTheme,
  language,
  onLanguage,
}: {
  location: string;
  onLocate: () => void;
  theme: Theme;
  onTheme: () => void;
  language: Language;
  onLanguage: (language: Language) => void;
}): JSX.Element {
  const copy = COPY[language];
  return (
    <header className="site-header" data-theme={_theme}>
      <div className="header-inner">
        <a className="brand" href="#main-content">
          {copy.brand}
        </a>
        <span className="header-location muted" title={location}>
          {location}
        </span>
        <div className="header-actions">
          <button
            className="icon-button location-button"
            type="button"
            onClick={onLocate}
            aria-label={copy.locate}
          >
            <Icon name="air" />
            <span>{copy.locate}</span>
          </button>
          <select
            value={language}
            onChange={event => onLanguage(event.target.value as Language)}
            aria-label={copy.language}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="ta">தமிழ்</option>
          </select>
          <button
            className="icon-button theme-button"
            type="button"
            onClick={onTheme}
            aria-label={copy.theme}
          >
            <Icon name="sun" />
          </button>
        </div>
      </div>
    </header>
  );
}
