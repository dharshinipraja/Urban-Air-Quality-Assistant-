import { useEffect, useState } from 'react';
import { COPY, type Language } from './i18n';

const CHAT_REQUEST_TIMEOUT_MS = 12_000;

/** Answers common website questions locally, including when the device is offline. */
function localAnswer(question: string, language: Language): string {
  const text = question.toLowerCase();
  return (
    answerMedical(text, language) ??
    answerMask(text, language) ??
    answerPurifier(text, language) ??
    answerIndoorAir(text, language) ??
    answerAqi(text, language) ??
    answerCommute(text, language) ??
    COPY[language].answerFallback
  );
}

function answerMedical(text: string, language: Language): string | null {
  const copy = COPY[language];
  if (/diagnos|symptom|medicine|treatment|medical|மருந்து|நோய்|दवा|बीमारी/.test(text))
    return copy.disclaimer;
  return null;
}

function answerMask(text: string, language: Language): string | null {
  if (/mask|n95|ffp2|முகக்கவச|முகமூடி|मास्क/.test(text))
    return language === 'en'
      ? 'A well-fitted N95 or FFP2 filters fine particles better than a cloth mask. Fit matters, and this is general guidance.'
      : language === 'hi'
        ? 'अच्छी तरह फिट N95 या FFP2 मास्क बारीक कणों को कपड़े के मास्क से बेहतर रोकता है। सही फिट ज़रूरी है; यह सामान्य मार्गदर्शन है।'
        : 'நன்கு பொருந்தும் N95 அல்லது FFP2 முகக்கவசம் துணி முகக்கவசத்தைவிட நுண்துகள்களைச் சிறப்பாக வடிகட்டும். சரியான பொருத்தம் முக்கியம்; இது பொதுவான வழிகாட்டுதல்.';
  return null;
}

function answerPurifier(text: string, language: Language): string | null {
  if (/purifier|filter|காற்று சுத்த|प्यूरीफायर/.test(text))
    return language === 'en'
      ? 'Use a correctly sized purifier with a clean HEPA filter in the room where people spend the most time. Keep doors and windows closed during pollution peaks.'
      : language === 'hi'
        ? 'जहाँ लोग अधिक समय बिताते हैं वहाँ सही आकार का साफ़ HEPA फ़िल्टर वाला प्यूरीफायर चलाएँ। प्रदूषण बढ़ने पर दरवाज़े और खिड़कियाँ बंद रखें।'
        : 'மக்கள் அதிக நேரம் இருக்கும் அறையில் சரியான அளவிலான சுத்தமான HEPA வடிகட்டியுடன் சுத்திகரிப்பானைப் பயன்படுத்துங்கள். மாசு அதிகரிக்கும்போது கதவு, ஜன்னல்களை மூடுங்கள்.';
  return null;
}

function answerIndoorAir(text: string, language: Language): string | null {
  if (/indoor|room|window|cook|incense|வீட்ட|அறை|சமை|कमरा|घर|खाना/.test(text))
    return language === 'en'
      ? 'Avoid incense, candles, smoking, and indoor burning. Wet-mop rather than dry-dust, and use kitchen exhaust while cooking.'
      : language === 'hi'
        ? 'अगरबत्ती, मोमबत्ती, धूम्रपान और घर के अंदर जलाने से बचें। सूखी झाड़-पोंछ की जगह गीला पोछा लगाएँ और खाना बनाते समय एग्जॉस्ट चलाएँ।'
        : 'ஊதுபத்தி, மெழுகுவர்த்தி, புகைபிடித்தல் மற்றும் வீட்டுக்குள் எரிப்பதைத் தவிர்க்கவும். உலர் தூசித் துடைப்புக்குப் பதில் ஈரத் துடைப்பம் பயன்படுத்தி, சமைக்கும்போது வெளியேற்ற விசிறியை இயக்கவும்.';
  return null;
}

