import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CitySuggestion, AdministrativeOption, SavedPlace } from './locationTypes';
import type { Language } from './i18n';

const TEXT = {
  en: {
    title: 'Choose your location',
    explain:
      'Choose a method. Your location is saved only on this device after you confirm it. City search text is sent to Open-Meteo. Confirmed coordinates go to Open-Meteo for air-quality data. Coordinates are also checked against Survey of India / Esri India district boundaries; device and manually selected coordinates are sent to OpenStreetMap for address verification. Provider lookup results are cached for up to 30 days to reduce repeat requests; they are not saved as a server-side user profile.',
    automatic: 'Use My Current Location',
    manual: 'Enter Location Manually',
    allow: 'Allow Location Access',
    manualAction: 'Enter Location Manually',
    close: 'Cancel',
    country: 'Country',
    india: 'India',
    state: 'State / Union Territory',
    stateSearch: 'Search state or Union Territory',
    district: 'District',
    districtSearch: 'Search district',
    city: 'City or locality',
    citySearch: 'Type a city or locality, then search',
    search: 'Search',
    choose: 'Choose a result',
    confirm: 'Confirm and save location',
    retry: 'Retry location',
    permission:
      'Your browser will request precise device location only after you choose Allow. No IP-based location is used. Your location is not tracked in the background.',
    accuracy: 'Accuracy radius',
    high: 'High',
    moderate: 'Moderate',
    low: 'Low',
    accuracyNote: 'These display bands are not guarantees of GPS accuracy.',
    detected: 'Detected address',
    loading: 'Loading…',
    searching: 'Searching…',
    noStates: 'State list is unavailable. Check your connection.',
    noDistricts: 'District list is unavailable. Check your connection.',
    noCities: 'No matching cities or localities. Try another spelling.',
    notFound:
      'Address lookup failed. Your coordinates are retained here; choose a manual location or retry.',
    denied: 'Location permission was denied. You can still choose a location manually.',
    timeout: 'Location request timed out. Retry or enter a location manually.',
    unavailable: 'Device location is unavailable. Retry or enter a location manually.',
    invalid:
      'Could not verify these coordinates against the selected state and district. Choose a more specific location or use device location.',
    validation: 'Could not verify this location right now. Check your connection and try again.',
    placeRequired: 'Select a state, district, and city/locality first.',
    osm: 'Address lookup © OpenStreetMap contributors',
    geonames: 'City suggestions use Open-Meteo location data.',
  },
  hi: {
    title: 'अपनी लोकेशन चुनें',
    explain:
      'तरीका चुनें। पुष्टि के बाद लोकेशन केवल इसी डिवाइस पर सहेजी जाएगी। शहर/इलाके की खोज Open-Meteo को भेजी जाती है। पुष्टि किए गए निर्देशांक वायु गुणवत्ता डेटा के लिए Open-Meteo को भेजे जाएँगे। डिवाइस और मैन्युअल निर्देशांक ज़िला सीमा सत्यापन के लिए Survey of India / Esri India और पता खोज के लिए OpenStreetMap को भेजे जाएँगे। दोबारा अनुरोध घटाने के लिए प्रदाता के परिणाम 30 दिनों तक कैश हो सकते हैं; सर्वर पर उपयोगकर्ता प्रोफ़ाइल नहीं सहेजी जाती।',
    automatic: 'मेरी वर्तमान लोकेशन उपयोग करें',
    manual: 'लोकेशन स्वयं दर्ज करें',
    allow: 'लोकेशन की अनुमति दें',
    manualAction: 'लोकेशन स्वयं दर्ज करें',
    close: 'रद्द करें',
    country: 'देश',
    india: 'भारत',
    state: 'राज्य / केंद्र शासित प्रदेश',
    stateSearch: 'राज्य या केंद्र शासित प्रदेश खोजें',
    district: 'ज़िला',
    districtSearch: 'ज़िला खोजें',
    city: 'शहर या इलाका',
    citySearch: 'शहर या इलाका लिखकर खोजें',
    search: 'खोजें',
    choose: 'परिणाम चुनें',
    confirm: 'पुष्टि करें और सहेजें',
    retry: 'लोकेशन फिर से खोजें',
    permission:
      'आपके अनुमति देने के बाद ही ब्राउज़र सटीक डिवाइस लोकेशन माँगेगा। निर्देशांक इस वेबसाइट के Worker तक जाएँगे और पता खोज तथा वायु गुणवत्ता अनुरोध में उपयोग होंगे। IP आधारित लोकेशन नहीं ली जाएगी।',
    accuracy: 'सटीकता का दायरा',
    high: 'उच्च',
    moderate: 'मध्यम',
    low: 'कम',
    accuracyNote: 'ये केवल प्रदर्शन श्रेणियाँ हैं, GPS सटीकता की गारंटी नहीं।',
    detected: 'पहचाना गया पता',
    loading: 'लोड हो रहा है…',
    searching: 'खोज रहे हैं…',
    noStates: 'राज्य सूची उपलब्ध नहीं है। इंटरनेट कनेक्शन जाँचें।',
    noDistricts: 'ज़िला सूची उपलब्ध नहीं है। इंटरनेट कनेक्शन जाँचें।',
    noCities: 'मिलते-जुलते शहर या इलाके नहीं मिले। वर्तनी बदलकर देखें।',
    notFound: 'पता नहीं मिल सका। निर्देशांक इसी स्क्रीन पर रखे गए हैं; मैन्युअल लोकेशन चुनें या फिर कोशिश करें।',
    denied: 'लोकेशन की अनुमति अस्वीकृत हुई। आप मैन्युअल रूप से लोकेशन चुन सकते हैं।',
    timeout: 'लोकेशन खोजने में समय लगा। फिर कोशिश करें या मैन्युअल लोकेशन दर्ज करें।',
    unavailable: 'डिवाइस लोकेशन उपलब्ध नहीं है। फिर कोशिश करें या मैन्युअल लोकेशन दर्ज करें।',
    invalid:
      'इन निर्देशांकों को चुने गए राज्य और ज़िले से सत्यापित नहीं कर सके। अधिक विशिष्ट लोकेशन चुनें या डिवाइस लोकेशन उपयोग करें।',
    validation: 'अभी लोकेशन सत्यापित नहीं हो सकी। इंटरनेट जाँचकर फिर कोशिश करें।',
    placeRequired: 'पहले राज्य, ज़िला और शहर/इलाका चुनें।',
    osm: 'पता खोज © OpenStreetMap योगदानकर्ता',
    geonames: 'शहर सुझावों में Open-Meteo स्थान डेटा उपयोग होता है।',
  },
  ta: {
    title: 'உங்கள் இருப்பிடத்தைத் தேர்ந்தெடுக்கவும்',
    explain:
      'ஒரு முறையைத் தேர்ந்தெடுக்கவும். உறுதிசெய்த பிறகே இருப்பிடம் இந்தச் சாதனத்தில் சேமிக்கப்படும். நகரம்/பகுதி தேடல் உரை Open-Meteo-க்கு அனுப்பப்படும். உறுதிசெய்த ஆயங்கள் காற்றுத் தரத்திற்காக Open-Meteo-க்கும், மாவட்ட எல்லைச் சரிபார்ப்பிற்காக Survey of India / Esri India-க்கும் அனுப்பப்படும். சாதன மற்றும் கைமுறை ஆயங்கள் முகவரி சரிபார்ப்பிற்காக OpenStreetMap-க்கும் அனுப்பப்படும். மீண்டும் மீண்டும் கோருவதைத் தவிர்க்க வழங்குநர் முடிவுகள் 30 நாட்கள் வரை தற்காலிகமாக சேமிக்கப்படலாம்; சர்வரில் பயனர் சுயவிவரம் சேமிக்கப்படாது.',
    automatic: 'எனது தற்போதைய இருப்பிடத்தைப் பயன்படுத்து',
    manual: 'இருப்பிடத்தை கைமுறையாக உள்ளிடு',
    allow: 'இருப்பிட அணுகலை அனுமதி',
    manualAction: 'இருப்பிடத்தை கைமுறையாக உள்ளிடு',
    close: 'ரத்துசெய்',
    country: 'நாடு',
    india: 'இந்தியா',
    state: 'மாநிலம் / யூனியன் பிரதேசம்',
    stateSearch: 'மாநிலம் அல்லது யூனியன் பிரதேசத்தைத் தேடு',
    district: 'மாவட்டம்',
    districtSearch: 'மாவட்டத்தைத் தேடு',
    city: 'நகரம் அல்லது பகுதி',
    citySearch: 'நகரம் அல்லது பகுதியை உள்ளிட்டு தேடவும்',
    search: 'தேடு',
    choose: 'முடிவைத் தேர்ந்தெடு',
    confirm: 'உறுதிசெய்து சேமி',
    retry: 'இருப்பிடத்தை மீண்டும் முயற்சி செய்',
    permission:
      'நீங்கள் அனுமதித்த பிறகே உலாவி துல்லியமான சாதன இருப்பிடத்தைக் கோரும். ஆயங்கள் இந்தத் தளத்தின் Worker-க்கு அனுப்பப்பட்டு முகவரி தேடலுக்கும் காற்றுத் தரக் கோரிக்கைக்கும் பயன்படும். IP அடிப்படையிலான இருப்பிடம் பயன்படுத்தப்படாது.',
    accuracy: 'துல்லிய ஆரம்',
    high: 'உயர்',
    moderate: 'மிதமான',
    low: 'குறைவு',
    accuracyNote: 'இவை காட்சிக்கான வகைகள் மட்டுமே; GPS துல்லிய உத்தரவாதம் அல்ல.',
    detected: 'கண்டறியப்பட்ட முகவரி',
    loading: 'ஏற்றுகிறது…',
    searching: 'தேடுகிறது…',
    noStates: 'மாநிலப் பட்டியல் கிடைக்கவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.',
    noDistricts: 'மாவட்டப் பட்டியல் கிடைக்கவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.',
    noCities: 'பொருந்தும் நகரம் அல்லது பகுதி இல்லை. வேறு எழுத்தாக்கத்தை முயற்சிக்கவும்.',
    notFound:
      'முகவரியைத் தேட முடியவில்லை. ஆயங்கள் இங்கே தற்காலிகமாக வைக்கப்பட்டுள்ளன; கைமுறை இருப்பிடத்தைத் தேர்வு செய்யவும் அல்லது மீண்டும் முயற்சிக்கவும்.',
    denied: 'இருப்பிட அனுமதி மறுக்கப்பட்டது. கைமுறையாக இருப்பிடத்தைத் தேர்ந்தெடுக்கலாம்.',
    timeout: 'இருப்பிடக் கோரிக்கை காலாவதியானது. மீண்டும் முயற்சிக்கவும் அல்லது கைமுறையாக உள்ளிடவும்.',
    unavailable: 'சாதன இருப்பிடம் கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது கைமுறையாக உள்ளிடவும்.',
    invalid:
      'இந்த ஆயங்கள் தேர்ந்தெடுத்த மாநிலம் மற்றும் மாவட்டத்துடன் பொருந்தவில்லை. மேலும் குறிப்பான இடத்தைத் தேர்வு செய்யவும் அல்லது சாதன இருப்பிடத்தைப் பயன்படுத்தவும்.',
    validation: 'இப்போது இருப்பிடத்தைச் சரிபார்க்க முடியவில்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
    placeRequired: 'முதலில் மாநிலம், மாவட்டம், நகரம்/பகுதியைத் தேர்வு செய்யவும்.',
    osm: 'முகவரி தேடல் © OpenStreetMap பங்களிப்பாளர்கள்',
    geonames: 'நகரப் பரிந்துரைகளுக்கு Open-Meteo இருப்பிடத் தரவு பயன்படுகிறது.',
  },
} as const;

