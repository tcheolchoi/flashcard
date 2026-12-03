// Helper functions for TTS and language phonetic formatting

export function getCleanTTSText(text: string, isJapanese: boolean): string {
  if (!text) return '';
  if (!isJapanese) return text;

  // Strip parentheses and their contents (both half-width () and full-width （）)
  const cleaned = text.replace(/[\(（].*?[\)）]/g, '').trim();

  if (cleaned.length > 0) {
    return cleaned;
  }
  return text.replace(/[\(（\)）]/g, '').trim();
}

const COMPOUND_KANA: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  キャ: 'kya', キュ: 'kyu', キョ: 'kyo',
  シャ: 'sha', シュ: 'shu', ショ: 'sho',
  チャ: 'cha', チュ: 'chu', チョ: 'cho',
  ニャ: 'nya', ニュ: 'nyu', ニョ: 'nyo',
  ヒャ: 'hya', ヒュ: 'hyu', ヒョ: 'hyo',
  ミャ: 'mya', ミュ: 'myu', ミョ: 'myo',
  リャ: 'rya', リュ: 'ryu', リョ: 'ryo',
  ギャ: 'gya', ギュ: 'gyu', ギョ: 'gyo',
  ジャ: 'ja', ジュ: 'ju', ジョ: 'jo',
  ビャ: 'bya', ビュ: 'byu', ビョ: 'byo',
  ピャ: 'pya', ピュ: 'pyu', ピョ: 'pyo',
};

const SINGLE_KANA: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ヲ: 'o', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ア: 'a', イ: 'i', ウ: 'u', エ: 'e', オ: 'o',
  カ: 'ka', キ: 'ki', ク: 'ku', 케: 'ke', ケ: 'ke', コ: 'ko',
  サ: 'sa', シ: 'shi', ス: 'su', セ: 'se', ソ: 'so',
  タ: 'ta', チ: 'chi', ツ: 'tsu', テ: 'te', ト: 'to',
  ナ: 'na', ニ: 'ni', ヌ: 'nu', ネ: 'ne', ノ: 'no',
  ハ: 'ha', ヒ: 'hi', フ: 'fu', ヘ: 'he', ホ: 'ho',
  マ: 'ma', ミ: 'mi', ム: 'mu', メ: 'me', モ: 'mo',
  ヤ: 'ya', ユ: 'yu', ヨ: 'yo',
  ラ: 'ra', リ: 'ri', ル: 'ru', レ: 're', ロ: 'ro',
  ワ: 'wa', ン: 'n',
  ガ: 'ga', ギ: 'gi', グ: 'gu', ゲ: 'ge', ゴ: 'go',
  ザ: 'za', ジ: 'ji', ズ: 'zu', ゼ: 'ze', ゾ: 'zo',
  ダ: 'da', ヂ: 'ji', ヅ: 'zu', デ: 'de', ド: 'do',
  バ: 'ba', ビ: 'bi', ブ: 'bu', ベ: 'be', ボ: 'bo',
  パ: 'pa', ピ: 'pi', プ: 'pu', ペ: 'pe', ポ: 'po',
};

export function kanaToRomaji(str: string): string {
  if (!str) return '';
  // Strip brackets / parens
  let text = str.replace(/[\[\]/()（）]/g, '').trim();
  if (text.includes('(') || text.includes('（')) {
    text = text.replace(/[\(（].*?[\)）]/g, '').trim();
  }

  let result = '';
  let i = 0;
  let doubleConsonant = false;

  while (i < text.length) {
    const char = text[i];

    if (char === 'っ' || char === 'ッ') {
      doubleConsonant = true;
      i++;
      continue;
    }

    const twoChar = text.substring(i, i + 2);
    if (COMPOUND_KANA[twoChar]) {
      let rom = COMPOUND_KANA[twoChar];
      if (doubleConsonant) {
        rom = rom[0] + rom;
        doubleConsonant = false;
      }
      result += rom;
      i += 2;
      continue;
    }

    if (SINGLE_KANA[char]) {
      let rom = SINGLE_KANA[char];
      if (doubleConsonant) {
        rom = rom[0] + rom;
        doubleConsonant = false;
      }
      result += rom;
      i++;
      continue;
    }

    // Keep ASCII letters, digits, spaces, hyphens
    if (/[a-zA-Z0-9\s-]/.test(char)) {
      if (doubleConsonant) {
        doubleConsonant = false;
      }
      result += char;
      i++;
      continue;
    }

    i++;
  }

  return result.trim();
}

export function formatJapanesePhonetic(phonetic?: string, englishWord?: string): string {
  const cleanPhonetic = phonetic ? phonetic.replace(/[\[\]]/g, '').trim() : '';

  // If already pure English/Romaji (e.g. ringo, yakusoku)
  if (cleanPhonetic && /^[a-zA-Z0-9\s\.\-/'ˈˌː]+$/.test(cleanPhonetic)) {
    return `[${cleanPhonetic}]`;
  }

  // Try converting cleanPhonetic from kana
  let converted = kanaToRomaji(cleanPhonetic);

  // If not converted, try converting englishWord (e.g. "りんご (林檎)")
  if (!converted && englishWord) {
    converted = kanaToRomaji(englishWord);
  }

  if (converted) {
    return `[${converted}]`;
  }

  return cleanPhonetic ? `[${cleanPhonetic}]` : '';
}
