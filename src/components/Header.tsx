import React from 'react';
import { ViewStep } from '../types';
import { Sparkles, PlusCircle, Table, CreditCard, RefreshCw, Bookmark, FolderOpen } from 'lucide-react';

interface HeaderProps {
  currentStep: ViewStep;
  onNavigate: (step: ViewStep) => void;
  wordCount: number;
  onResetAll?: () => void;
  onOpenDeckModal?: (tab?: 'list' | 'save' | 'file') => void;
  savedDecksCount?: number;
  activeDeckTitle?: string | null;
}

export const Header: React.FC<HeaderProps> = ({
  currentStep,
  onNavigate,
  wordCount,
  onResetAll,
  onOpenDeckModal,
  savedDecksCount = 0,
  activeDeckTitle,
}) => {
  const steps: { key: ViewStep; label: string; icon: React.ReactNode }[] = [
    { key: 'upload', label: '단어 추가', icon: <PlusCircle className="w-4 h-4" /> },
    { key: 'review', label: '단어 검토', icon: <Table className="w-4 h-4" /> },
    { key: 'flashcards', label: '플래시카드', icon: <CreditCard className="w-4 h-4" /> },
  ];

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      {/* Top Brand Bar */}
      <div className="max-w-xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
        <div 
          onClick={() => onNavigate('upload')}
          className="flex items-center gap-2 cursor-pointer group min-w-0"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-800 leading-tight flex items-center gap-1.5 truncate">
              VocaCard AI
              <span className="text-[9px] uppercase tracking-wider font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200/60 px-1 py-0.2 rounded-full shrink-0">
                Flashcard
              </span>
            </h1>
            {activeDeckTitle ? (
              <p className="text-[10px] text-indigo-600 font-bold truncate flex items-center gap-1">
                <FolderOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeDeckTitle}</span>
              </p>
            ) : (
              <p className="text-[10px] text-slate-500 font-medium truncate">스마트 3D 단어장</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenDeckModal && (
            <button
              onClick={() => onOpenDeckModal('list')}
              className="py-1.5 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold active:scale-95 shadow-2xs"
              title="저장된 단어장 목록 및 보관함 열기"
            >
              <Bookmark className="w-3.5 h-3.5 text-indigo-600" />
              <span>단어장 보관함</span>
              <span className="text-[10px] bg-indigo-600 text-white px-1.5 py-0.2 rounded-full font-extrabold leading-none">
                {savedDecksCount}
              </span>
            </button>
          )}

          {onResetAll && (
            <button
              onClick={onResetAll}
              title="새로 시작하기"
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Step Progress Pills */}
      <div className="max-w-xl mx-auto px-4 pb-2.5">
        <div className="flex items-center justify-between bg-slate-100/80 p-1 rounded-2xl border border-slate-200/60">
          {steps.map((step, idx) => {
            const isActive = currentStep === step.key;
            const isCompleted = 
              (step.key === 'upload' && (currentStep === 'review' || currentStep === 'flashcards' || currentStep === 'summary')) ||
              (step.key === 'review' && (currentStep === 'flashcards' || currentStep === 'summary'));

            return (
              <button
                key={step.key}
                onClick={() => {
                  if (step.key === 'review' && wordCount === 0) return;
                  if (step.key === 'flashcards' && wordCount === 0) return;
                  onNavigate(step.key);
                }}
                disabled={wordCount === 0 && step.key !== 'upload'}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/80'
                    : isCompleted
                    ? 'text-slate-700 hover:bg-white/50'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                <span className={`flex items-center justify-center rounded-full w-5 h-5 text-[10px] ${
                  isActive ? 'bg-indigo-600 text-white' : isCompleted ? 'bg-indigo-100 text-indigo-600 font-bold' : 'bg-slate-200 text-slate-500'
                }`}>
                  {idx + 1}
                </span>
                <span className="truncate">{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
