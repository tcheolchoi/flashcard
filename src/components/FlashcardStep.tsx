import React, { useState } from 'react';
import { WordItem, LanguageMode } from '../types';
import { getCleanTTSText, formatJapanesePhonetic } from '../utils/languageUtils';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Shuffle,
  CheckCircle,
  XCircle,
  Award,
  Sparkles,
  ArrowLeft,
  Eye,
  RefreshCw,
  RotateCcw,
  Check,
} from 'lucide-react';

interface FlashcardStepProps {
  languageMode?: LanguageMode;
  words: WordItem[];
  onBackToReview: () => void;
  onFinishSession: (updatedWords: WordItem[]) => void;
  initialMode?: 'all' | 'wrong';
  cardMode?: 'en-ko' | 'ko-en';
  onCardModeChange?: (mode: 'en-ko' | 'ko-en') => void;
}

export const FlashcardStep: React.FC<FlashcardStepProps> = ({
  languageMode = 'en',
  words,
  onBackToReview,
  onFinishSession,
  initialMode = 'all',
  cardMode: externalCardMode,
  onCardModeChange,
}) => {
  const selectedWords = words.filter((w) => w.selected);
  const initialFullDeck = selectedWords.length > 0 ? selectedWords : words;

  // Preserve the full set of initial words
  const [allWords, setAllWords] = useState<WordItem[]>(initialFullDeck);

  // Active deck (can be filtered for wrong words or full deck)
  const [deck, setDeck] = useState<WordItem[]>(() => {
    if (initialMode === 'wrong') {
      const wrongOnly = initialFullDeck.filter(
        (w) => w.status === 'hard' || w.status === 'unlearned'
      );
      return wrongOnly.length > 0 ? wrongOnly : initialFullDeck;
    }
    return initialFullDeck;
  });

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [internalCardMode, setInternalCardMode] = useState<'en-ko' | 'ko-en'>('en-ko');
  const cardMode = externalCardMode ?? internalCardMode;
  const setCardMode = (mode: 'en-ko' | 'ko-en') => {
    if (onCardModeChange) {
      onCardModeChange(mode);
    } else {
      setInternalCardMode(mode);
    }
  };

  const [autoSpeech, setAutoSpeech] = useState<boolean>(true);
  const [direction, setDirection] = useState<'left' | 'right'>('right');
  const [showCompletionMenu, setShowCompletionMenu] = useState<boolean>(false);

  const currentCard = deck[currentIndex];

  // Speech synthesis
  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const isJa = languageMode === 'ja';
      const cleanText = getCleanTTSText(text, isJa);
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = isJa ? 'ja-JP' : 'en-US';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleCardClick = () => {
    if (showCompletionMenu) return;
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    if (autoSpeech && currentCard) {
      if (cardMode === 'en-ko' && !nextFlipped) {
        speak(currentCard.english);
      } else if (cardMode === 'ko-en' && nextFlipped) {
        speak(currentCard.english);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < deck.length - 1) {
      setDirection('right');
      setIsFlipped(false);
      setCurrentIndex((prev) => prev + 1);
      if (autoSpeech && deck[currentIndex + 1] && cardMode === 'en-ko') {
        speak(deck[currentIndex + 1].english);
      }
    } else {
      // Reached the end
      setShowCompletionMenu(true);
    }
  };

  const handlePrev = () => {
    if (showCompletionMenu) {
      setShowCompletionMenu(false);
      return;
    }
    if (currentIndex > 0) {
      setDirection('left');
      setIsFlipped(false);
      setCurrentIndex((prev) => prev - 1);
      if (autoSpeech && deck[currentIndex - 1] && cardMode === 'en-ko') {
        speak(deck[currentIndex - 1].english);
      }
    }
  };

  const handleStatusUpdate = (status: 'easy' | 'hard') => {
    if (!currentCard) return;
    const targetId = currentCard.id;

    // Update active deck
    const updatedDeck = deck.map((w, idx) =>
      idx === currentIndex ? { ...w, status } : w
    );
    setDeck(updatedDeck);

    // Sync to full allWords list
    const updatedAllWords = allWords.map((w) =>
      w.id === targetId ? { ...w, status } : w
    );
    setAllWords(updatedAllWords);

    // Auto advance to next card or show completion menu if it's the last card
    setTimeout(() => {
      if (currentIndex < deck.length - 1) {
        handleNext();
      } else {
        setShowCompletionMenu(true);
      }
    }, 250);
  };

  const handleShuffle = () => {
    // Fisher–Yates 방식으로 고르게 섞기
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setDeck(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowCompletionMenu(false);
  };

  // 1. Review Wrong Cards
  const handleReviewWrongCards = () => {
    const wrongWords = allWords.filter(
      (w) => w.status === 'hard' || w.status === 'unlearned'
    );
    if (wrongWords.length === 0) {
      // If none wrong, reset all status and review all
      handleReviewAllCards();
      return;
    }
    setDeck(wrongWords);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowCompletionMenu(false);
    if (autoSpeech && wrongWords[0] && cardMode === 'en-ko') {
      speak(wrongWords[0].english);
    }
  };

  // 2. Review All Cards (Resets all cards to unlearned and restarts with full initial deck)
  const handleReviewAllCards = () => {
    const resetFullDeck = allWords.map((w) => ({
      ...w,
      status: 'unlearned' as const,
    }));
    setAllWords(resetFullDeck);
    setDeck(resetFullDeck);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowCompletionMenu(false);
    if (autoSpeech && resetFullDeck[0] && cardMode === 'en-ko') {
      speak(resetFullDeck[0].english);
    }
  };

  // 3. Finish Session
  const handleFinish = () => {
    onFinishSession(allWords);
  };

  const hardCount = allWords.filter(
    (w) => w.status === 'hard' || w.status === 'unlearned'
  ).length;
  const easyCount = allWords.filter((w) => w.status === 'easy').length;
  const progressPercent = Math.round(((currentIndex + 1) / deck.length) * 100);

  if (!currentCard || deck.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-slate-600 font-medium">선택된 단어가 없습니다.</p>
        <button
          onClick={onBackToReview}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold"
        >
          단어 목록으로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-4 space-y-5 animate-fadeIn">
      {/* Top Header & Deck Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={onBackToReview}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs hover:bg-slate-50 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          단어 수정
        </button>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* 영/한 카드 vs 한/영 카드 모드 버튼 */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shadow-2xs">
            <button
              onClick={() => {
                setCardMode('en-ko');
                setIsFlipped(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                cardMode === 'en-ko'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {languageMode === 'ja' ? '일/한 카드' : '영/한 카드'}
            </button>
            <button
              onClick={() => {
                setCardMode('ko-en');
                setIsFlipped(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                cardMode === 'ko-en'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {languageMode === 'ja' ? '한/일 카드' : '한/영 카드'}
            </button>
          </div>

          <button
            onClick={handleShuffle}
            title="카드 섞기"
            className="p-1.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 shadow-2xs transition-colors flex items-center gap-1 text-xs font-medium px-2.5"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>섞기</span>
          </button>
          <button
            onClick={() => setAutoSpeech(!autoSpeech)}
            title="발음 자동 재생"
            className={`p-1.5 border rounded-xl shadow-2xs transition-colors flex items-center gap-1 text-xs font-medium px-2.5 ${
              autoSpeech
                ? 'bg-indigo-50 border-indigo-200 text-indigo-600'
                : 'bg-white border-slate-200 text-slate-400'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{autoSpeech ? '음성 ON' : '음성 OFF'}</span>
          </button>
        </div>
      </div>

      {/* Progress Bar & Counter */}
      <div className="space-y-1.5 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            {showCompletionMenu ? '학습 완료' : `카드 ${currentIndex + 1} / ${deck.length}`}
          </span>
          <span className="text-indigo-600 font-bold">
            {showCompletionMenu ? '100%' : `${progressPercent}% 진행`}
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <motion.div
            className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${showCompletionMenu ? 100 : progressPercent}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* 3D FLASHCARD / COMPLETION CONTAINER */}
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/11] perspective-1000 my-2">
        <AnimatePresence mode="wait">
          {showCompletionMenu ? (
            /* COMPLETION MENU PANEL */
            <motion.div
              key="completion-menu"
              initial={{ opacity: 0, scale: 0.9, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 15 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full bg-gradient-to-br from-indigo-900 via-slate-900 to-purple-950 text-white rounded-3xl border-2 border-indigo-500/40 p-5 sm:p-6 flex flex-col justify-between shadow-2xl overflow-hidden relative"
            >
              <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/15 rounded-full blur-3xl" />

              {/* Title Header */}
              <div className="text-center space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  플래시카드 완료
                </span>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  카드 학습을 완료했습니다!
                </h3>
                <p className="text-xs text-indigo-200">
                  알고 있는 단어 <span className="font-bold text-emerald-400">{easyCount}개</span> • 복습 필요 <span className="font-bold text-rose-400">{hardCount}개</span>
                </p>
              </div>

              {/* Action Buttons inside Card Area */}
              <div className="space-y-2.5 my-auto max-w-sm mx-auto w-full z-10">
                {/* 1. 틀린 카드 복습하기 */}
                <button
                  onClick={handleReviewWrongCards}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40 hover:scale-[1.01] active:scale-[0.98] transition-all border border-rose-400/30"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>틀린 카드 복습하기 ({hardCount}개)</span>
                </button>

                {/* 2. 전체 카드 복습하기 */}
                <button
                  onClick={handleReviewAllCards}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border border-white/20 hover:scale-[1.01] active:scale-[0.98] transition-all backdrop-blur-md"
                >
                  <RefreshCw className="w-4 h-4 text-indigo-300" />
                  <span>전체 카드 복습하기 ({allWords.length}개)</span>
                </button>

                {/* 3. 학습 종료 */}
                <button
                  onClick={handleFinish}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 hover:scale-[1.01] active:scale-[0.98] transition-all border border-emerald-400/30"
                >
                  <Award className="w-4 h-4" />
                  <span>학습 종료 (결과 보기)</span>
                </button>
              </div>

              <div className="text-center text-[11px] text-slate-400">
                복습할 모드를 선택해 주세요.
              </div>
            </motion.div>
          ) : (
            /* REGULAR FLASHCARD VIEW */
            <motion.div
              key={currentCard.id}
              initial={{ opacity: 0, x: direction === 'right' ? 80 : -80, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction === 'right' ? -80 : 80, scale: 0.95 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full h-full cursor-pointer"
              onClick={handleCardClick}
            >
              <motion.div
                className="w-full h-full relative transform-style-3d rounded-3xl shadow-xl transition-transform duration-500"
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              >
                {/* FRONT SIDE */}
                <div className="absolute inset-0 w-full h-full backface-hidden bg-gradient-to-b from-white via-slate-50 to-indigo-50/30 rounded-3xl border-2 border-indigo-100 p-6 flex flex-col justify-between shadow-md select-none overflow-hidden">
                  {cardMode === 'en-ko' ? (
                    <>
                      {/* Top Badge & Voice */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200/60">
                          Front • {languageMode === 'ja' ? '일본어 단어' : '영어 단어'}
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speak(currentCard.english);
                          }}
                          className="p-2 rounded-full bg-white text-indigo-600 hover:bg-indigo-100 shadow-xs border border-indigo-100 transition-transform active:scale-95"
                          title="발음 듣기"
                        >
                          <Volume2 className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Main English Display */}
                      <div className="text-center space-y-2 py-2">
                        {currentCard.pos && (
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest bg-slate-200/70 px-2 py-0.5 rounded-md">
                            [{currentCard.pos}]
                          </span>
                        )}
                        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-none text-indigo-950">
                          {currentCard.english}
                        </h2>
                        {languageMode === 'ja' ? (
                          <p className="text-xs font-medium text-indigo-600 tracking-wide">
                            {formatJapanesePhonetic(currentCard.phonetic, currentCard.english)}
                          </p>
                        ) : (
                          currentCard.phonetic && (
                            <p className="text-xs font-medium text-indigo-600 tracking-wide">
                              {currentCard.phonetic}
                            </p>
                          )
                        )}
                      </div>

                      {/* Flip Hint */}
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400 group">
                        <RotateCw className="w-3.5 h-3.5 text-indigo-400 animate-spin-slow" />
                        <span>터치하여 한국어 뜻 보기</span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Top Badge (Ko -> En mode) */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200/60">
                          Front • 한국어 뜻
                        </span>
                        <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
                          <Eye className="w-3.5 h-3.5 text-indigo-500" />
                          <span>뜻 먼저 제시</span>
                        </div>
                      </div>

                      {/* Main Korean Translation */}
                      <div className="text-center space-y-3 py-1">
                        <h2 className="text-2xl sm:text-3xl font-bold text-indigo-950 tracking-tight leading-snug">
                          {currentCard.korean}
                        </h2>
                      </div>

                      {/* Flip Hint */}
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400 group">
                        <RotateCw className="w-3.5 h-3.5 text-indigo-400 animate-spin-slow" />
                        <span>터치하여 {languageMode === 'ja' ? '일본어 단어' : '영어 단어'} 보기</span>
                      </div>
                    </>
                  )}
                </div>

                {/* BACK SIDE */}
                <div className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 bg-gradient-to-b from-indigo-900 via-slate-900 to-indigo-950 text-white rounded-3xl border-2 border-indigo-500/30 p-6 flex flex-col justify-between shadow-xl select-none overflow-hidden">
                  {cardMode === 'en-ko' ? (
                    <>
                      {/* Top Badge */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                          Back • 한국어 뜻
                        </span>
                        <div className="flex items-center gap-1 text-[11px] text-indigo-300">
                          <Eye className="w-3.5 h-3.5" />
                          <span>뜻 확인됨</span>
                        </div>
                      </div>

                      {/* Main Korean Translation */}
                      <div className="text-center space-y-2 py-1">
                        <p className="text-sm sm:text-base font-bold text-white tracking-wide">
                          {currentCard.english}
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-bold text-amber-300 tracking-tight leading-snug">
                          {currentCard.korean}
                        </h3>

                        {currentCard.exampleEn && (
                          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-left space-y-1 border border-white/10">
                            <p className="text-xs text-indigo-100 font-medium line-clamp-2">
                              "{currentCard.exampleEn}"
                            </p>
                            <p className="text-[11px] text-slate-300 line-clamp-2">
                              {currentCard.exampleKo}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Flip Hint */}
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-300/80">
                        <RotateCw className="w-3.5 h-3.5 animate-spin-slow" />
                        <span>터치하여 앞면({languageMode === 'ja' ? '일본어 단어' : '영어 단어'}) 보기</span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Top Badge & Voice */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                          Back • {languageMode === 'ja' ? '일본어 단어' : '영어 단어'}
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speak(currentCard.english);
                          }}
                          className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-indigo-200 shadow-xs border border-white/20 transition-transform active:scale-95"
                          title="발음 듣기"
                        >
                          <Volume2 className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Main English Display */}
                      <div className="text-center space-y-2 py-2">
                        {currentCard.pos && (
                          <span className="text-xs font-bold text-amber-300/90 uppercase tracking-widest bg-white/10 px-2 py-0.5 rounded-md border border-amber-300/20">
                            [{currentCard.pos}]
                          </span>
                        )}
                        <h3 className="text-3xl sm:text-4xl font-extrabold text-amber-300 tracking-tight leading-none">
                          {currentCard.english}
                        </h3>
                        {languageMode === 'ja' ? (
                          <p className="text-xs font-medium text-indigo-300 tracking-wide">
                            {formatJapanesePhonetic(currentCard.phonetic, currentCard.english)}
                          </p>
                        ) : (
                          currentCard.phonetic && (
                            <p className="text-xs font-medium text-indigo-300 tracking-wide">
                              {currentCard.phonetic}
                            </p>
                          )
                        )}

                        {currentCard.exampleEn && (
                          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-left space-y-1 border border-white/10 mt-2">
                            <p className="text-xs text-indigo-100 font-medium line-clamp-2">
                              "{currentCard.exampleEn}"
                            </p>
                            {currentCard.exampleKo && (
                              <p className="text-[11px] text-slate-300 line-clamp-2">
                                {currentCard.exampleKo}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Flip Hint */}
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-300/80">
                        <RotateCw className="w-3.5 h-3.5 animate-spin-slow" />
                        <span>터치하여 앞면(한국어 뜻) 보기</span>
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation Controls (Prev / Hard / Easy) */}
      {!showCompletionMenu && (
        <div className="flex items-center justify-between gap-2.5 pt-2">
          {/* 이전 카드 */}
          <button
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className={`py-3 px-3.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-1 transition-all border shadow-xs ${
              currentIndex === 0
                ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 active:scale-95'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>이전 카드</span>
          </button>

          {/* 어려워요 */}
          <button
            onClick={() => handleStatusUpdate('hard')}
            className={`flex-1 py-3 px-3 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 border ${
              currentCard.status === 'hard'
                ? 'bg-rose-600 text-white border-rose-500 shadow-rose-200'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <XCircle className="w-4 h-4 text-rose-500 group-hover:text-rose-600" />
            <span>어려워요</span>
          </button>

          {/* 알고 있어요 */}
          <button
            onClick={() => handleStatusUpdate('easy')}
            className={`flex-1 py-3 px-3 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 border ${
              currentCard.status === 'easy'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle className="w-4 h-4 text-emerald-500" />
            <span>알고 있어요</span>
          </button>
        </div>
      )}
    </div>
  );
};

