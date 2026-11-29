import type { Profile } from '../../shared/src/index';
import type { Copy } from './i18n';

interface ProfileFormProps {
  profile: Profile;
  onChange: (key: keyof Profile, value: Profile[keyof Profile]) => void;
  onClear: () => void;
  labels: Copy;
}

const CHECKBOX_FIELDS = [
  ['hasPurifier', 'purifier'],
  ['hasChildren', 'children'],
  ['hasElderly', 'elderly'],
  ['hasRespiratoryCondition', 'respiratory'],
  ['pregnancy', 'pregnancy'],
] as const satisfies ReadonlyArray<readonly [keyof Profile, keyof Copy]>;

/** Browser-only household controls that influence the deterministic plan. */
export function ProfileForm({ profile, onChange, onClear, labels }: ProfileFormProps): JSX.Element {
  return (
    <aside className="card settings" aria-labelledby="household-title">
      <div>
        <h2 id="household-title">{labels.household}</h2>
        <p className="muted">{labels.private}</p>
      </div>
      <fieldset>
        <legend>{labels.commute}</legend>
        <select
          aria-label={labels.commute}
          value={profile.commuteMode ?? ''}
          onChange={event => onChange('commuteMode', event.target.value as Profile['commuteMode'])}
        >
          <option value="">{labels.chooseCommute}</option>
          <option value="car">{labels.car}</option>
          <option value="public">{labels.public}</option>
          <option value="bike">{labels.bike}</option>
          <option value="walk">{labels.walk}</option>
        </select>
      </fieldset>
      <fieldset>
        <legend>{labels.homeType}</legend>
        <select
          aria-label={labels.homeType}
          value={profile.homeType ?? ''}
          onChange={event => onChange('homeType', event.target.value as Profile['homeType'])}
        >
          <option value="">{labels.chooseHomeType}</option>
          <option value="apartment">{labels.apartment}</option>
          <option value="house">{labels.house}</option>
        </select>
      </fieldset>
      <fieldset>
        <legend>{labels.cooking}</legend>
        <select
          aria-label={labels.cooking}
          value={profile.cookingFuel ?? ''}
          onChange={event => onChange('cookingFuel', event.target.value as Profile['cookingFuel'])}
        >
          <option value="">{labels.chooseFuel}</option>
          <option value="electric">{labels.electric}</option>
          <option value="gas">{labels.gas}</option>
          <option value="biomass">{labels.biomass}</option>
        </select>
      </fieldset>
      <fieldset>
        <legend>{labels.extraCare}</legend>
        {CHECKBOX_FIELDS.map(([key, labelKey]) => (
          <label className="check" key={key}>
            <input
              type="checkbox"
              checked={Boolean(profile[key])}
              onChange={event => onChange(key, event.target.checked)}
            />
            {labels[labelKey]}
          </label>
        ))}
      </fieldset>
      <button className="secondary" type="button" onClick={onClear}>
        {labels.clear}
      </button>
    </aside>
  );
}
