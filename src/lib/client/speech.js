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

/**
 * Pronounces a Russian phrase using the server eSpeak NG TTS endpoint,
 * falling back to the browser's Web Speech API if unavailable.
 */
export function speakRussian(text) {
  if (typeof window === "undefined") return;
  const cleanText = String(text || "")
    .replace(/\u0301/g, "")
    .trim();
  if (!cleanText) return;

  if (activeTtsAudio) {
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
    const playResult = audio.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch(fallback);
    }
  } catch {
    activeTtsAudio = audio;
    fallback();
  }
}
