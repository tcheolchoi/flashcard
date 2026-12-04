import React, { useState, useRef } from 'react';
import { WordItem, LanguageMode } from '../types';
import { getCleanTTSText, formatJapanesePhonetic } from '../utils/languageUtils';
import {
  Volume2,
  Plus,
  Trash2,
  Edit2,
  Check,
  ArrowRight,
  Table as TableIcon,
  Sparkles,
  AlertCircle,
  ImagePlus,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  Bookmark,
  Save,
  FolderOpen,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { optimizeImageForOcr } from '../utils/imageOptimizer';

interface WordReviewStepProps {
  languageMode?: LanguageMode;
  words: WordItem[];
  onUpdateWords: (updatedWords: WordItem[]) => void;
  onCreateCards: () => void;
  imageSrc: string | null;
  onBackToUpload: () => void;
  onOpenDeckModal?: (tab?: 'list' | 'save' | 'file') => void;
  activeDeckTitle?: string | null;
}

export const WordReviewStep: React.FC<WordReviewStepProps> = ({
  languageMode = 'en',
  words,
  onUpdateWords,
  onCreateCards,
  imageSrc,
  onBackToUpload,
  onOpenDeckModal,
  activeDeckTitle,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEn, setEditEn] = useState('');
  const [editKo, setEditKo] = useState('');
  const [editPos, setEditPos] = useState('');

  // Image addition modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isAnalyzingNewImage, setIsAnalyzingNewImage] = useState<boolean>(false);
  const [analysisStatus, setAnalysisStatus] = useState<string>('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: () => {},
  });

  const addImageInputRef = useRef<HTMLInputElement>(null);

  // Speech synthesis helper for pronunciation
  const [isEnriching, setIsEnriching] = useState<boolean>(false);

  const handleCreateCardsWithAI = async () => {
    const selectedWords = words.filter((w) => w.selected);
    if (selectedWords.length === 0) return;

    // Check if any word needs AI enrichment (missing pos, phonetic, or examples)
    const needsEnrichment = selectedWords.some(
      (w) => !w.pos || !w.phonetic || !w.exampleEn || !w.exampleKo
    );

    if (!needsEnrichment) {
      onCreateCards();
      return;
    }

    setIsEnriching(true);

    try {
      const res = await fetch('/api/enrich-words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words: selectedWords, languageMode }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.words)) {
          const enrichedMap = new Map<string, any>();
          data.words.forEach((ew: any) => {
            if (ew.id || ew.english) {
              const key = ew.id || ew.english;
              enrichedMap.set(key, ew);
            }
          });

          const updatedWords = words.map((w) => {
            if (!w.selected) return w;
            const ew = enrichedMap.get(w.id) || enrichedMap.get(w.english);
            if (ew) {
              return {
                ...w,
                english: ew.english || w.english,
                korean: w.korean || ew.korean || '',
                pos: ew.pos || w.pos || '명사',
                phonetic: ew.phonetic || w.phonetic || (languageMode === 'ja' ? formatJapanesePhonetic(w.phonetic, w.english) : `/${w.english.toLowerCase()}/`),
                exampleEn: ew.exampleEn || w.exampleEn || `Learning "${w.english}" is very useful.`,
                exampleKo: ew.exampleKo || w.exampleKo || `"${w.korean}"라는 단어는 유용합니다.`,
              };
            }
            return {
              ...w,
              pos: w.pos || '명사',
              phonetic: w.phonetic || (languageMode === 'ja' ? formatJapanesePhonetic(w.phonetic, w.english) : `/${w.english.toLowerCase()}/`),
              exampleEn: w.exampleEn || `Learning "${w.english}" is very useful.`,
              exampleKo: w.exampleKo || `"${w.korean}"라는 단어는 유용합니다.`,
            };
          });

          onUpdateWords(updatedWords);
        } else {
          fallbackEnrich();
        }
      } else {
        fallbackEnrich();
      }
    } catch (err) {
      console.error('Word enrichment error:', err);
      fallbackEnrich();
    } finally {
      setIsEnriching(false);
      onCreateCards();
    }
  };

  const fallbackEnrich = () => {
    const updatedWords = words.map((w) => {
      if (!w.selected) return w;
      return {
        ...w,
        pos: w.pos || '명사',
        phonetic: w.phonetic || (languageMode === 'ja' ? formatJapanesePhonetic(w.phonetic, w.english) : `/${w.english.toLowerCase()}/`),
        exampleEn:
          w.exampleEn || `Learning the word "${w.english}" is very useful in everyday conversation.`,
        exampleKo:
          w.exampleKo || `"${w.korean}"라는 단어를 배우는 것은 일상 대화에 매우 유용합니다.`,
      };
    });
    onUpdateWords(updatedWords);
  };

  const speakWord = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const isJa = languageMode === 'ja';
      const cleanText = getCleanTTSText(text, isJa);
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = isJa ? 'ja-JP' : 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleStartEdit = (word: WordItem) => {
    setEditingId(word.id);
    setEditEn(word.english);
    setEditKo(word.korean);
    setEditPos(word.pos || '명사');
  };

  const handleSaveEdit = (id: string) => {
    if (!editEn.trim() || !editKo.trim()) return;
    const updated = words.map((w) =>
      w.id === id
        ? {
            ...w,
            english: editEn.trim(),
            korean: editKo.trim(),
            pos: editPos.trim() || '명사',
          }
        : w
    );
    onUpdateWords(updated);
    setEditingId(null);
  };

  const handleToggleSelect = (id: string) => {
    const updated = words.map((w) => (w.id === id ? { ...w, selected: !w.selected } : w));
    onUpdateWords(updated);
  };

  const allSelected = words.length > 0 && words.every((w) => w.selected);

  const handleToggleAll = () => {
    const nextState = !allSelected;
    const updated = words.map((w) => ({ ...w, selected: nextState }));
    onUpdateWords(updated);
  };

  const handleDeleteWord = (id: string) => {
    const updated = words.filter((w) => w.id !== id);
    onUpdateWords(updated);
  };

  const handleDeleteSelectedWords = () => {
    const selectedCount = words.filter((w) => w.selected).length;
    if (selectedCount === 0) return;
    const isAll = selectedCount === words.length;
    setConfirmModalConfig({
      isOpen: true,
      title: isAll ? '전체 단어 삭제' : '선택 단어 삭제',
      message: `${isAll ? '모든 단어' : `선택한 ${selectedCount}개 단어`}를 목록에서 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`,
      action: () => {
        const updated = words.filter((w) => !w.selected);
        onUpdateWords(updated);
      },
    });
  };

  const handleDeleteAllWords = () => {
    if (words.length === 0) return;
    setConfirmModalConfig({
      isOpen: true,
      title: '전체 단어 삭제',
      message: `단어장에 있는 모든 단어(${words.length}개)를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`,
      action: () => {
        onUpdateWords([]);
      },
    });
  };

  const handleAddWord = () => {
    const isJa = languageMode === 'ja';
    const newWord: WordItem = {
      id: `custom-${Date.now()}`,
      english: isJa ? 'やくそく (約束)' : 'Innovation',
      korean: isJa ? '약속' : '혁신, 새로움',
      pos: '명사',
      phonetic: isJa ? '[yakusoku]' : '/ˌɪn.əˈveɪ.ʃən/',
      exampleEn: isJa ? '友達と時間を約束しました。' : 'Innovation drives modern technology forward.',
      exampleKo: isJa ? '친구와 시간을 약속했습니다.' : '혁신은 현대 기술을 앞으로 나아가게 합니다.',
      selected: true,
      status: 'unlearned',
    };
    onUpdateWords([...words, newWord]);
    handleStartEdit(newWord);
  };

  // Process image for adding words
  const processImageForAdd = async (file: File) => {
    setIsAnalyzingNewImage(true);
    setModalError(null);
    setAnalysisStatus('이미지 압축 및 OCR 영역 감지 중...');

    const reader = new FileReader();
    reader.onload = async (event) => {
      const rawBase64 = event.target?.result as string;
      if (!rawBase64) {
        setModalError('이미지 데이터를 읽을 수 없습니다.');
        setIsAnalyzingNewImage(false);
        return;
      }

      try {
        // Compress large camera photos to avoid timeouts and payload limits
        const { compressedBase64, mimeType: optMime } = await optimizeImageForOcr(rawBase64, 1200);

        setAnalysisStatus(
          languageMode === 'ja'
            ? 'Gemini AI로 일본어 단어 추가 추출 중...'
            : 'Gemini AI로 영단어 추가 추출 중...'
        );

        const res = await fetch('/api/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: compressedBase64,
            mimeType: optMime || file.type || 'image/jpeg',
            languageMode,
          }),
        });

        const data = await res.json();

        if (data.success && Array.isArray(data.words) && data.words.length > 0) {
          // Sanitize words
          const rawWords = data.words.filter((w: any) => w && w.english);
          const sanitizedWords = rawWords.map((w: any) => {
            let cleanEnglish = String(w.english).trim();
            // Remove leading numbering like "1. ", "2) ", etc.
            cleanEnglish = cleanEnglish.replace(/^[\d]+[\.\)\-\s]+/, '').trim();
            return {
              ...w,
              english: cleanEnglish,
            };
          }).filter((w: any) => {
            if (!w.english) return false;
            if (languageMode === 'ja') {
              return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(w.english);
            } else {
              return /[a-zA-Z]/.test(w.english);
            }
          });

          if (sanitizedWords.length === 0) {
            setModalError(
              languageMode === 'ja'
                ? '이미지에서 추가할 일본어 단어를 찾을 수 없습니다.'
                : '이미지에서 추가할 영단어를 찾을 수 없습니다.'
            );
            setIsAnalyzingNewImage(false);
            return;
          }

          const newWords: WordItem[] = sanitizedWords.map((w: any, index: number) => ({
            id: `gemini-add-${Date.now()}-${index}`,
            english: (w.english || 'Vocabulary').trim(),
            korean: (w.korean || '뜻').trim(),
            pos: w.pos || '명사',
            phonetic: w.phonetic || '',
            exampleEn: w.exampleEn || '',
            exampleKo: w.exampleKo || '',
            selected: true,
            status: 'unlearned',
          }));

          const normalizeWordText = (str: string) => str.trim().toLowerCase().replace(/\s+/g, ' ');
          const existingWordSet = new Set(words.map((w) => normalizeWordText(w.english)));

          const uniqueNewWords: WordItem[] = [];
          for (const w of newWords) {
            const norm = normalizeWordText(w.english);
            if (norm && !existingWordSet.has(norm)) {
              existingWordSet.add(norm);
              uniqueNewWords.push(w);
            }
          }

          if (uniqueNewWords.length === 0) {
            setModalError('스캔된 모든 단어가 이미 목록에 존재하는 단어입니다.');
            setIsAnalyzingNewImage(false);
            return;
          }

          onUpdateWords([...words, ...uniqueNewWords]);
          setIsAnalyzingNewImage(false);
          setIsModalOpen(false);

          const skippedCount = newWords.length - uniqueNewWords.length;
          setAddedNotice(
            skippedCount > 0
              ? `새 이미지에서 ${uniqueNewWords.length}개의 단어가 추가되었습니다. (${skippedCount}개 중복 단어 제외)`
              : `새 이미지에서 ${uniqueNewWords.length}개의 단어가 추가되었습니다!`
          );

          setTimeout(() => {
            setAddedNotice(null);
          }, 4000);
        } else {
          throw new Error(data.error || '단어를 추출할 수 없습니다.');
        }
      } catch (err: any) {
        console.error('OCR error:', err);
        setModalError(err?.message || '단어 추출 실패. 다시 시도해 주세요.');
        setIsAnalyzingNewImage(false);
      }
    };

    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageForAdd(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageForAdd(e.dataTransfer.files[0]);
    }
  };

  const selectedCount = words.filter((w) => w.selected).length;

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt="Source"
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              OCR
            </div>
          )}
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <TableIcon className="w-4 h-4 text-indigo-500" />
              추출된 단어 목록 검토
            </h3>
            <p className="text-xs text-slate-500">
              OCR 및 AI 분석으로 추출된 총 <span className="font-bold text-indigo-600">{words.length}개</span>의 단어입니다.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          {onOpenDeckModal && (
            <>
              <button
                onClick={() => onOpenDeckModal('list')}
                className="text-xs font-bold text-slate-700 hover:text-indigo-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                title="저장된 단어장 불러오기"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>불러오기</span>
              </button>
              <button
                onClick={() => onOpenDeckModal('save')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                title="현재 단어장 보관함에 저장하기"
              >
                <Save className="w-3.5 h-3.5 text-emerald-600" />
                <span>단어장 저장</span>
              </button>
            </>
          )}
          <button
            onClick={onBackToUpload}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg transition-colors"
          >
            이미지 교체
          </button>
        </div>
      </div>

      {/* Toast Notice */}
      {addedNotice && (
        <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-fadeIn shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{addedNotice}</span>
        </div>
      )}

      {/* Word Table Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            단어 및 뜻 확인 ({selectedCount}/{words.length}개 선택)
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 bg-white hover:bg-indigo-50 border border-slate-200 px-2 py-1 rounded-lg transition-colors shadow-2xs"
            >
              {allSelected ? '전체 해제' : '전체 선택'}
            </button>

            {words.length > 0 && (
              <button
                onClick={handleDeleteAllWords}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 px-2 py-1 rounded-lg transition-colors shadow-2xs"
                title="단어장의 모든 단어 삭제"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>전체 단어 삭제</span>
              </button>
            )}

            {/* 이미지로 단어 추가 버튼 */}
            <button
              onClick={() => {
                setModalError(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 px-2.5 py-1 rounded-lg transition-colors shadow-2xs active:scale-95"
            >
              <ImagePlus className="w-3.5 h-3.5 text-purple-600" />
              <span>이미지로 단어 추가</span>
            </button>

            {/* 수동 단어 추가 버튼 */}
            <button
              onClick={handleAddWord}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>직접 추가</span>
            </button>
          </div>
        </div>

        {words.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">단어가 없습니다. [이미지로 단어 추가] 버튼을 눌러보세요.</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/90 sticky top-0 backdrop-blur-xs text-slate-500 font-semibold border-b border-slate-200/60 z-10">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={handleToggleAll}
                      className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                      title={allSelected ? '전체 해제' : '전체 선택'}
                    />
                  </th>
                  <th className="py-2.5 px-3 font-bold text-slate-700">
                    {languageMode === 'ja' ? '일본어 단어' : '영어 단어 (Front)'}
                  </th>
                  <th className="py-2.5 px-3 font-bold text-slate-700">한국어 뜻 (Back)</th>
                  <th className="py-2.5 px-3 w-16 text-center">발음</th>
                  <th className="py-2.5 px-3 w-16 text-center">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {words.map((word) => {
                  const isEditing = editingId === word.id;

                  return (
                    <tr
                      key={word.id}
                      className={`transition-colors ${
                        word.selected ? 'bg-white hover:bg-slate-50/80' : 'bg-slate-50/40 text-slate-400'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={word.selected}
                          onChange={() => handleToggleSelect(word.id)}
                          className="w-4 h-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                        />
                      </td>

                      {/* English Word */}
                      <td className="py-3 px-3 font-medium">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editEn}
                            onChange={(e) => setEditEn(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-bold"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-800 text-sm">{word.english}</span>
                            {word.pos && (
                              <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md">
                                {word.pos}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Korean Meaning */}
                      <td className="py-3 px-3 text-slate-600">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editKo}
                            onChange={(e) => setEditKo(e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                          />
                        ) : (
                          <span className="font-medium text-slate-700">{word.korean}</span>
                        )}
                      </td>

                      {/* Audio TTS */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => speakWord(word.english)}
                          title={languageMode === 'ja' ? '일본어 발음 듣기' : '영어 발음 듣기'}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {isEditing ? (
                            <button
                              onClick={() => handleSaveEdit(word.id)}
                              className="p-1 rounded bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                              title="저장"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleStartEdit(word)}
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100"
                              title="수정"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteWord(word.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-slate-100"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Main Action Buttons */}
      <div className="pt-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            onClick={handleDeleteSelectedWords}
            disabled={selectedCount === 0}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
              selectedCount > 0
                ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 shadow-xs'
                : 'bg-slate-100 text-slate-300 border border-slate-100 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>
              {selectedCount === words.length && words.length > 0
                ? `전체 단어 삭제 (${selectedCount}개)`
                : `선택 단어 삭제 (${selectedCount}개)`}
            </span>
          </button>

          <button
            onClick={handleCreateCardsWithAI}
            disabled={selectedCount === 0 || isEnriching}
            className={`flex-1 py-3.5 px-6 rounded-2xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2.5 ${
              selectedCount > 0 && !isEnriching
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-indigo-200 hover:scale-[1.01] active:scale-[0.99]'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
            }`}
          >
            {isEnriching ? (
              <>
                <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                <span>AI 정보 자동 생성 중...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                <span>플래시카드 만들기 ({selectedCount}개 선택됨)</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
        <p className="text-[11px] text-center text-slate-400 mt-2">
          선택된 단어로 3D 입체 플래시카드를 생성합니다.
        </p>
      </div>

      {/* MODAL: ADD WORDS VIA IMAGE */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-100 shadow-2xl relative space-y-4">
            {/* Close Button */}
            <button
              onClick={() => !isAnalyzingNewImage && setIsModalOpen(false)}
              disabled={isAnalyzingNewImage}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-xs font-bold border border-purple-200/60">
                <ImagePlus className="w-3.5 h-3.5 text-purple-600" />
                <span>이미지로 단어 추가</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">새 이미지에서 단어 추출</h3>
              <p className="text-xs text-slate-500">
                추가하고 싶은 표지판, 책, 단어장 이미지를 업로드하면 단어가 기존 목록에 추가됩니다.
              </p>
            </div>

            {/* Modal Body / Upload Box */}
            <input
              ref={addImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            {isAnalyzingNewImage ? (
              <div className="p-8 bg-purple-50/50 rounded-2xl border-2 border-dashed border-purple-200 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
                <p className="text-xs font-bold text-purple-900">{analysisStatus}</p>
                <p className="text-[11px] text-purple-600">Gemini AI가 단어를 분석 중입니다...</p>
              </div>
            ) : (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => addImageInputRef.current?.click()}
                className={`p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center space-y-3 ${
                  dragActive
                    ? 'border-purple-500 bg-purple-50/60 scale-[1.01]'
                    : 'border-slate-200 hover:border-purple-400 hover:bg-purple-50/30'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center shadow-xs">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    이미지를 여기로 드래그하거나 클릭하여 선택
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    JPG, PNG, WEBP 지원 (최대 30개 단어 추가 추출)
                  </p>
                </div>
              </div>
            )}

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: AI ENRICHMENT LOADING */}
      {isEnriching && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full border border-slate-100 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center mx-auto text-indigo-600 shadow-xs">
              <Sparkles className="w-7 h-7 text-indigo-600 animate-pulse" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">AI 단어 카드 정보 완성 중</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Gemini AI가 품사, 발음기호, 영어 예문 및 한국어 번역을 자동으로 생성하고 있습니다.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-indigo-600 pt-2 border-t border-slate-100">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>3D 입체 플래시카드 바인딩 중...</span>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Deletion Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        confirmText="삭제"
        cancelText="취소"
        isDestructive={true}
        onConfirm={confirmModalConfig.action}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

