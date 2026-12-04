import React, { useState, useEffect, useRef } from 'react';
import { WordItem, LanguageMode, SavedDeck } from '../types';
import { ConfirmModal } from './ConfirmModal';
import {
  getSavedDecks,
  saveDeck,
  deleteDeck,
  updateDeckTitle,
  exportDeckToJson,
  exportDeckToCsv,
  parseDeckFromFile,
  mergeWordsWithDeduplication,
} from '../utils/deckStorage';
import {
  Bookmark,
  FolderOpen,
  Save,
  Download,
  Upload,
  Trash2,
  Edit2,
  Check,
  X,
  FileText,
  FileCode,
  Sparkles,
  AlertCircle,
  Clock,
  Layers,
  ArrowRight,
  Plus,
  Search,
  ExternalLink,
} from 'lucide-react';

interface SavedDecksModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWords: WordItem[];
  languageMode: LanguageMode;
  currentImageSrc?: string | null;
  activeDeckId?: string | null;
  activeDeckTitle?: string | null;
  onLoadDeck: (loaded: {
    words: WordItem[];
    languageMode: LanguageMode;
    deckId?: string;
    deckTitle: string;
    imageSrc?: string | null;
    isAppend?: boolean;
  }) => void;
  onDeckSaved?: (deck: SavedDeck) => void;
  initialTab?: 'list' | 'save' | 'file';
}