type ReverseResult = {
  id: string;
  latitude: number;
  longitude: number;
  address: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  postcode: string;
};

/** Requests high-accuracy browser coordinates only after the explicit consent action. */
function requestCoordinates(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    });
  });
}

/** Converts an accuracy radius to the requested transparent display bands. */
function accuracyBand(meters: number, language: Language): string {
  const labels = TEXT[language];
  return meters <= 50 ? labels.high : meters <= 200 ? labels.moderate : labels.low;
}

/** Creates a concise header label while retaining the complete address separately. */
function locationLabel(
  city: string,
  locality: string,
  district: string,
  state: string,
  fallback: string
): string {
  return [locality || city, district, state].filter(Boolean).join(', ') || fallback;
}

/** Accessible consent, GPS preview, and India-wide cascaded manual location dialog. */
export function LocationDialog({
  language,
  onClose,
  onConfirm,
  deviceLocationEnabled,
  onDeviceLocationChange,
}: {
  language: Language;
  onClose: () => void;
  onConfirm: (place: SavedPlace) => void;
  deviceLocationEnabled: boolean;
  onDeviceLocationChange: (enabled: boolean) => void;
}): JSX.Element {
  const text = TEXT[language];
  const [mode, setMode] = useState<'choose' | 'manual' | 'gps' | 'preview'>('choose');
  const [states, setStates] = useState<AdministrativeOption[]>([]);
  const [districts, setDistricts] = useState<AdministrativeOption[]>([]);
  const [state, setState] = useState<AdministrativeOption | null>(null);
  const [district, setDistrict] = useState<AdministrativeOption | null>(null);
  const [stateSearch, setStateSearch] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<CitySuggestion[]>([]);
  const [city, setCity] = useState<CitySuggestion | null>(null);
  const [detected, setDetected] = useState<ReverseResult | null>(null);
  const [coordinates, setCoordinates] = useState<{
    lat: number;
    lon: number;
    accuracy: number;
    timestamp: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loadStates = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/locations/states');
      const result = (await response.json()) as { data?: AdministrativeOption[] };
      if (!response.ok || !result.data) throw new Error();
      setStates(result.data);
    } catch {
      setError(text.noStates);
    }
  }, [text.noStates]);
  const filteredStates = useMemo(
    () => states.filter(item => item.name.toLowerCase().includes(stateSearch.toLowerCase())),
    [states, stateSearch]
  );
  const filteredDistricts = useMemo(
    () => districts.filter(item => item.name.toLowerCase().includes(districtSearch.toLowerCase())),
    [districts, districtSearch]
  );

  useEffect(() => {
    void loadStates();
  }, [loadStates]);
  useEffect(() => {
    const previouslyFocusedElement = document.activeElement;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>('button, input, select');
    first?.focus();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onCloseRef.current();
    }
    function onTab(event: KeyboardEvent): void {
      if (event.key !== 'Tab' || !dialog) return;
      const elements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled])'
        )
      );
      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement?.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement?.focus();
      }
    }
    function handleKeyDown(event: KeyboardEvent): void {
      onKeyDown(event);
      onTab(event);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocusedElement instanceof HTMLElement && previouslyFocusedElement.isConnected)
        previouslyFocusedElement.focus();
    };
  }, []);

  async function chooseState(code: string): Promise<void> {
    const selected = states.find(item => String(item.code) === code) ?? null;
    setState(selected);
    setDistrict(null);
    setCity(null);
    setCities([]);
    setDistricts([]);
    setError('');
    if (!selected) return;
    try {
      const response = await fetch(`/api/locations/districts?state_id=${selected.code}`);
      const result = (await response.json()) as { data?: AdministrativeOption[] };
      if (!response.ok || !result.data) throw new Error();
      setDistricts(result.data);
    } catch {
      setError(text.noDistricts);
    }
  }

  async function searchCities(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!state || !district || query.trim().length < 2) {
      setError(text.placeRequired);
      return;
    }
    setBusy(true);
    setError('');
    setCities([]);
    setCity(null);
    try {
      const params = new URLSearchParams({
        q: query.trim(),
        state_id: String(state.code),
        district_id: String(district.code),
      });
      const response = await fetch(`/api/locations/cities?${params}`);
      const result = (await response.json()) as { data?: CitySuggestion[]; error?: string };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.data) throw new Error(result.error);
      setCities(result.data);
      if (!result.data.length) setError(text.noCities);
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  async function locate(): Promise<void> {
    if (!deviceLocationEnabled) return;
    setMode('gps');
    setBusy(true);
    setError('');
    setDetected(null);
    setCoordinates(null);
    try {
      const position = await requestCoordinates();
      const coords = {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
      };
      if (
        ![coords.lat, coords.lon, coords.accuracy, coords.timestamp].every(Number.isFinite) ||
        coords.lat < -90 ||
        coords.lat > 90 ||
        coords.lon < -180 ||
        coords.lon > 180 ||
        coords.accuracy < 0
      )
        throw new Error('invalid-coordinates');
      setCoordinates(coords);
      const response = await fetch('/api/location/reverse-geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: coords.lat, lon: coords.lon }),
      });
      const result = (await response.json()) as { location?: ReverseResult };
      if (response.status === 503) throw new Error(text.validation);
      if (!response.ok || !result.location) throw new Error(text.notFound);
      setDetected(result.location);
      setMode('preview');
    } catch (cause) {
      if (
        cause instanceof Error &&
        (cause.message === text.notFound || cause.message === text.validation)
      )
        setError(cause.message);
      else if (cause instanceof Error && cause.message === 'invalid-coordinates')
        setError(text.unavailable);
      else if (typeof cause === 'object' && cause !== null && 'code' in cause) {
        const code = (cause as GeolocationPositionError).code;
        setError(code === 1 ? text.denied : code === 3 ? text.timeout : text.unavailable);
      } else
        setError(
          cause instanceof Error && cause.message === 'unsupported'
            ? text.unavailable
            : text.notFound
        );
      setMode('gps');
    } finally {
      setBusy(false);
    }
  }

  async function confirmGps(): Promise<void> {
    if (!detected || !coordinates) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/location/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: detected.latitude,
          lon: detected.longitude,
          state: detected.state,
          district: detected.district,
        }),
      });
      const result = (await response.json()) as { verified?: boolean; location?: ReverseResult };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.verified || !result.location) {
        setError(text.invalid);
        return;
      }
      onConfirm({
        id: detected.id,
        name: locationLabel(
          detected.city,
          detected.locality,
          detected.district,
          detected.state,
          detected.address
        ),
        address: detected.address,
        lat: coordinates.lat,
        lon: coordinates.lon,
        state: detected.state,
        district: detected.district,
        city: detected.city,
        locality: detected.locality,
        postcode: detected.postcode,
        accuracyM: coordinates.accuracy,
        capturedAt: coordinates.timestamp,
        method: 'device',
      });
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  async function confirmManual(): Promise<void> {
    if (!state || !district || !city) {
      setError(text.placeRequired);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/location/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: city.latitude,
          lon: city.longitude,
          state: state.name,
          district: district.name,
        }),
      });
      const result = (await response.json()) as { verified?: boolean; location?: ReverseResult };
      if (response.status === 503) {
        setError(text.validation);
        return;
      }
      if (!response.ok || !result.verified) {
        setError(text.invalid);
        return;
      }
      onConfirm({
        id: city.id,
        name: locationLabel(city.name, '', district.name, state.name, city.name),
        lat: city.latitude,
        lon: city.longitude,
        state: state.name,
        stateId: state.code,
        district: district.name,
        districtId: district.code,
        city: city.name,
        locality: '',
        postcode: city.postcode ?? result.location?.postcode ?? '',
        address: result.location?.address,
        method: 'manual',
      });
    } catch {
      setError(text.validation);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="location-backdrop" role="presentation">
      <section
        ref={dialogRef}
        className="location-dialog card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-title"
      >
        <button
          className="location-close secondary"
          type="button"
          onClick={onClose}
          aria-label={text.close}
        >
          ×
        </button>
        <h2 id="location-title">{text.title}</h2>
        <p>{text.explain}</p>
        {mode === 'choose' && (
          <div className="location-actions">
            <label className="device-location-toggle">
              <input
                type="checkbox"
                checked={deviceLocationEnabled}
                onChange={event => onDeviceLocationChange(event.target.checked)}
              />{' '}
              {text.automatic}
            </label>
            <button
              className="button"
              type="button"
              onClick={() => setMode('gps')}
              disabled={!deviceLocationEnabled}
            >
              {text.automatic}
            </button>
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manual}
            </button>
            <p>{text.permission}</p>
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        {mode === 'gps' && (
          <div>
            <p>{text.permission}</p>
            <button className="button" type="button" onClick={() => void locate()} disabled={busy}>
              {busy ? text.loading : text.allow}
            </button>
            {coordinates && (
              <p>
                {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manualAction}
            </button>
          </div>
        )}
        {mode === 'preview' && detected && coordinates && (
          <div>
            <h3>{text.detected}</h3>
            <p>{detected.address}</p>
            <p>
              {text.accuracy}: {Math.round(coordinates.accuracy)} m (
              {accuracyBand(coordinates.accuracy, language)}). {text.accuracyNote}
            </p>
            <p>
              {coordinates.lat.toFixed(5)}, {coordinates.lon.toFixed(5)}
            </p>
            {error && <p role="alert">{error}</p>}
            <button
              className="button"
              type="button"
              onClick={() => void confirmGps()}
              disabled={busy}
            >
              {busy ? text.loading : text.confirm}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => void locate()}
              disabled={busy}
            >
              {text.retry}
            </button>
            <button className="secondary" type="button" onClick={() => setMode('manual')}>
              {text.manualAction}
            </button>
          </div>
        )}
        {mode === 'manual' && (
          <div className="location-manual">
            <label>
              {text.country}
              <input value={text.india} readOnly />
            </label>
            <label>
              {text.state}
              <input
                value={stateSearch}
                onChange={event => setStateSearch(event.target.value)}
                placeholder={text.stateSearch}
              />
              <select
                value={state ? String(state.code) : ''}
                onChange={event => void chooseState(event.target.value)}
              >
                <option value="">{text.choose}</option>
                {filteredStates.map(item => (
                  <option key={item.id} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text.district}
              <input
                value={districtSearch}
                onChange={event => setDistrictSearch(event.target.value)}
                placeholder={text.districtSearch}
                disabled={!state}
              />
              <select
                value={district ? String(district.code) : ''}
                onChange={event => {
                  const selected =
                    districts.find(item => String(item.code) === event.target.value) ?? null;
                  setDistrict(selected);
                  setCity(null);
                  setCities([]);
                }}
                disabled={!state}
              >
                <option value="">{text.choose}</option>
                {filteredDistricts.map(item => (
                  <option key={item.id} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <form onSubmit={event => void searchCities(event)}>
              <label>
                {text.city}
                <input
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder={text.citySearch}
                  disabled={!district}
                  minLength={2}
                  maxLength={80}
                />
              </label>
              <button className="button" type="submit" disabled={!district || busy}>
                {busy ? text.searching : text.search}
              </button>
            </form>
            <label>
              {text.choose}
              <select
                value={city?.id ?? ''}
                onChange={event =>
                  setCity(cities.find(item => item.id === event.target.value) ?? null)
                }
                disabled={!cities.length}
              >
                <option value="">{text.choose}</option>
                {cities.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}, {item.district}, {item.state}
                  </option>
                ))}
              </select>
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="button"
              type="button"
              onClick={() => void confirmManual()}
              disabled={busy}
            >
              {busy ? text.loading : text.confirm}
            </button>
          </div>
        )}
        <button className="secondary" type="button" onClick={onClose}>
          {text.close}
        </button>
      </section>
    </div>
  );
}
