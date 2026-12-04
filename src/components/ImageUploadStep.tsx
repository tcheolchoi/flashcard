import React, { useState, useEffect, useRef } from 'react';
import { Upload, ClipboardPaste, Image as ImageIcon, Sparkles, CheckCircle2, ArrowRight, Zap, FileText, Plus, Edit3, Trash2, BookOpen, Dices, AlertCircle, X, FolderOpen, Save, Bookmark } from 'lucide-react';
import { PRESET_SAMPLES, INITIAL_SAMPLE_WORDS, getRandomWords } from '../data/mockData';
import { WordItem, LanguageMode } from '../types';
import { ConfirmModal } from './ConfirmModal';
import {
  analyzeImageFiles,
  describeBatch,
  getImagesFromPasteEvent,
  pickImageFiles,
  readImagesFromClipboard,
  MAX_IMAGES_PER_BATCH,
} from '../utils/ocrClient';

interface ImageUploadStepProps {
  languageMode: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  onImageProcessed: (words: WordItem[], imageSrc: string | null, notice?: string) => void;
  selectedImage: string | null;
  existingWords?: WordItem[];
  onUpdateWords?: (words: WordItem[]) => void;
  onOpenDeckModal?: (tab?: 'list' | 'save' | 'file') => void;
}

export const ImageUploadStep: React.FC<ImageUploadStepProps> = ({
  languageMode,
  onLanguageChange,
  onImageProcessed,
  selectedImage,
  existingWords,
  onUpdateWords,
  onOpenDeckModal,
}) => {
  const [addMode, setAddMode] = useState<'manual' | 'image'>('image');
  const [previewUrl, setPreviewUrl] = useState<string | null>(selectedImage);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisStatus, setAnalysisStatus] = useState<string>('');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State for manual word entry
  const [manualWords, setManualWords] = useState<WordItem[]>(() => {
    if (!existingWords) return [];
    return existingWords.filter((w) => w.id && !w.id.startsWith('sample-'));
  });
  const [randomCount, setRandomCount] = useState<number>(10);

  const [inputEnglish, setInputEnglish] = useState('');
  const [inputKorean, setInputKorean] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);

  useEffect(() => {
    if (existingWords) {
      setManualWords(existingWords.filter((w) => w.id && !w.id.startsWith('sample-')));
    }
  }, [existingWords]);

  useEffect(() => {
    setErrorMessage(null);
  }, [languageMode]);

  const normalizeWordText = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

  const handleAddManualWord = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedEnglish = inputEnglish.trim();
    if (!trimmedEnglish) return;

    const norm = normalizeWordText(trimmedEnglish);
    const existingWordSet = new Set(
      [...(existingWords || []), ...manualWords].map((w) => normalizeWordText(w.english))
    );

    if (existingWordSet.has(norm)) {
      setErrorMessage('이미 목록에 존재하는 단어입니다.');
      return;
    }

    const newWord: WordItem = {
      id: `manual-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      english: trimmedEnglish,
      korean: inputKorean.trim(),
      pos: '',
      phonetic: '',
      exampleEn: '',
      exampleKo: '',
      selected: true,
      status: 'unlearned',
    };

    setManualWords((prev) => [...prev, newWord]);
    setInputEnglish('');
    setInputKorean('');
    setErrorMessage(null);
  };

  const handleAddRandomWords = () => {
    const count = Math.max(1, Math.min(50, randomCount || 10));
    const randomItems = getRandomWords(count, languageMode);
    const existingWordSet = new Set(
      [...(existingWords || []), ...manualWords].map((w) => normalizeWordText(w.english))
    );

    const newRandomItems = randomItems.filter((w) => {
      const n = normalizeWordText(w.english);
      if (!n || existingWordSet.has(n)) return false;
      existingWordSet.add(n);
      return true;
    });

    if (newRandomItems.length === 0) {
      setErrorMessage('생성된 단어들이 이미 목록에 모두 존재합니다.');
      return;
    }

    setManualWords((prev) => [...prev, ...newRandomItems]);
    setErrorMessage(null);
  };

  const handleRemoveManualWord = (id: string) => {
    setManualWords((prev) => {
      const updated = prev.filter((w) => w.id !== id);
      onUpdateWords?.(updated);
      return updated;
    });
  };

  const handleClearAllManualWords = () => {
    if (manualWords.length === 0) return;
    setIsConfirmClearOpen(true);
  };

  const handleConfirmClearAll = () => {
    setManualWords([]);
    onUpdateWords?.([]);
    setIsConfirmClearOpen(false);
  };

  const handleFinishManualAdd = () => {
    if (manualWords.length > 0) {
      onImageProcessed(manualWords, null);
    } else {
      const count = Math.max(1, Math.min(50, randomCount || 10));
      const autoWords = getRandomWords(count, languageMode);
      onImageProcessed(autoWords, null);
    }
  };

  // 여러 장의 사진(파일 선택·드래그·붙여넣기)을 차례로 분석합니다.
  const processImageFiles = async (incoming: File[]) => {
    const files = pickImageFiles(incoming);
    if (files.length === 0) {
      setErrorMessage('이미지 파일만 올릴 수 있습니다.');
      return;
    }
    if (isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMessage(null);
    setAnalysisStatus('이미지 용량 최적화 및 OCR 분석 준비 중...');

    const total = Math.min(files.length, MAX_IMAGES_PER_BATCH);
    const result = await analyzeImageFiles(
      files,
      languageMode,
      [...(existingWords || []), ...manualWords],
      (current, totalCount, preview) => {
        setPreviewUrl(preview);
        const label = languageMode === 'ja' ? '일본어 단어' : '영단어';
        setAnalysisStatus(
          totalCount > 1
            ? `사진 ${current}/${totalCount}장째 ${label} 추출 중...`
            : `Gemini AI로 ${label} 및 한국어 뜻 추출 중...`
        );
      }
    );

    setIsAnalyzing(false);
    if (result.firstPreview) setPreviewUrl(result.firstPreview);

    if (result.newWords.length === 0) {
      if (result.successCount > 0 && result.duplicateCount > 0) {
        setErrorMessage('이미 단어장에 존재하는 단어들이므로 추가할 새 단어가 없습니다.');
      } else {
        setErrorMessage(
          result.failures.length > 0
            ? result.failures.map((f) => (total > 1 ? `${f.index}번째 사진: ${f.message}` : f.message)).join(' / ')
            : '추출된 단어가 없습니다.'
        );
      }
      return;
    }

    const notice =
      total > 1 || result.failures.length > 0 || result.skippedCount > 0
        ? describeBatch(result, files.length)
        : undefined;
    onImageProcessed([...manualWords, ...result.newWords], result.firstPreview, notice);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    e.target.value = ''; // 같은 사진을 다시 골라도 동작하도록 초기화
    if (files.length > 0) processImageFiles(files);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files || []) as File[];
    if (files.length > 0) processImageFiles(files);
  };

  // Ctrl+V(⌘+V)로 클립보드 이미지 붙여넣기
  useEffect(() => {
    if (addMode !== 'image') return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const files = getImagesFromPasteEvent(e);
      if (files.length > 0) {
        e.preventDefault();
        processImageFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  // "클립보드에서 붙여넣기" 버튼
  const handlePasteButton = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const files = await readImagesFromClipboard();
      processImageFiles(files);
    } catch (err: any) {
      setErrorMessage(err?.message || '클립보드를 읽을 수 없습니다.');
    }
  };

  const handlePresetSelect = (presetId: string) => {
    const preset = PRESET_SAMPLES.find((p) => p.id === presetId);
    if (preset) {
      setPreviewUrl(preset.imageUrl);
      setIsAnalyzing(true);
      setAnalysisStatus('샘플 프리셋 단어장 불러오는 중...');
      setErrorMessage(null);

      setTimeout(() => {
        setIsAnalyzing(false);
        const formattedWords: WordItem[] = preset.words.map((w, index) => ({
          ...w,
          id: `preset-${presetId}-${index}-${Date.now()}`,
          selected: true,
          status: 'unlearned',
        }));

        const existingWordSet = new Set(
          [...(existingWords || []), ...manualWords].map((w) => normalizeWordText(w.english))
        );

        const newItems: WordItem[] = [];
        for (const w of formattedWords) {
          const norm = normalizeWordText(w.english);
          if (norm && !existingWordSet.has(norm)) {
            existingWordSet.add(norm);
            newItems.push(w);
          }
        }

        if (newItems.length === 0 && formattedWords.length > 0) {
          setErrorMessage('해당 프리셋의 단어들이 이미 목록에 모두 등록되어 있습니다.');
          return;
        }

        onImageProcessed([...manualWords, ...newItems], preset.imageUrl);
      }, 1200);
    }
  };

  const isJa = languageMode === 'ja';

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
      {/* Intro Header */}
      <div className="text-center space-y-3">
        {/* Language selector in place of '단어 추가 방식 선택' */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 border border-slate-300/60 rounded-full shadow-inner">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              languageMode === 'en'
                ? 'bg-indigo-600 text-white shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-300/50'
            }`}
          >
            <span className="text-sm">🇺🇸</span>
            <span>영어</span>
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ja')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              languageMode === 'ja'
                ? 'bg-indigo-600 text-white shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-300/50'
            }`}
          >
            <span className="text-sm">🇯🇵</span>
            <span>일본어</span>
          </button>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
          새로운 {isJa ? '일본어' : '영어'} 단어장 만들기
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          {isJa ? '일본어' : '영어'} 단어를 직접 입력하거나 교재/노트 사진을 올려 AI로 추출해보세요.
        </p>
      </div>

      {/* Error / Alert Message Banner */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200/90 rounded-2xl flex items-start gap-3 text-rose-800 shadow-xs animate-fadeIn">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs sm:text-sm">
            <p className="font-bold text-rose-900">{errorMessage}</p>
            <p className="text-[11px] text-rose-600 mt-0.5">
              {languageMode === 'ja'
                ? '스캔한 사진에서 일본어 텍스트를 찾지 못했습니다. 일본어가 포함된 이미지로 다시 시도해 주세요.'
                : '스캔한 사진에서 영어 텍스트를 찾지 못했습니다. 영어가 포함된 이미지로 다시 시도해 주세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-600 p-1 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mode Selection Buttons (First Screen Primary Options) */}
      <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-200/60 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setAddMode('manual')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            addMode === 'manual'
              ? 'bg-white text-indigo-600 shadow-md border border-indigo-100 scale-[1.01]'
              : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>직접 추가</span>
        </button>

        <button
          type="button"
          onClick={() => setAddMode('image')}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            addMode === 'image'
              ? 'bg-white text-indigo-600 shadow-md border border-indigo-100 scale-[1.01]'
              : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>이미지로 추가</span>
        </button>
      </div>

      {/* MODE 1: Directly Add Words */}
      {addMode === 'manual' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Manual Input Form */}
          <form onSubmit={handleAddManualWord} className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-600" />
                단어 직접 입력 ({isJa ? '일본어' : '영어'})
              </span>
              <span className="text-[11px] text-slate-400">
                {isJa ? '일본어 단어만 입력해도 AI가 뜻 자동 완성' : '영어단어만 입력해도 AI가 뜻 자동 완성'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isJa ? '일본어 단어 *' : '영단어 *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isJa ? '예: りんご 또는 林檎' : '예: apple'}
                  value={inputEnglish}
                  onChange={(e) => setInputEnglish(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">한국어 뜻 (선택: 비워두면 AI 자동 완성)</label>
                <input
                  type="text"
                  placeholder="예: 사과 (선택)"
                  value={inputKorean}
                  onChange={(e) => setInputKorean(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="p-2.5 bg-indigo-50/80 border border-indigo-100 rounded-xl text-[11px] text-indigo-700 flex items-center gap-2 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>
                {isJa
                  ? '한국어 뜻, 품사, 후리가나/발음, 예문은 플래시카드 생성 시 AI가 자동 완성해 드립니다.'
                  : '한국어 뜻, 품사, 발음기호, 예문은 플래시카드 생성 시 AI가 자동 완성해 드립니다.'}
              </span>
            </div>

            <button
              type="submit"
              disabled={!inputEnglish.trim()}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              목록에 단어 추가
            </button>
          </form>

          {/* Random Word Addition Controls */}
          <div className="bg-slate-50 p-4 rounded-3xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Dices className="w-4 h-4 text-indigo-500" />
                {isJa ? '일본어' : '영어'} 샘플 단어 일괄 추가
              </span>
              <span className="text-[11px] text-slate-400">원하는 수만큼 샘플 단어 생성</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center gap-1.5 px-2 py-1">
                <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">랜덤으로</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={randomCount}
                  onChange={(e) => setRandomCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2 py-1 text-center text-xs sm:text-sm font-bold bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">개</span>
              </div>

              <button
                type="button"
                onClick={handleAddRandomWords}
                className="flex-1 py-2 px-3 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>랜덤으로 {randomCount || 10}개 단어 추가하기</span>
              </button>
            </div>
          </div>

          {/* List of Manually & Randomly Added Words */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-500" />
                현재 {isJa ? '일본어' : '영어'} 단어장 목록 ({manualWords.length}개)
              </span>

              <div className="flex items-center gap-1.5">
                {onOpenDeckModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenDeckModal('list')}
                      className="px-2.5 py-1 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 shadow-2xs"
                      title="저장된 단어장 불러오기"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>단어장 불러오기</span>
                    </button>
                    {manualWords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenDeckModal('save')}
                        className="px-2.5 py-1 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 shadow-2xs"
                        title="현재 단어 목록 저장"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>저장</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={handleClearAllManualWords}
                  disabled={manualWords.length === 0}
                  className="px-2.5 py-1 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/80 shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>전체 삭제</span>
                </button>
              </div>
            </div>

            {manualWords.length > 0 ? (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {manualWords.map((w, idx) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-bold text-indigo-950">{w.english}</span>
                        <span className="text-slate-400 mx-1.5">|</span>
                        <span className="text-slate-700">
                          {w.korean || <span className="text-indigo-600 font-medium">뜻: AI 자동 완성 예정</span>}
                        </span>
                        <span className="ml-1.5 text-[10px]">
                          {w.pos ? (
                            <span className="text-slate-400 font-mono">({w.pos})</span>
                          ) : (
                            <span className="text-indigo-500 font-medium">· AI 자동완성 예정</span>
                          )}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveManualWord(w.id)}
                      className="p-1 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                      title="삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-slate-400 text-xs">
                직접 단어를 추가하거나 랜덤 단어 추가 버튼을 눌러 목록을 완성하세요.
              </div>
            )}

            <button
              type="button"
              onClick={handleFinishManualAdd}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>{manualWords.length > 0 ? `${manualWords.length}개 단어로 검토하기` : `랜덤으로 ${randomCount || 10}개 단어 추가 후 검토하기`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: Add via Image Upload */}
      {addMode === 'image' && (
        <div className="space-y-6 animate-fadeIn">
          {manualWords.length > 0 && (
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-between text-xs text-indigo-900">
              <span className="font-medium">
                💡 이미 추가된 단어 <strong>{manualWords.length}개</strong>가 보존됩니다.
              </span>
              <span className="text-[11px] text-indigo-600 font-bold">이미지 추출 단어와 병합</span>
            </div>
          )}

          {/* Main Upload Box */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative group cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed transition-all duration-300 ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/80 scale-[1.01]'
                : 'border-slate-300 hover:border-indigo-400 bg-white hover:bg-slate-50/80 shadow-xs'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />

            {previewUrl ? (
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Uploaded Preview"
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    isAnalyzing ? 'opacity-50 blur-[2px]' : 'opacity-90'
                  }`}
                />

                {/* AI OCR Scan Overlay */}
                {isAnalyzing ? (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 text-center">
                    <div className="w-full absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_#22d3ee] animate-scan" />
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600/90 text-white flex items-center justify-center mb-3 animate-bounce shadow-lg shadow-indigo-500/50">
                      <Zap className="w-6 h-6 text-amber-300" />
                    </div>
                    <p className="text-sm font-bold text-white tracking-wide">{analysisStatus}</p>
                    <p className="text-xs text-indigo-200 mt-1">AI 딥러닝 텍스트 추출 모델 작동 중</p>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex flex-col justify-between p-4 text-white">
                    <div className="self-end bg-emerald-500/90 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1 font-semibold shadow-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      OCR 분석 완료
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-200 font-medium">클릭하여 다른 이미지로 변경 · Ctrl+V로 붙여넣기</span>
                      <span className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-lg backdrop-blur-md">
                        재업로드
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 sm:p-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center mx-auto group-hover:scale-110 transition-transform shadow-xs">
                  <Upload className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">
                    {isJa ? '일본어' : '영어'} 교재/노트 사진 업로드 (클릭 또는 드래그앤드롭)
                  </p>
                  <p className="text-xs text-slate-400">
                    JPG, PNG, WEBP 지원 · 한 번에 최대 {MAX_IMAGES_PER_BATCH}장 · Ctrl+V(⌘+V)로 붙여넣기 가능
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-sm transition-all"
                  >
                    <ImageIcon className="w-4 h-4" />
                    내 기기에서 사진 선택 (여러 장 가능)
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteButton}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-50 shadow-sm transition-all"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                    클립보드에서 붙여넣기
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* List of Words in Current Vocabulary */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-500" />
                현재 {isJa ? '일본어' : '영어'} 단어장 목록 ({manualWords.length}개)
              </span>

              <button
                type="button"
                onClick={handleClearAllManualWords}
                disabled={manualWords.length === 0}
                className="px-2.5 py-1 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/80 shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>전체 단어 삭제</span>
              </button>
            </div>

            {manualWords.length > 0 ? (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {manualWords.map((w, idx) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px]">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-bold text-indigo-950">{w.english}</span>
                        <span className="text-slate-400 mx-1.5">|</span>
                        <span className="text-slate-700">
                          {w.korean || <span className="text-indigo-600 font-medium">뜻: AI 자동 완성 예정</span>}
                        </span>
                        <span className="ml-1.5 text-[10px]">
                          {w.pos ? (
                            <span className="text-slate-400 font-mono">({w.pos})</span>
                          ) : (
                            <span className="text-indigo-500 font-medium">· AI 자동완성 예정</span>
                          )}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveManualWord(w.id)}
                      className="p-1 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                      title="삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-slate-400 text-xs">
                사진을 업로드하거나 직접 추가 탭에서 단어를 등록하세요.
              </div>
            )}

            {manualWords.length > 0 && (
              <button
                type="button"
                onClick={handleFinishManualAdd}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span>{`${manualWords.length}개 단어로 검토하기`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
      {/* Confirm Clear All Words Modal */}
      <ConfirmModal
        isOpen={isConfirmClearOpen}
        title="전체 단어 삭제"
        message={`현재 단어장에 등록된 모든 단어(${manualWords.length}개)를 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`}
        confirmText="전체 삭제"
        cancelText="취소"
        isDestructive={true}
        onConfirm={handleConfirmClearAll}
        onClose={() => setIsConfirmClearOpen(false)}
      />
    </div>
  );
};

