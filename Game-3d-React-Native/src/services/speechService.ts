import * as Speech from 'expo-speech';
import { getLanguageOption } from '../config/i18n';

export function speakVictoryCheer(muted: boolean, langCode = 'en'): void {
  if (muted) return;
  try {
    const lang = getLanguageOption(langCode);
    Speech.stop();
    Speech.speak(lang.victoryQuote, {
      language: lang.speechLang,
      pitch: 1.28,
      rate: 0.96,
    });
  } catch {
    // Ignore on unsupported runtimes
  }
}
