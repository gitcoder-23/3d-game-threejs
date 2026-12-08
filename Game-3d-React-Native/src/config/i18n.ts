export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  speechLang: string;
  victoryQuote: string;
}

export const WORLD_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸', speechLang: 'en-US', victoryQuote: 'Nice! You are wonderful!' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', speechLang: 'hi-IN', victoryQuote: 'बहुत बढ़िया! आप कमाल हैं!' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳', speechLang: 'bn-IN', victoryQuote: 'দারুণ! আপনি অসাধারণ!' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', speechLang: 'es-ES', victoryQuote: '¡Genial! ¡Eres maravilloso!' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', speechLang: 'fr-FR', victoryQuote: 'Super ! Tu es merveilleux !' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', speechLang: 'de-DE', victoryQuote: 'Super! Du bist wunderbar!' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇧🇷', speechLang: 'pt-BR', victoryQuote: 'Incrível! Você é maravilhoso!' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', speechLang: 'ru-RU', victoryQuote: 'Отлично! Ты великолепен!' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', speechLang: 'ja-JP', victoryQuote: '素晴らしい！あなたは最高です！' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', speechLang: 'ko-KR', victoryQuote: '멋져요! 당신은 최고예요!' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳', speechLang: 'zh-CN', victoryQuote: '太棒了！你真了不起！' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇦🇪', speechLang: 'ar-SA', victoryQuote: 'رائع! أنت مذهل!' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', speechLang: 'it-IT', victoryQuote: 'Fantastico! Sei meraviglioso!' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', speechLang: 'tr-TR', victoryQuote: 'Harika! Muhteşemsin!' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', speechLang: 'id-ID', victoryQuote: 'Bagus! Kamu luar biasa!' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳', speechLang: 'vi-VN', victoryQuote: 'Tuyệt vời! Bạn thật xuất sắc!' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', flag: '🇹🇭', speechLang: 'th-TH', victoryQuote: 'ยอดเยี่ยม! คุณเก่งมาก!' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱', speechLang: 'nl-NL', victoryQuote: 'Geweldig! Je bent fantastisch!' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', flag: '🇵🇱', speechLang: 'pl-PL', victoryQuote: 'Świetnie! Jesteś wspaniały!' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', speechLang: 'sv-SE', victoryQuote: 'Toppen! Du är fantastisk!' },
];

export interface UITranslations {
  difficulty: string;
  steering: string;
  livery: string;
  weaponShop: string;
  stageSelect: string;
  startStage: string;
  settings: string;
  languageTitle: string;
  developerInfo: string;
}

const TRANSLATIONS: Record<string, UITranslations> = {
  en: {
    difficulty: 'DIFFICULTY',
    steering: 'STEERING CONTROL',
    livery: 'SELECT LIVERY',
    weaponShop: 'WEAPON SHOP & ARMORY',
    stageSelect: 'STAGE SELECT (EVEN = DRACULA BOSS)',
    startStage: 'START STAGE',
    settings: 'SETTINGS',
    languageTitle: 'WORLD LANGUAGES',
    developerInfo: 'DEVELOPER INFO',
  },
  hi: {
    difficulty: 'कठिनाई स्तर',
    steering: 'स्टीयरिंग नियंत्रण',
    livery: 'कार का रंग चुनें',
    weaponShop: 'हथियार दुकान (बॉस लेवल)',
    stageSelect: 'स्टेज चुनें (सम = ड्रैकुला बॉस)',
    startStage: 'स्टेज शुरू करें',
    settings: 'सेटिंग्स',
    languageTitle: 'विश्व भाषाएँ',
    developerInfo: 'डेवलपर जानकारी',
  },
  es: {
    difficulty: 'DIFICULTAD',
    steering: 'CONTROL DE DIRECCIÓN',
    livery: 'SELECCIONAR COLOR',
    weaponShop: 'TIENDA DE ARMAS',
    stageSelect: 'SELECCIÓN DE ETAPA (PAR = JEFE)',
    startStage: 'INICIAR ETAPA',
    settings: 'AJUSTES',
    languageTitle: 'IDIOMAS DEL MUNDO',
    developerInfo: 'INFO DEL DESARROLLADOR',
  },
  fr: {
    difficulty: 'DIFFICULTÉ',
    steering: 'CONTRÔLE DE DIRECTION',
    livery: 'CHOISIR COULEUR',
    weaponShop: 'ARMURERIE & SHOP',
    stageSelect: 'CHOIX DU STAGE (PAIR = BOSS)',
    startStage: 'DÉMARRER STAGE',
    settings: 'PARAMÈTRES',
    languageTitle: 'LANGUES DU MONDE',
    developerInfo: 'INFO DÉVELOPPEUR',
  },
  de: {
    difficulty: 'SCHWIERIGKEIT',
    steering: 'LENKUNG',
    livery: 'LACKIERUNG WÄHLEN',
    weaponShop: 'WAFFENSHOP',
    stageSelect: 'STAGE WÄHLEN (GERADE = BOSS)',
    startStage: 'STAGE STARTEN',
    settings: 'EINSTELLUNGEN',
    languageTitle: 'WELTSPRACHEN',
    developerInfo: 'ENTWICKLER-INFO',
  },
  ja: {
    difficulty: '難易度',
    steering: 'ステアリング操作',
    livery: 'カラー選択',
    weaponShop: '武器ショップ',
    stageSelect: 'ステージ選択 (偶数 = ボス)',
    startStage: 'ステージ開始',
    settings: '設定',
    languageTitle: '世界の言語',
    developerInfo: '開発者情報',
  },
};

export function getTranslations(langCode: string): UITranslations {
  return TRANSLATIONS[langCode] ?? TRANSLATIONS.en;
}

export function getLanguageOption(langCode: string): LanguageOption {
  return WORLD_LANGUAGES.find((l) => l.code === langCode) ?? WORLD_LANGUAGES[0];
}
