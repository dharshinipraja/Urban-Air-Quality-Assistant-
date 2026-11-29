import type { Advice, Recommendation } from '../../shared/src/index';
import { Icon } from './icons';
import type { Copy, Language } from './i18n';

const localized: Record<Language, Record<string, [string, string]>> = {
  en: {},
  hi: {
    timing: [
      'बाहरी योजनाएँ कम प्रदूषण वाले समय पर रखें',
      'प्रदूषण अधिक होने पर सड़क किनारे कठिन गतिविधि से बचें।',
    ],
    mask: ['बाहर अच्छी तरह फिट N95/FFP2 पहनें', 'कपड़े के मास्क बारीक कणों को प्रभावी ढंग से नहीं रोकते।'],
    car: ['धीमे ट्रैफ़िक में रीसर्क्युलेशन चलाएँ', 'इससे सड़क का धुआँ अंदर कम आ सकता है।'],
    route: ['कम व्यस्त, हरित रास्ता चुनें', 'यातायात से एक गली दूर सड़क पर सीधे धुएँ का संपर्क कम हो सकता है।'],
    seal: ['व्यस्त सड़क की ओर की दरारें बंद करें', 'प्रदूषण के समय स्पष्ट रिसाव बंद रखें और खिड़कियाँ बंद करें।'],
    clean: ['सूखी झाड़-पोंछ की जगह गीला पोछा लगाएँ', 'गीली सफ़ाई जमे कणों को हवा में लौटने से रोकती है।'],
    burning: ['अगरबत्ती, मोमबत्ती और घर के अंदर जलाने से बचें', 'इनसे घर के अंदर बारीक कण बढ़ते हैं।'],
    purifier: [
      'प्यूरीफायर सही सेटिंग पर चलाएँ',
      'जहाँ लोग अधिक समय बिताते हैं वहाँ साफ़ HEPA फ़िल्टर इस्तेमाल करें।',
    ],
    'filter-room': ['एक साफ़ कमरा तैयार करें', 'सोने वाले कमरे में दरवाज़ा बंद रखें और कणों के स्रोत घटाएँ।'],
    transit: ['यात्राएँ जोड़ें या सार्वजनिक परिवहन लें', 'कम कार यात्राएँ स्थानीय धुआँ घटाती हैं।'],
    cooking: ['खाना बनाते समय एग्जॉस्ट चलाएँ', 'साफ़ खाना पकाने से घर का धुआँ और पड़ोस का उत्सर्जन घटता है।'],
  },
  ta: {
    timing: [
      'வெளிப்புறத் திட்டங்களை மாசு குறைந்த நேரத்திற்கு மாற்றுங்கள்',
      'மாசு அதிகமாக இருக்கும்போது சாலையோரக் கடினச் செயல்பாட்டைத் தவிர்க்கவும்.',
    ],
    mask: [
      'வெளியே நன்கு பொருந்தும் N95/FFP2 அணியுங்கள்',
      'துணி முகக்கவசங்கள் நுண்துகள்களைச் சிறப்பாக வடிகட்டுவதில்லை.',
    ],
    car: ['நெரிசலில் காற்றை மறுசுழற்சி செய்யுங்கள்', 'இதனால் சாலைப் புகை உள்ளே வருவது குறையலாம்.'],
    route: [
      'அமைதியான, பசுமையான பாதையைத் தேர்வுசெய்யுங்கள்',
      'போக்குவரத்திலிருந்து ஒரு தெரு தள்ளிச் செல்வதால் நேரடி புகை வெளிப்பாடு குறையலாம்.',
    ],
    seal: [
      'பரபரப்பான சாலையை நோக்கிய இடைவெளிகளை மூடுங்கள்',
      'மாசு அதிகமான நேரத்தில் கசிவுகளை அடைத்து ஜன்னல்களை மூடுங்கள்.',
    ],
    clean: [
      'உலர் தூசித் துடைப்புக்குப் பதில் ஈரத் துடைப்பம் பயன்படுத்துங்கள்',
      'ஈரமான சுத்தம் படிந்த துகள்கள் மீண்டும் காற்றில் கலப்பதைத் தடுக்கிறது.',
    ],
    burning: [
      'ஊதுபத்தி, மெழுகுவர்த்தி, வீட்டுக்குள் எரிப்பதைத் தவிர்க்கவும்',
      'இவை வீட்டுக்குள் நுண்துகள்களை அதிகரிக்கும்.',
    ],
    purifier: [
      'சுத்திகரிப்பானைச் சரியான அமைப்பில் இயக்குங்கள்',
      'மக்கள் அதிக நேரம் இருக்கும் அறையில் சுத்தமான HEPA வடிகட்டியைப் பயன்படுத்துங்கள்.',
    ],
    'filter-room': [
      'ஒரு சுத்தமான அறையை உருவாக்குங்கள்',
      'தூங்கும் அறைக் கதவை மூடி துகள் மூலங்களைக் குறையுங்கள்.',
    ],
    transit: [
      'பயணங்களை ஒன்றிணைக்கவும் அல்லது பொதுப் போக்குவரத்தைப் பயன்படுத்தவும்',
      'குறைவான தனியார் கார் பயணங்கள் உள்ளூர் புகையைக் குறைக்கும்.',
    ],
    cooking: [
      'சமைக்கும்போது வெளியேற்ற விசிறியை இயக்குங்கள்',
      'தூய்மையான சமையல் உட்புறப் புகையையும் சுற்றுப்புற உமிழ்வையும் குறைக்கும்.',
    ],
  },
};
const priorities: Record<Language, Record<Recommendation['priority'], string>> = {
  en: { high: 'high', medium: 'medium', low: 'low' },
  hi: { high: 'उच्च', medium: 'मध्यम', low: 'कम' },
  ta: { high: 'அதிகம்', medium: 'நடுத்தரம்', low: 'குறைவு' },
};

