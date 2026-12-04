import { WordItem, LanguageMode } from '../types';
import { optimizeImageForOcr } from './imageOptimizer';

/** 한 번에 분석할 수 있는 최대 사진 수 (사진 1장 = AI 호출 1회) */
export const MAX_IMAGES_PER_BATCH = 5;

const JA_REGEX = /[぀-ヿ㐀-䶿一-鿿]/;

export const normalizeWordText = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

/** 파일 목록에서 이미지 파일만 골라냅니다. */
export function pickImageFiles(list: FileList | File[] | null | undefined): File[] {
  if (!list) return [];
  return Array.from(list).filter((f) => f && f.type.startsWith('image/'));
}

/** 붙여넣기(Ctrl+V) 이벤트에서 이미지 파일을 꺼냅니다. */
export function getImagesFromPasteEvent(e: ClipboardEvent): File[] {
  const items = e.clipboardData?.items;
  if (!items) return [];
  const files: File[] = [];
  for (const item of Array.from(items)) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) files.push(f);
    }
  }
  return files;
}

/**
 * "붙여넣기" 버튼용: 클립보드의 이미지를 직접 읽습니다.
 * 브라우저가 지원하지 않거나 권한이 없으면 오류를 던집니다.
 */
export async function readImagesFromClipboard(): Promise<File[]> {
  const clip: any = (navigator as any).clipboard;
  if (!clip || typeof clip.read !== 'function') {
    throw new Error('이 브라우저에서는 버튼으로 붙여넣기를 지원하지 않습니다. 키보드로 Ctrl+V(Mac은 ⌘+V)를 눌러 주세요.');
  }
  let items: any[];
  try {
    items = await clip.read();
  } catch {
    throw new Error('클립보드를 읽을 수 없습니다. 권한을 허용하거나 Ctrl+V(Mac은 ⌘+V)로 붙여넣어 주세요.');
  }
  const files: File[] = [];
  for (const item of items) {
    const type = (item.types as string[]).find((t) => t.startsWith('image/'));
    if (type) {
      const blob: Blob = await item.getType(type);
      files.push(new File([blob], `clipboard-${Date.now()}.${type.split('/')[1] || 'png'}`, { type }));
    }
  }
  if (files.length === 0) {
    throw new Error('클립보드에 이미지가 없습니다. 이미지를 복사한 뒤 다시 시도해 주세요.');
  }
  return files;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('이미지 데이터를 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

/** 사진 1장을 서버로 보내 단어 목록을 받습니다. */
export async function analyzeImage(dataUrl: string, languageMode: LanguageMode): Promise<WordItem[]> {
  const { compressedBase64, mimeType } = await optimizeImageForOcr(dataUrl, 1200);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 100000);

  let data: any;
  let ok = false;
  try {
    const res = await fetch('/api/analyze-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ imageBase64: compressedBase64, mimeType: mimeType || 'image/jpeg', languageMode }),
    });
    ok = res.ok;
    data = await res.json().catch(() => ({}));
  } catch (err: any) {
    if (err?.name === 'AbortError') throw new Error('스캔 시간이 초과되었습니다.');
    throw new Error('네트워크 연결이 불안정하거나 서버 응답이 없습니다.');
  } finally {
    clearTimeout(timeoutId);
  }

  const noWordsMsg = languageMode === 'ja' ? '발견된 일본어 단어가 없습니다.' : '발견된 영어 단어가 없습니다.';
  if (!ok || !data?.success) throw new Error(data?.error || noWordsMsg);

  const raw: any[] = Array.isArray(data.words) ? data.words : [];
  const words: WordItem[] = [];
  raw.forEach((w, index) => {
    if (!w || !w.english) return;
    let english = String(w.english).trim().replace(/^[\d]+[\.\)\-\s]+/, '').trim();
    if (languageMode === 'en') english = english.replace(/\s*\([가-힣\s]+\)/g, '').trim();
    if (!english) return;
    if (languageMode === 'ja' ? !JA_REGEX.test(english) : !/[a-zA-Z]/.test(english)) return;
    words.push({
      id: `gemini-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${index}`,
      english,
      korean: w.korean ? String(w.korean).trim() : '뜻',
      pos: w.pos || '명사',
      phonetic: w.phonetic || '',
      exampleEn: w.exampleEn || '',
      exampleKo: w.exampleKo || '',
      selected: true,
      status: 'unlearned',
    });
  });
  if (words.length === 0) throw new Error(noWordsMsg);
  return words;
}

export interface BatchResult {
  /** 기존 단어와 사진끼리의 중복을 뺀 새 단어 */
  newWords: WordItem[];
  /** 중복이라 제외된 단어 수 */
  duplicateCount: number;
  /** 분석에 성공한 사진 수 */
  successCount: number;
  /** 실패한 사진: 몇 번째 사진인지와 이유 */
  failures: { index: number; message: string }[];
  /** 장수 제한 때문에 건너뛴 사진 수 */
  skippedCount: number;
  /** 첫 번째 사진 (미리보기용) */
  firstPreview: string | null;
}

/** 여러 장의 사진을 차례로 분석해 단어를 합칩니다. */
export async function analyzeImageFiles(
  files: File[],
  languageMode: LanguageMode,
  existingWords: WordItem[],
  onProgress?: (current: number, total: number, preview: string) => void
): Promise<BatchResult> {
  const targets = files.slice(0, MAX_IMAGES_PER_BATCH);
  const seen = new Set(existingWords.map((w) => normalizeWordText(w.english)));
  const result: BatchResult = {
    newWords: [],
    duplicateCount: 0,
    successCount: 0,
    failures: [],
    skippedCount: Math.max(0, files.length - targets.length),
    firstPreview: null,
  };

  for (let i = 0; i < targets.length; i++) {
    try {
      const dataUrl = await fileToDataUrl(targets[i]);
      if (i === 0) result.firstPreview = dataUrl;
      onProgress?.(i + 1, targets.length, dataUrl);
      const words = await analyzeImage(dataUrl, languageMode);
      result.successCount++;
      for (const w of words) {
        const key = normalizeWordText(w.english);
        if (!key || seen.has(key)) {
          result.duplicateCount++;
          continue;
        }
        seen.add(key);
        result.newWords.push(w);
      }
    } catch (err: any) {
      result.failures.push({ index: i + 1, message: err?.message || '분석 실패' });
      // 하루 사용 한도에 걸리면 나머지 사진도 실패하므로 바로 멈춥니다.
      if (/소진|1인당/.test(err?.message || '')) break;
    }
  }
  return result;
}

/** 결과를 사용자에게 보여 줄 한 줄 요약 */
export function describeBatch(r: BatchResult, total: number): string {
  const parts: string[] = [];
  if (total > 1) parts.push(`사진 ${Math.min(total, MAX_IMAGES_PER_BATCH)}장 중 ${r.successCount}장 분석 완료`);
  parts.push(`새 단어 ${r.newWords.length}개 추가`);
  if (r.duplicateCount > 0) parts.push(`중복 ${r.duplicateCount}개 제외`);
  if (r.failures.length > 0) parts.push(`실패: ${r.failures.map((f) => `${f.index}번째(${f.message})`).join(', ')}`);
  if (r.skippedCount > 0) parts.push(`한 번에 ${MAX_IMAGES_PER_BATCH}장까지만 분석되어 ${r.skippedCount}장은 제외`);
  return parts.join(' · ');
}
