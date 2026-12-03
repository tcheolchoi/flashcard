import React from 'react';
import { WordItem, LanguageMode } from '../types';
import { Trophy, RefreshCw, Sparkles, CheckCircle2, XCircle, ArrowLeft, Volume2, RotateCcw, Bookmark, Save } from 'lucide-react';

interface SummaryStepProps {
  languageMode?: LanguageMode;
  words: WordItem[];
  onRestartDeck: (mode?: 'all' | 'wrong') => void;
  onNewDeck: () => void;
  onOpenDeckModal?: (tab?: 'list' | 'save' | 'file') => void;
}

export const SummaryStep: React.FC<SummaryStepProps> = ({ words, onRestartDeck, onNewDeck, onOpenDeckModal }) => {
  const easyWords = words.filter((w) => w.status === 'easy');
  const hardWords = words.filter((w) => w.status === 'hard' || !w.status || w.status === 'unlearned');
  const total = words.length;
  const scorePercent = total > 0 ? Math.round((easyWords.length / total) * 100) : 0;

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6 animate-fadeIn">
      {/* Trophy Badge Banner */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-800 to-purple-900 text-white rounded-3xl p-6 text-center space-y-4 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />
        <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-300 border border-amber-300/40 flex items-center justify-center mx-auto shadow-inner">
          <Trophy className="w-9 h-9" />
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">학습을 완료했습니다! 🎉</h2>
          <p className="text-xs text-indigo-200">
            총 {total}개 단어 중 <span className="font-bold text-amber-300">{easyWords.length}개</span> 완벽 숙지
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 max-w-xs mx-auto flex items-center justify-around border border-white/10">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-indigo-200 font-semibold">정답률</p>
            <p className="text-xl font-extrabold text-amber-300">{scorePercent}%</p>
          </div>
          <div className="h-8 w-px bg-white/20" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-indigo-200 font-semibold">복습 필요</p>
            <p className="text-xl font-extrabold text-rose-300">{hardWords.length}개</p>
          </div>
        </div>
      </div>

      {/* Word Review Breakdown Lists */}
      <div className="space-y-4">
        {/* Easy Words */}
        {easyWords.length > 0 && (
          <div className="bg-white rounded-2xl p-4 border border-emerald-100 shadow-2xs space-y-2">
            <h4 className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              잘 알고 있는 단어 ({easyWords.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {easyWords.map((w) => (
                <button
                  key={w.id}
                  onClick={() => speak(w.english)}
                  className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-800 text-xs px-2.5 py-1 rounded-xl flex items-center gap-1 transition-colors"
                >
                  <span className="font-bold">{w.english}</span>
                  <span className="text-[11px] text-emerald-600">({w.korean})</span>
                  <Volume2 className="w-3 h-3 text-emerald-500" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Hard Words */}
        {hardWords.length > 0 && (
          <div className="bg-white rounded-2xl p-4 border border-rose-100 shadow-2xs space-y-2">
            <h4 className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-rose-500" />
              복습이 필요한 단어 ({hardWords.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {hardWords.map((w) => (
                <button
                  key={w.id}
                  onClick={() => speak(w.english)}
                  className="bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-800 text-xs px-2.5 py-1 rounded-xl flex items-center gap-1 transition-colors"
                >
                  <span className="font-bold">{w.english}</span>
                  <span className="text-[11px] text-rose-600">({w.korean})</span>
                  <Volume2 className="w-3 h-3 text-rose-500" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="space-y-2.5 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {hardWords.length > 0 && (
            <button
              onClick={() => onRestartDeck('wrong')}
              className="w-full py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-700 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-98"
            >
              <RotateCcw className="w-4 h-4 text-rose-500" />
              <span>틀린 카드 복습하기 ({hardWords.length}개)</span>
            </button>
          )}

          <button
            onClick={() => onRestartDeck('all')}
            className={`w-full py-3 px-4 rounded-2xl bg-white border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-98 ${
              hardWords.length === 0 ? 'sm:col-span-2' : ''
            }`}
          >
            <RefreshCw className="w-4 h-4 text-indigo-600" />
            <span>전체 카드 복습하기 ({total}개)</span>
          </button>
        </div>

        {onOpenDeckModal && total > 0 && (
          <button
            onClick={() => onOpenDeckModal('save')}
            className="w-full py-3 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-98"
          >
            <Bookmark className="w-4 h-4 text-emerald-600" />
            <span>이 단어장 보관함에 저장하기</span>
          </button>
        )}

        <button
          onClick={onNewDeck}
          className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-200 transition-all active:scale-98"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>새 이미지 업로드하기</span>
        </button>
      </div>
    </div>
  );
};