/** Shows one recommendation group with its interface language. */
export function RecommendationGrid({
  title,
  items,
  labels,
  language,
}: {
  title: string;
  items: Recommendation[];
  labels: Copy;
  language: Language;
}): JSX.Element {
  return (
    <section aria-labelledby={title}>
      <h2 id={title}>{title}</h2>
      <div className="grid">
        {items.map(item => {
          const translation = localized[language][item.id];
          const biomassAdvice = item.id === 'cooking' && item.title.includes('gradual switch');
          const translatedTitle =
            biomassAdvice && language === 'hi'
              ? 'बायोमास खाना पकाने से धीरे-धीरे स्वच्छ ईंधन की ओर जाएँ'
              : biomassAdvice && language === 'ta'
                ? 'உயிரி எரிபொருள் சமையலிலிருந்து படிப்படியாக மாறுங்கள்'
                : (translation?.[0] ?? item.title);
          return (
            <article className="card recommendation" key={item.id}>
              <Icon name="air" />
              <div>
                <span className="priority">
                  <Icon name="priority" />
                  {priorities[language][item.priority]} {labels.priority}
                </span>
                <h3>{translatedTitle}</h3>
                <p>{translation?.[1] ?? item.why}</p>
                <p className="impact">
                  <strong>{labels.impact}</strong> {item.impact.exposureReductionPctRange}
                  {item.impact.co2SavedGrams ? ` · ~${item.impact.co2SavedGrams}g CO₂` : ''}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** Maps all decision engine groups into the dashboard. */
export function RecommendationGroups({
  advice,
  titles,
  labels,
  language,
}: {
  advice: Advice;
  titles: [string, string, string];
  labels: Copy;
  language: Language;
}): JSX.Element {
  return (
    <>
      <RecommendationGrid
        title={titles[0]}
        items={advice.dailyRoutine}
        labels={labels}
        language={language}
      />
      <RecommendationGrid
        title={titles[1]}
        items={advice.indoorAir}
        labels={labels}
        language={language}
      />
      <RecommendationGrid
        title={titles[2]}
        items={advice.sustainableAlternatives}
        labels={labels}
        language={language}
      />
    </>
  );
}
