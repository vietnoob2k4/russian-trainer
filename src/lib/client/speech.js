let activeTtsAudio = null;

function speakWithBrowserSynthesis(cleanText) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "ru-RU";
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const ruVoice = voices.find((v) =>
      String(v.lang || "")
        .toLowerCase()
        .startsWith("ru"),
    );
    if (ruVoice) utterance.voice = ruVoice;
    window.speechSynthesis.speak(utterance);
  } catch {
    /* Speech synthesis is an optional progressive enhancement. */
  }
}

function cleanSpeechText(text) {
  let clean = String(text || "")
    .replace(/\u0301/g, "")
    .trim();
  if (!clean) return "";
  // Strip Vietnamese parenthetical glosses (e.g. "(vô sinh)") and trailing
  // non-Cyrillic explanations after " — " so Russian TTS doesn't read them.
  const viPattern =
    /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  clean = clean.replace(/\([^)]*\)/g, (m) => (viPattern.test(m) ? "" : m));
  const dashIdx = clean.indexOf(" — ");
  if (dashIdx !== -1) {
    const tail = clean.slice(dashIdx + 3);
    if (!/[а-яё]/i.test(tail) || viPattern.test(tail)) {
      clean = clean.slice(0, dashIdx);
    }
  }
  clean = clean
    .replace(/\s+vs\s+/gi, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return clean;
}

/**
 * Pronounces a Russian phrase using the server TTS endpoint,
 * falling back to the browser's Web Speech API if unavailable.
 */
export function speakRussian(text) {
  if (typeof window === "undefined") return;
  const cleanText = cleanSpeechText(text);
  if (!cleanText) return;

  if (activeTtsAudio) {
    activeTtsAudio.onerror = null;
    activeTtsAudio.onended = null;
    try {
      activeTtsAudio.pause();
      activeTtsAudio.currentTime = 0;
    } catch {
      /* Ignore cleanup error on previous audio element. */
    }
    activeTtsAudio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();

  let audio = null;
  // Interrupting a clip rejects its play() promise; only the clip that is
  // still current may fall back, and only once, or the phrase a newer request
  // replaced would be read out over it.
  const fallback = () => {
    if (activeTtsAudio !== audio) return;
    activeTtsAudio = null;
    speakWithBrowserSynthesis(cleanText);
  };
  try {
    audio = new Audio(
      `/api/speech/tts?text=${encodeURIComponent(cleanText.slice(0, 300))}`,
    );
    activeTtsAudio = audio;
    audio.onerror = fallback;
    audio.onended = () => {
      if (activeTtsAudio === audio) activeTtsAudio = null;
    };
    const playResult = audio.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch(fallback);
    }
  } catch {
    activeTtsAudio = audio;
    fallback();
  }
}
