import { WordItem, LanguageMode, SavedDeck } from '../types';

const STORAGE_KEY = 'vocacard_saved_decks';

export function getSavedDecks(): SavedDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch (err) {
    console.error('Failed to parse saved decks:', err);
  }
  return [];
}

export function saveDeck(params: {
  id?: string;
  title: string;
  description?: string;
  languageMode: LanguageMode;
  words: WordItem[];
  imageSrc?: string | null;
}): SavedDeck {
  const currentDecks = getSavedDecks();
  const now = Date.now();

  if (params.id) {
    const existingIndex = currentDecks.findIndex((d) => d.id === params.id);
    if (existingIndex !== -1) {
      const updatedDeck: SavedDeck = {
        ...currentDecks[existingIndex],
        title: params.title.trim() || currentDecks[existingIndex].title,
        description: params.description ?? currentDecks[existingIndex].description,
        languageMode: params.languageMode,
        updatedAt: now,
        words: params.words,
        imageSrc: params.imageSrc ?? currentDecks[existingIndex].imageSrc,
      };
      currentDecks[existingIndex] = updatedDeck;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentDecks));
      return updatedDeck;
    }
  }

  const newDeck: SavedDeck = {
    id: `deck-${now}-${Math.random().toString(36).substring(2, 7)}`,
    title: params.title.trim() || `단어장 ${new Date(now).toLocaleDateString()}`,
    description: params.description || '',
    languageMode: params.languageMode,
    createdAt: now,
    updatedAt: now,
    words: params.words,
    imageSrc: params.imageSrc || null,
  };

  const newDecks = [newDeck, ...currentDecks];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(newDecks));
  return newDeck;
}

export function deleteDeck(id: string): SavedDeck[] {
  const currentDecks = getSavedDecks();
  const filtered = currentDecks.filter((d) => d.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return filtered;
}

export function updateDeckTitle(id: string, newTitle: string): SavedDeck[] {
  const currentDecks = getSavedDecks();
  const updated = currentDecks.map((d) =>
    d.id === id ? { ...d, title: newTitle.trim() || d.title, updatedAt: Date.now() } : d
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export function normalizeWord(str: string): string {
  return str.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function mergeWordsWithDeduplication(
  existingWords: WordItem[],
  newWords: WordItem[]
): { merged: WordItem[]; addedCount: number; duplicateCount: number } {
  const existingSet = new Set(existingWords.map((w) => normalizeWord(w.english)));
  const uniqueToAdd: WordItem[] = [];
  let duplicateCount = 0;

  for (const item of newWords) {
    const norm = normalizeWord(item.english);
    if (!norm) continue;

    if (existingSet.has(norm)) {
      duplicateCount++;
    } else {
      existingSet.add(norm);
      uniqueToAdd.push({
        ...item,
        id: `word-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      });
    }
  }

  return {
    merged: [...existingWords, ...uniqueToAdd],
    addedCount: uniqueToAdd.length,
    duplicateCount,
  };
}

export function exportDeckToJson(deck: {
  title: string;
  languageMode: LanguageMode;
  words: WordItem[];
  description?: string;
}) {
  const exportData = {
    app: 'VocaCard AI',
    version: '1.0',
    title: deck.title,
    languageMode: deck.languageMode,
    description: deck.description || '',
    exportedAt: new Date().toISOString(),
    wordCount: deck.words.length,
    words: deck.words.map((w) => ({
      english: w.english,
      korean: w.korean,
      pos: w.pos || '',
      phonetic: w.phonetic || '',
      exampleEn: w.exampleEn || '',
      exampleKo: w.exampleKo || '',
    })),
  };

  const jsonStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = deck.title.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'vocacard';
  link.href = url;
  link.download = `${safeTitle}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportDeckToCsv(deck: { title: string; words: WordItem[] }) {
  const headers = ['단어(Word)', '뜻(Meaning)', '품사(POS)', '발음(Phonetic)', '예문(Example)', '예문해석(Example Meaning)'];
  const rows = deck.words.map((w) => [
    `"${(w.english || '').replace(/"/g, '""')}"`,
    `"${(w.korean || '').replace(/"/g, '""')}"`,
    `"${(w.pos || '').replace(/"/g, '""')}"`,
    `"${(w.phonetic || '').replace(/"/g, '""')}"`,
    `"${(w.exampleEn || '').replace(/"/g, '""')}"`,
    `"${(w.exampleKo || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = deck.title.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'vocacard';
  link.href = url;
  link.download = `${safeTitle}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function parseDeckFromFile(
  file: File
): Promise<{ title: string; languageMode: LanguageMode; words: WordItem[]; description?: string }> {
  const content = await file.text();

  // Try JSON first
  if (file.name.endsWith('.json') || content.trim().startsWith('{') || content.trim().startsWith('[')) {
    try {
      const data = JSON.parse(content);
      const rawWords = Array.isArray(data) ? data : data.words || [];
      const title = data.title || file.name.replace(/\.[^/.]+$/, '');
      const languageMode: LanguageMode = data.languageMode === 'ja' ? 'ja' : 'en';

      const words: WordItem[] = rawWords.map((item: any, idx: number) => ({
        id: `import-${Date.now()}-${idx}`,
        english: String(item.english || item.word || item.front || '').trim(),
        korean: String(item.korean || item.meaning || item.back || '').trim(),
        pos: item.pos || '',
        phonetic: item.phonetic || '',
        exampleEn: item.exampleEn || item.example || '',
        exampleKo: item.exampleKo || item.exampleTranslation || '',
        selected: true,
        status: 'unlearned',
      })).filter((w: WordItem) => w.english.length > 0);

      return {
        title,
        languageMode,
        words,
        description: data.description || '',
      };
    } catch (e) {
      console.warn('JSON parse failed, attempting CSV parse:', e);
    }
  }

  // Fallback to CSV / TSV / Line by line
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const words: WordItem[] = [];
  const title = file.name.replace(/\.[^/.]+$/, '');

  let detectedJa = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip potential header
    if (i === 0 && (line.includes('Word') || line.includes('단어') || line.includes('front'))) {
      continue;
    }

    let cols: string[] = [];
    if (line.includes('\t')) {
      cols = line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
    } else if (line.includes(',')) {
      // Basic comma split
      cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    } else if (line.includes(':')) {
      cols = line.split(':').map((c) => c.trim());
    } else if (line.includes('-')) {
      cols = line.split('-').map((c) => c.trim());
    }

    if (cols.length >= 2) {
      const front = cols[0];
      const back = cols[1];
      if (/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(front)) {
        detectedJa = true;
      }
      words.push({
        id: `import-${Date.now()}-${i}`,
        english: front,
        korean: back,
        pos: cols[2] || '',
        phonetic: cols[3] || '',
        exampleEn: cols[4] || '',
        exampleKo: cols[5] || '',
        selected: true,
        status: 'unlearned',
      });
    }
  }

  return {
    title,
    languageMode: detectedJa ? 'ja' : 'en',
    words,
  };
}