function answerAqi(text: string, language: Language): string | null {
  if (/aqi|pm2|forecast|data|accur|live|தரவு|முன்னறிவி|காற்றுத் தர|डेटा|पूर्वानुमान|एक्यूआई/.test(text))
    return language === 'en'
      ? 'This page uses Open-Meteo air-quality model estimates, not readings from a nearby regulatory monitor. The forecast is also modelled. The timestamp and source appear on the air-quality card.'
      : language === 'hi'
        ? 'यह पेज Open-Meteo के वायु गुणवत्ता मॉडल अनुमान दिखाता है, पास के सरकारी मॉनिटर की रीडिंग नहीं। पूर्वानुमान भी मॉडल आधारित है। समय और स्रोत वायु गुणवत्ता कार्ड पर हैं।'
        : 'இந்தப் பக்கம் அருகிலுள்ள கண்காணிப்பு நிலைய அளவீடுகளை அல்ல; Open-Meteo காற்றுத் தர மாதிரி மதிப்பீடுகளைப் பயன்படுத்துகிறது. முன்னறிவிப்பும் மாதிரி அடிப்படையிலானது. நேரமும் மூலமும் அட்டையில் காட்டப்படும்.';
  return null;
}

function answerCommute(text: string, language: Language): string | null {
  if (/commute|travel|traffic|bike|walk|bus|transit|பயண|பேருந்து|போக்குவர|यात्रा|बस|ट्रैफिक/.test(text))
    return language === 'en'
      ? 'When practical, combine trips or choose public transport. If walking or cycling, choose a quieter route away from busy roads; reduce strenuous outdoor activity when pollution is high.'
      : language === 'hi'
        ? 'संभव हो तो यात्राएँ जोड़ें या सार्वजनिक परिवहन चुनें। पैदल या साइकिल से जाते समय व्यस्त सड़कों से दूर शांत रास्ता चुनें; प्रदूषण अधिक हो तो कठिन बाहरी गतिविधि कम करें।'
        : 'சாத்தியமானால் பயணங்களை ஒன்றிணைக்கவும் அல்லது பொதுப் போக்குவரத்தைத் தேர்வுசெய்யவும். நடக்கும்போது அல்லது சைக்கிளில் செல்லும்போது பரபரப்பான சாலைகளைத் தவிர்க்கவும்; மாசு அதிகமாக இருந்தால் கடினமான வெளிப்புறச் செயல்பாட்டைக் குறைக்கவும்.';
  return null;
}

/** Lazy-loaded, language-aware chat with an offline local knowledge base. */
export default function ChatPanel({ language }: { language: Language }): JSX.Element {
  const copy = COPY[language];
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState<string>(copy.chatIntro);
  const [busy, setBusy] = useState(false);
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    setReply(copy.chatIntro);
  }, [copy.chatIntro]);
  async function send(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const question = message.trim();
    if (!question) return;
    setBusy(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question, language }),
        signal: AbortSignal.timeout(CHAT_REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error('The chat service is unavailable.');
      const result = (await response.json()) as { reply?: unknown };
      setReply(
        typeof result.reply === 'string' && result.reply.trim()
          ? result.reply.trim()
          : localAnswer(question, language)
      );
    } catch {
      setReply(localAnswer(question, language));
    } finally {
      setMessage('');
      setBusy(false);
    }
  }
  return (
    <aside className={`chat${minimized ? ' chat-minimized' : ''}`} aria-label={copy.chatLabel}>
      <header className="chat-header">
        <h2>{copy.chatLabel}</h2>
        <button
          className="chat-toggle"
          type="button"
          aria-controls="chat-content"
          aria-expanded={!minimized}
          onClick={() => setMinimized(current => !current)}
        >
          {minimized ? copy.expandChat : copy.minimizeChat}
        </button>
      </header>
      <div id="chat-content" hidden={minimized}>
        <div aria-live="polite" className="chat-message">
          {busy ? copy.thinking : reply}
        </div>
        <form onSubmit={send}>
          <label className="visually-hidden" htmlFor="chat-message">
            {copy.chatPlaceholder}
          </label>
          <input
            id="chat-message"
            value={message}
            maxLength={500}
            onChange={event => setMessage(event.target.value)}
            placeholder={copy.chatPlaceholder}
          />
          <button type="submit" disabled={busy}>
            {busy ? copy.sending : copy.send}
          </button>
        </form>
      </div>
    </aside>
  );
}