export const SavedDecksModal: React.FC<SavedDecksModalProps> = ({
  isOpen,
  onClose,
  currentWords,
  languageMode,
  currentImageSrc,
  activeDeckId,
  activeDeckTitle,
  onLoadDeck,
  onDeckSaved,
  initialTab = 'list',
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'save' | 'file'>(initialTab);
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | 'en' | 'ja'>('all');

  // Save form states
  const [saveTitle, setSaveTitle] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Editing deck title in list
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [editTitleInput, setEditTitleInput] = useState('');
  const [deletingDeck, setDeletingDeck] = useState<{ id: string; title: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    action: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: '확인',
    action: () => {},
  });

  // File import state
  const [importedData, setImportedData] = useState<{
    title: string;
    languageMode: LanguageMode;
    words: WordItem[];
    fileName: string;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load decks on open
  useEffect(() => {
    if (isOpen) {
      const decks = getSavedDecks();
      setSavedDecks(decks);
      setActiveTab(initialTab);
      setSaveNotice(null);
      setFileError(null);
      setImportedData(null);

      // Default save title
      if (activeDeckTitle) {
        setSaveTitle(activeDeckTitle);
      } else {
        const dateStr = new Date().toLocaleDateString('ko-KR', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const langName = languageMode === 'ja' ? '일본어' : '영어';
        setSaveTitle(`${langName} 단어장 (${dateStr})`);
      }
    }
  }, [isOpen, initialTab, activeDeckTitle, languageMode]);

  if (!isOpen) return null;

  const refreshDecks = () => {
    const decks = getSavedDecks();
    setSavedDecks(decks);
  };

  const handleSaveCurrent = (asNew: boolean = false) => {
    if (currentWords.length === 0) {
      setSaveNotice('저장할 단어가 없습니다. 단어를 먼저 추가해 주세요.');
      return;
    }

    const titleToUse = saveTitle.trim() || `단어장 ${new Date().toLocaleDateString()}`;
    const targetId = asNew ? undefined : activeDeckId || undefined;

    let saved: SavedDeck;
    try {
      saved = saveDeck({
        id: targetId,
        title: titleToUse,
        description: saveDesc.trim(),
        languageMode,
        words: currentWords,
      });
    } catch (err: any) {
      setSaveNotice(err?.message || '단어장을 저장하지 못했습니다.');
      return;
    }

    refreshDecks();
    onDeckSaved?.(saved);
    setSaveNotice(`'${saved.title}' 단어장이 성공적으로 저장되었습니다!`);

    setTimeout(() => {
      setActiveTab('list');
    }, 1200);
  };

  const handleDeleteDeck = (id: string, title: string) => {
    setDeletingDeck({ id, title });
  };

  const handleConfirmDeleteDeck = () => {
    if (!deletingDeck) return;
    const updated = deleteDeck(deletingDeck.id);
    setSavedDecks(updated);
    setDeletingDeck(null);
  };

  const handleStartEditTitle = (deck: SavedDeck) => {
    setEditingDeckId(deck.id);
    setEditTitleInput(deck.title);
  };

  const handleSaveEditedTitle = (id: string) => {
    if (editTitleInput.trim()) {
      const updated = updateDeckTitle(id, editTitleInput.trim());
      setSavedDecks(updated);
    }
    setEditingDeckId(null);
  };

  const handleLoadDeck = (deck: SavedDeck, isAppend: boolean) => {
    const doLoad = () => {
      onLoadDeck({
        words: deck.words,
        languageMode: deck.languageMode,
        deckId: deck.id,
        deckTitle: deck.title,
        isAppend,
      });
      onClose();
    };

    if (!isAppend && currentWords.length > 0) {
      setConfirmAction({
        isOpen: true,
        title: '단어장 불러오기',
        message: `현재 작업 중인 단어(${currentWords.length}개)를 '${deck.title}' 단어장(${deck.words.length}개)으로 교체하시겠습니까?`,
        confirmText: '교체하여 불러오기',
        action: doLoad,
      });
      return;
    }

    doLoad();
  };

  // File import handling
  const handleProcessFile = async (file: File) => {
    setFileError(null);
    try {
      const result = await parseDeckFromFile(file);
      if (result.words.length === 0) {
        setFileError('파일에서 유효한 단어를 찾을 수 없습니다. (단어, 뜻 형식을 확인해 주세요)');
        return;
      }
      setImportedData({
        title: result.title,
        languageMode: result.languageMode,
        words: result.words,
        fileName: file.name,
      });
    } catch (err: any) {
      setFileError('파일 파싱 중 오류가 발생했습니다: ' + (err?.message || '알 수 없는 오류'));
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleApplyImported = (isAppend: boolean) => {
    if (!importedData) return;
    const doApply = () => {
      onLoadDeck({
        words: importedData.words,
        languageMode: importedData.languageMode,
        deckTitle: importedData.title,
        isAppend,
      });
      onClose();
    };

    if (!isAppend && currentWords.length > 0) {
      setConfirmAction({
        isOpen: true,
        title: '가져온 단어 교체',
        message: `현재 작업 중인 단어(${currentWords.length}개)를 '${importedData.title}' 단어(${importedData.words.length}개)로 교체하시겠습니까?`,
        confirmText: '교체하여 적용',
        action: doApply,
      });
      return;
    }

    doApply();
  };

  const filteredDecks = savedDecks.filter((deck) => {
    const matchesLang = langFilter === 'all' || deck.languageMode === langFilter;
    if (!matchesLang) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const titleMatch = deck.title.toLowerCase().includes(q);
    const wordMatch = deck.words.some(
      (w) => w.english.toLowerCase().includes(q) || w.korean.toLowerCase().includes(q)
    );
    return titleMatch || wordMatch;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                단어장 보관함
                <span className="text-[11px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                  {savedDecks.length}개 보관 중
                </span>
              </h2>
              <p className="text-[11px] text-slate-500">단어장을 저장하고 언제든지 불러와 학습하세요</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-100/60 px-4 pt-2 gap-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('list')}
            className={`flex items-center gap-1.5 py-2.5 px-3.5 rounded-t-xl transition-all ${
              activeTab === 'list'
                ? 'bg-white text-indigo-600 border-t-2 border-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>저장된 단어장 ({savedDecks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('save')}
            className={`flex items-center gap-1.5 py-2.5 px-3.5 rounded-t-xl transition-all ${
              activeTab === 'save'
                ? 'bg-white text-indigo-600 border-t-2 border-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>현재 단어장 저장</span>
            {currentWords.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('file')}
            className={`flex items-center gap-1.5 py-2.5 px-3.5 rounded-t-xl transition-all ${
              activeTab === 'file'
                ? 'bg-white text-indigo-600 border-t-2 border-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>파일 가져오기 / 내보내기</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* TAB 1: LIST */}
          {activeTab === 'list' && (
            <div className="space-y-4">
              {/* Search & Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="단어장 제목 또는 단어 검색..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start sm:self-auto text-xs">
                  <button
                    onClick={() => setLangFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                      langFilter === 'all' ? 'bg-white text-slate-800 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    전체
                  </button>
                  <button
                    onClick={() => setLangFilter('en')}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 ${
                      langFilter === 'en' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    🇺🇸 영어
                  </button>
                  <button
                    onClick={() => setLangFilter('ja')}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 ${
                      langFilter === 'ja' ? 'bg-white text-rose-700 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    🇯🇵 일본어
                  </button>
                </div>
              </div>

              {/* Decks List */}
              {savedDecks.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto">
                    <Bookmark className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-700">저장된 단어장이 없습니다</h3>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto">
                      현재 작업 중인 단어 목록을 [현재 단어장 저장] 탭에서 저장해 두면 언제든 다시 학습할 수 있습니다.
                    </p>
                  </div>
                  {currentWords.length > 0 && (
                    <button
                      onClick={() => setActiveTab('save')}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>현재 단어장({currentWords.length}개) 저장하기</span>
                    </button>
                  )}
                </div>
              ) : filteredDecks.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 bg-slate-50 rounded-xl">
                  검색 조건에 맞는 단어장이 없습니다.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDecks.map((deck) => {
                    const isEditing = editingDeckId === deck.id;
                    const isJa = deck.languageMode === 'ja';
                    const isActive = activeDeckId === deck.id;

                    return (
                      <div
                        key={deck.id}
                        className={`bg-white rounded-2xl p-4 border transition-all hover:shadow-md ${
                          isActive
                            ? 'border-indigo-400 ring-2 ring-indigo-100 shadow-xs'
                            : 'border-slate-200 hover:border-indigo-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            {/* Title with edit mode */}
                            <div className="flex items-center gap-2">
                              {isEditing ? (
                                <div className="flex items-center gap-1 flex-1">
                                  <input
                                    type="text"
                                    value={editTitleInput}
                                    onChange={(e) => setEditTitleInput(e.target.value)}
                                    className="px-2 py-1 text-xs border border-indigo-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 flex-1 font-bold"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveEditedTitle(deck.id);
                                      if (e.key === 'Escape') setEditingDeckId(null);
                                    }}
                                  />
                                  <button
                                    onClick={() => handleSaveEditedTitle(deck.id)}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setEditingDeckId(null)}
                                    className="p-1 text-slate-400 hover:bg-slate-100 rounded-md"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 group">
                                  <h4 className="text-sm font-bold text-slate-800 truncate">
                                    {deck.title}
                                  </h4>
                                  <button
                                    onClick={() => handleStartEditTitle(deck)}
                                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded transition-opacity"
                                    title="제목 수정"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  {isActive && (
                                    <span className="text-[10px] bg-indigo-50 text-indigo-600 font-bold px-1.5 py-0.5 rounded-full border border-indigo-200">
                                      현재 활성
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Tags & Meta */}
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span
                                className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                  isJa
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                }`}
                              >
                                {isJa ? '🇯🇵 일본어' : '🇺🇸 영어'}
                              </span>
                              <span className="font-semibold text-slate-700 flex items-center gap-1">
                                <Layers className="w-3 h-3 text-slate-400" />
                                {deck.words.length}개 단어
                              </span>
                              <span className="text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {new Date(deck.updatedAt).toLocaleDateString()}
                              </span>
                            </div>

                            {/* Word preview badges */}
                            <div className="flex flex-wrap gap-1 pt-1">
                              {deck.words.slice(0, 4).map((w, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md truncate max-w-[100px]"
                                >
                                  {w.english}
                                </span>
                              ))}
                              {deck.words.length > 4 && (
                                <span className="text-[10px] text-slate-400 font-medium px-1 py-0.5">
                                  +{deck.words.length - 4}개 더보기
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex sm:flex-col items-center gap-1.5 self-end sm:self-center shrink-0">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleLoadDeck(deck, false)}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs active:scale-95 flex items-center gap-1"
                                title="이 단어장으로 새로 열기"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>열기</span>
                              </button>

                              {currentWords.length > 0 && (
                                <button
                                  onClick={() => handleLoadDeck(deck, true)}
                                  className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 rounded-xl text-xs font-bold transition-all active:scale-95"
                                  title="현재 작업 중인 단어장에 합치기 (중복 단어 자동 제외)"
                                >
                                  + 합치기
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => exportDeckToJson(deck)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                                title="JSON 파일로 다운로드"
                              >
                                <FileCode className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => exportDeckToCsv(deck)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                                title="CSV 파일로 다운로드"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteDeck(deck.id, deck.title)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="단어장 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SAVE CURRENT */}
          {activeTab === 'save' && (
            <div className="space-y-4">
              {currentWords.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-3 bg-amber-50/60 rounded-2xl border border-amber-200/60">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-amber-900">저장할 단어가 없습니다</h3>
                    <p className="text-xs text-amber-700 max-w-sm mx-auto">
                      이미지를 업로드하거나 단어를 직접 추가한 후에 단어장으로 저장할 수 있습니다.
                    </p>
                  </div>
                  <button
                    onClick={onClose}
                    className="mt-2 px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition-colors"
                  >
                    단어 추가하러 가기
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Status Card */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        현재 작업 중인 단어장 정보
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            languageMode === 'ja'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-indigo-100 text-indigo-700'
                          }`}
                        >
                          {languageMode === 'ja' ? '🇯🇵 일본어' : '🇺🇸 영어'}
                        </span>
                        <span className="text-sm font-extrabold text-slate-800">
                          총 {currentWords.length}개 단어
                        </span>
                      </div>
                    </div>

                    {activeDeckTitle && (
                      <div className="text-right text-xs">
                        <span className="text-[10px] text-slate-400">불러온 원본:</span>
                        <p className="font-bold text-slate-700 truncate max-w-[150px]">
                          {activeDeckTitle}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Form inputs */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        단어장 제목 <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={saveTitle}
                        onChange={(e) => setSaveTitle(e.target.value)}
                        placeholder="예: 토익 필수 50단어, JLPT N2 기출..."
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        메모 / 설명 (선택)
                      </label>
                      <textarea
                        value={saveDesc}
                        onChange={(e) => setSaveDesc(e.target.value)}
                        placeholder="단어장에 대한 간단한 메모를 입력하세요 (예: 5강 단어 복습용)"
                        rows={2}
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                      />
                    </div>
                  </div>

                  {/* Notice Toast */}
                  {saveNotice && (
                    <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-fadeIn">
                      <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{saveNotice}</span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <button
                      onClick={() => handleSaveCurrent(false)}
                      className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <Save className="w-4 h-4" />
                      <span>{activeDeckId ? '현재 단어장에 덮어쓰기 저장' : '단어장 저장하기'}</span>
                    </button>

                    {activeDeckId && (
                      <button
                        onClick={() => handleSaveCurrent(true)}
                        className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>새 단어장으로 따로 저장</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FILE IMPORT & EXPORT */}
          {activeTab === 'file' && (
            <div className="space-y-5">
              {/* File Dropzone */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-indigo-500" />
                  파일에서 단어장 불러오기 (.json, .csv, .txt)
                </h4>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                  }}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                    isDraggingFile
                      ? 'border-indigo-500 bg-indigo-50/60'
                      : 'border-slate-200 hover:border-indigo-400 bg-slate-50/60 hover:bg-slate-50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleProcessFile(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-2">
                    <FileCode className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-700">
                    클릭하여 파일 선택 또는 파일을 여기로 드래그하세요
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    지원 포맷: VocaCard JSON 파일, 단어/뜻 CSV 또는 구분자 텍스트
                  </p>
                </div>

                {fileError && (
                  <div className="mt-2 p-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{fileError}</span>
                  </div>
                )}

                {/* Imported Preview Card */}
                {importedData && (
                  <div className="mt-3 bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-600 font-bold" />
                        <div>
                          <h5 className="text-xs font-bold text-indigo-950">
                            {importedData.fileName}
                          </h5>
                          <p className="text-[11px] text-indigo-700">
                            총 <span className="font-extrabold">{importedData.words.length}개</span> 단어 파싱 완료
                            ({importedData.languageMode === 'ja' ? '일본어' : '영어'})
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-white text-indigo-600 font-bold px-2 py-0.5 rounded-full border border-indigo-200">
                        {importedData.languageMode.toUpperCase()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {importedData.words.slice(0, 5).map((w, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-white text-slate-700 px-2 py-0.5 rounded-md border border-indigo-100"
                        >
                          {w.english} : {w.korean}
                        </span>
                      ))}
                      {importedData.words.length > 5 && (
                        <span className="text-[10px] text-indigo-500 font-semibold px-1 py-0.5">
                          +{importedData.words.length - 5}개 더
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleApplyImported(false)}
                        className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                      >
                        이 파일로 새로 열기 (대체)
                      </button>
                      {currentWords.length > 0 && (
                        <button
                          onClick={() => handleApplyImported(true)}
                          className="flex-1 py-2 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-all"
                        >
                          현재 목록에 합치기 (중복 제외)
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Export Section */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-indigo-500" />
                  현재 단어장 파일로 내보내기 / 백업
                </h4>
                <p className="text-[11px] text-slate-500">
                  컴퓨터에 파일로 보관하거나 다른 기기/앱으로 전송할 수 있습니다.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      if (currentWords.length === 0) {
                        alert('내보낼 단어가 없습니다.');
                        return;
                      }
                      exportDeckToJson({
                        title: activeDeckTitle || `${languageMode === 'ja' ? '일본어' : '영어'}단어장`,
                        languageMode,
                        words: currentWords,
                      });
                    }}
                    disabled={currentWords.length === 0}
                    className="p-3 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 border border-slate-200 rounded-xl text-left transition-colors flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
                        JSON
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">JSON 내보내기</p>
                        <p className="text-[10px] text-slate-400">단어/발음/예문 전체 포맷</p>
                      </div>
                    </div>
                    <Download className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                  </button>

                  <button
                    onClick={() => {
                      if (currentWords.length === 0) {
                        alert('내보낼 단어가 없습니다.');
                        return;
                      }
                      exportDeckToCsv({
                        title: activeDeckTitle || `${languageMode === 'ja' ? '일본어' : '영어'}단어장`,
                        words: currentWords,
                      });
                    }}
                    disabled={currentWords.length === 0}
                    className="p-3 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 border border-slate-200 rounded-xl text-left transition-colors flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
                        CSV
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">엑셀/CSV 내보내기</p>
                        <p className="text-[10px] text-slate-400">스프레드시트 호환 파일</p>
                      </div>
                    </div>
                    <Download className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-400">
            데이터는 브라우저 로컬 저장소에 안전하게 보관됩니다.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl transition-colors"
          >
            닫기
          </button>
        </div>
      </div>

      {/* Confirm Delete Deck Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingDeck)}
        title="단어장 삭제"
        message={`'${deletingDeck?.title || ''}' 단어장을 정말 삭제하시겠습니까?\n저장된 단어 데이터가 보관함에서 영구 삭제됩니다.`}
        confirmText="단어장 삭제"
        cancelText="취소"
        isDestructive={true}
        onConfirm={handleConfirmDeleteDeck}
        onClose={() => setDeletingDeck(null)}
      />

      {/* Confirm Action Modal (e.g. deck replacement) */}
      <ConfirmModal
        isOpen={confirmAction.isOpen}
        title={confirmAction.title}
        message={confirmAction.message}
        confirmText={confirmAction.confirmText}
        cancelText="취소"
        isDestructive={false}
        icon="alert"
        onConfirm={confirmAction.action}
        onClose={() => setConfirmAction((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
