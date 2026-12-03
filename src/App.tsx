import React, { useState, useEffect } from 'react';
import { WordItem, ViewStep, LanguageMode, SavedDeck } from './types';
import { Header } from './components/Header';
import { ImageUploadStep } from './components/ImageUploadStep';
import { WordReviewStep } from './components/WordReviewStep';
import { FlashcardStep } from './components/FlashcardStep';
import { SummaryStep } from './components/SummaryStep';
import { SavedDecksModal } from './components/SavedDecksModal';
import { getSavedDecks, mergeWordsWithDeduplication } from './utils/deckStorage';
import { CheckCircle2 } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';

export default function App() {
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [languageMode, setLanguageMode] = useState<LanguageMode>(() => {
    const savedLang = localStorage.getItem('vocacard_lang');
    return savedLang === 'ja' ? 'ja' : 'en';
  });

  const [currentStep, setCurrentStep] = useState<ViewStep>('upload');
  const [flashcardMode, setFlashcardMode] = useState<'all' | 'wrong'>('all');
  const [cardMode, setCardMode] = useState<'en-ko' | 'ko-en'>('en-ko');

  const [words, setWords] = useState<WordItem[]>(() => {
    const saved = localStorage.getItem('vocacard_words');
    if (saved) {
      try {
        const parsed: WordItem[] = JSON.parse(saved);
        const cleaned = parsed.filter((w) => w.id && !w.id.startsWith('sample-'));
        if (cleaned.length > 0) {
          return cleaned;
        } else {
          localStorage.removeItem('vocacard_words');
        }
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  });

  const [selectedImage, setSelectedImage] = useState<string | null>(() => {
    return localStorage.getItem('vocacard_image') || null;
  });

  // Active saved deck tracking
  const [activeDeckId, setActiveDeckId] = useState<string | null>(() => {
    return localStorage.getItem('vocacard_active_deck_id') || null;
  });
  const [activeDeckTitle, setActiveDeckTitle] = useState<string | null>(() => {
    return localStorage.getItem('vocacard_active_deck_title') || null;
  });

  // Saved Decks Modal state
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [deckModalTab, setDeckModalTab] = useState<'list' | 'save' | 'file'>('list');
  const [savedDecksCount, setSavedDecksCount] = useState<number>(() => {
    return getSavedDecks().length;
  });

  // Global toast notice
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastNotice(message);
    setTimeout(() => {
      setToastNotice(null);
    }, 3500);
  };

  useEffect(() => {
    localStorage.setItem('vocacard_lang', languageMode);
  }, [languageMode]);

  useEffect(() => {
    localStorage.setItem('vocacard_words', JSON.stringify(words));
  }, [words]);

  useEffect(() => {
    if (selectedImage) {
      localStorage.setItem('vocacard_image', selectedImage);
    } else {
      localStorage.removeItem('vocacard_image');
    }
  }, [selectedImage]);

  useEffect(() => {
    if (activeDeckId) {
      localStorage.setItem('vocacard_active_deck_id', activeDeckId);
    } else {
      localStorage.removeItem('vocacard_active_deck_id');
    }
  }, [activeDeckId]);

  useEffect(() => {
    if (activeDeckTitle) {
      localStorage.setItem('vocacard_active_deck_title', activeDeckTitle);
    } else {
      localStorage.removeItem('vocacard_active_deck_title');
    }
  }, [activeDeckTitle]);

  const handleLanguageChange = (newMode: LanguageMode) => {
    if (newMode === languageMode) return;
    setLanguageMode(newMode);
    setWords([]);
    setSelectedImage(null);
    setActiveDeckId(null);
    setActiveDeckTitle(null);
    localStorage.removeItem('vocacard_words');
    localStorage.removeItem('vocacard_image');
    localStorage.removeItem('vocacard_active_deck_id');
    localStorage.removeItem('vocacard_active_deck_title');
    setCurrentStep('upload');
  };

  const handleImageProcessed = (extractedWords: WordItem[], imageSrc: string | null) => {
    setWords(extractedWords);
    setSelectedImage(imageSrc);
    setCurrentStep('review');
  };

  const handleUpdateWords = (updated: WordItem[]) => {
    setWords(updated);
  };

  const handleCreateCards = () => {
    setFlashcardMode('all');
    setCurrentStep('flashcards');
  };

  const handleFinishSession = (updatedWords: WordItem[]) => {
    setWords(updatedWords);
    setCurrentStep('summary');
  };

  const handleRestartDeck = (mode: 'all' | 'wrong' = 'all') => {
    setFlashcardMode(mode);
    if (mode === 'all') {
      const resetWords = words.map((w) => ({ ...w, status: 'unlearned' as const }));
      setWords(resetWords);
    }
    setCurrentStep('flashcards');
  };

  const handleResetAll = () => {
    setIsResetConfirmOpen(true);
  };

  const handleConfirmReset = () => {
    setWords([]);
    setSelectedImage(null);
    setActiveDeckId(null);
    setActiveDeckTitle(null);
    localStorage.removeItem('vocacard_words');
    localStorage.removeItem('vocacard_image');
    localStorage.removeItem('vocacard_active_deck_id');
    localStorage.removeItem('vocacard_active_deck_title');
    setCurrentStep('upload');
    setIsResetConfirmOpen(false);
  };

  const handleOpenDeckModal = (tab: 'list' | 'save' | 'file' = 'list') => {
    setDeckModalTab(tab);
    setIsDeckModalOpen(true);
    setSavedDecksCount(getSavedDecks().length);
  };

  const handleLoadDeck = (loaded: {
    words: WordItem[];
    languageMode: LanguageMode;
    deckId?: string;
    deckTitle: string;
    imageSrc?: string | null;
    isAppend?: boolean;
  }) => {
    if (loaded.isAppend) {
      const { merged, addedCount, duplicateCount } = mergeWordsWithDeduplication(
        words,
        loaded.words
      );
      setWords(merged);
      showToast(
        duplicateCount > 0
          ? `'${loaded.deckTitle}'에서 ${addedCount}개 단어를 추가했습니다. (${duplicateCount}개 중복 단어 제외)`
          : `'${loaded.deckTitle}'에서 ${addedCount}개 단어를 추가했습니다!`
      );
    } else {
      setWords(loaded.words);
      setLanguageMode(loaded.languageMode);
      setSelectedImage(loaded.imageSrc || null);
      setActiveDeckId(loaded.deckId || null);
      setActiveDeckTitle(loaded.deckTitle);
      setCurrentStep('review');
      showToast(`'${loaded.deckTitle}' 단어장(${loaded.words.length}개)을 불러왔습니다.`);
    }
    setSavedDecksCount(getSavedDecks().length);
  };

  const handleDeckSaved = (savedDeck: SavedDeck) => {
    setActiveDeckId(savedDeck.id);
    setActiveDeckTitle(savedDeck.title);
    setSavedDecksCount(getSavedDecks().length);
    showToast(`'${savedDeck.title}' 단어장이 저장되었습니다!`);
  };

  return (
    <div className="min-h-screen bg-slate-900 sm:py-6 flex flex-col justify-center items-center font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Centered Immersive Mobile Shell Container */}
      <div className="w-full max-w-xl min-h-screen sm:min-h-[820px] sm:max-h-[920px] bg-slate-50 sm:rounded-[2.5rem] shadow-2xl sm:shadow-indigo-950/50 border border-slate-200/80 flex flex-col overflow-hidden relative">
        {/* Toast Alert */}
        {toastNotice && (
          <div className="absolute top-16 left-4 right-4 z-40 bg-emerald-900/90 text-white border border-emerald-500/40 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-lg backdrop-blur-md animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{toastNotice}</span>
          </div>
        )}

        {/* App Header */}
        <Header
          currentStep={currentStep}
          onNavigate={(step) => setCurrentStep(step)}
          wordCount={words.length}
          onResetAll={handleResetAll}
          onOpenDeckModal={handleOpenDeckModal}
          savedDecksCount={savedDecksCount}
          activeDeckTitle={activeDeckTitle}
        />

        {/* Main Content View Switcher */}
        <main className="flex-1 overflow-y-auto pb-10">
          {currentStep === 'upload' && (
            <ImageUploadStep
              languageMode={languageMode}
              onLanguageChange={handleLanguageChange}
              onImageProcessed={handleImageProcessed}
              selectedImage={selectedImage}
              existingWords={words}
              onUpdateWords={handleUpdateWords}
              onOpenDeckModal={handleOpenDeckModal}
            />
          )}

          {currentStep === 'review' && (
            <WordReviewStep
              languageMode={languageMode}
              words={words}
              onUpdateWords={handleUpdateWords}
              onCreateCards={handleCreateCards}
              imageSrc={selectedImage}
              onBackToUpload={() => setCurrentStep('upload')}
              onOpenDeckModal={handleOpenDeckModal}
              activeDeckTitle={activeDeckTitle}
            />
          )}

          {currentStep === 'flashcards' && (
            <FlashcardStep
              languageMode={languageMode}
              words={words}
              initialMode={flashcardMode}
              cardMode={cardMode}
              onCardModeChange={setCardMode}
              onBackToReview={() => setCurrentStep('review')}
              onFinishSession={handleFinishSession}
            />
          )}

          {currentStep === 'summary' && (
            <SummaryStep
              languageMode={languageMode}
              words={words}
              onRestartDeck={handleRestartDeck}
              onNewDeck={() => {
                setSelectedImage(null);
                setCurrentStep('upload');
              }}
              onOpenDeckModal={handleOpenDeckModal}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="py-3 text-center text-[11px] text-slate-400 border-t border-slate-200/60 bg-white/70 backdrop-blur-xs">
          <p>© VocaCard AI — 스마트 3D 단어장</p>
        </footer>
      </div>

      {/* Saved Decks Modal */}
      <SavedDecksModal
        isOpen={isDeckModalOpen}
        onClose={() => setIsDeckModalOpen(false)}
        currentWords={words}
        languageMode={languageMode}
        currentImageSrc={selectedImage}
        activeDeckId={activeDeckId}
        activeDeckTitle={activeDeckTitle}
        onLoadDeck={handleLoadDeck}
        onDeckSaved={handleDeckSaved}
        initialTab={deckModalTab}
      />
      {/* App Reset Confirmation Modal */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="단어장 초기화"
        message="현재 등록된 모든 단어와 이미지를 초기화하고 처음 단계로 돌아가시겠습니까?"
        confirmText="초기화"
        cancelText="취소"
        isDestructive={true}
        onConfirm={handleConfirmReset}
        onClose={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
