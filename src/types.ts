export type LanguageMode = 'en' | 'ja';

export interface WordItem {
  id: string;
  english: string; // Used for the target word (English or Japanese)
  korean: string;
  pos?: string; // Part of speech (명사, 동사, 형용사 등)
  phonetic?: string;
  exampleEn?: string; // Target language example sentence
  exampleKo?: string;
  selected: boolean;
  status?: 'unlearned' | 'easy' | 'hard';
}

export interface PresetSample {
  id: string;
  title: string;
  description: string;
  badge?: string;
  imageUrl?: string;
  languageMode?: LanguageMode;
  words: Omit<WordItem, 'id' | 'selected' | 'status'>[];
}

export type ViewStep = 'upload' | 'review' | 'flashcards' | 'summary';

export interface SavedDeck {
  id: string;
  title: string;
  description?: string;
  languageMode: LanguageMode;
  createdAt: number;
  updatedAt: number;
  words: WordItem[];
  imageSrc?: string | null;
}
