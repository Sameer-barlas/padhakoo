import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { TECHNIQUE_MAP, TECHNIQUES } from '@shared/constants';
import type { TechniqueId } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { RevisionList } from '@/features/plan/RevisionList';

interface QuizAnswers {
  energy: 'low' | 'steady' | 'high' | null;
  goal: 'memorize' | 'understand' | 'finish' | null;
  duration: 'short' | 'medium' | 'long' | null;
}

function recommendTechnique(a: QuizAnswers): { id: TechniqueId; reason: string } {
  if (a.goal === 'memorize') {
    return {
      id: 'recall',
      reason: 'Active Recall trains your brain to pull answers from memory — ideal for exams.',
    };
  }
  if (a.goal === 'understand') {
    return {
      id: 'feynman',
      reason: 'Feynman helps you explain hard ideas simply so real understanding clicks.',
    };
  }
  if (a.energy === 'low') {
    return {
      id: 'easy',
      reason: 'Easy Start lowers the barrier to just 15 minutes so getting started feels light.',
    };
  }
  if (a.duration === 'long' && a.energy === 'high') {
    return {
      id: 'deep',
      reason: 'Deep Work gives you 90 quiet minutes for coding, projects, or tough problems.',
    };
  }
  if (a.duration === 'long') {
    return {
      id: '52-17',
      reason: '52/17 pairs long reading or assignments with a full 17-minute recovery break.',
    };
  }
  if (a.energy === 'high' && a.duration === 'medium') {
    return {
      id: 'flowtime',
      reason: 'Flowtime lets you ride your focus without an alarm interrupting good momentum.',
    };
  }
  return {
    id: 'pomodoro',
    reason: 'Pomodoro is a balanced 25/5 rhythm that works well for almost any study session.',
  };
}

export function GuidePage() {
  const navigate = useNavigate();
  const { selectTechnique } = useApp();
  const [answers, setAnswers] = useState<QuizAnswers>({
    energy: null,
    goal: null,
    duration: null,
  });

  const complete = Boolean(answers.energy && answers.goal && answers.duration);
  const rec = complete ? recommendTechnique(answers) : null;
  const recTech = rec ? TECHNIQUE_MAP[rec.id] : null;

  const handleUseTimer = (id: TechniqueId) => {
    selectTechnique(id);
    navigate('/timer');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1F2A24]">
          Study Guide
        </h1>
        <p className="mt-1 text-sm md:text-[15px] text-[#5F6B63]">
          Pick a method that fits your energy and subject right now.
        </p>
      </div>

      {/* 3-Question Picker */}
      <section className="card-surface p-5 md:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-extrabold text-[#1F2A24]">
            Which method should I use?
          </h2>
          {complete || answers.energy || answers.goal || answers.duration ? (
            <button
              type="button"
              onClick={() => setAnswers({ energy: null, goal: null, duration: null })}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5F6B63] hover:text-[#227A52] cursor-pointer min-h-[36px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start over</span>
            </button>
          ) : null}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-bold text-[#1F2A24] mb-2">1. How is your focus right now?</p>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'low', label: 'Very low / procrastinating' },
                { id: 'steady', label: 'Steady' },
                { id: 'high', label: 'Sharp & energized' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, energy: opt.id }))}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    answers.energy === opt.id
                      ? 'bg-[#227A52] text-white'
                      : 'bg-[#FAFBF7] text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-[#1F2A24] mb-2">2. What is your main goal?</p>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'memorize', label: 'Memorize for exams' },
                { id: 'understand', label: 'Understand a tricky concept' },
                { id: 'finish', label: 'Read or finish work' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, goal: opt.id }))}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    answers.goal === opt.id
                      ? 'bg-[#227A52] text-white'
                      : 'bg-[#FAFBF7] text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-[#1F2A24] mb-2">3. How long do you want to sit?</p>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'short', label: '15–25 minutes' },
                { id: 'medium', label: '30–45 minutes' },
                { id: 'long', label: '50+ minutes' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, duration: opt.id }))}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    answers.duration === opt.id
                      ? 'bg-[#227A52] text-white'
                      : 'bg-[#FAFBF7] text-[#5F6B63] border border-[#E6ECE7] hover:text-[#1F2A24]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {rec && recTech ? (
          <div className="mt-5 rounded-2xl bg-[#E6F4EC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#227A52]">Best match</p>
              <p className="text-base font-extrabold text-[#1F2A24] mt-0.5">
                {recTech.name} ({recTech.shortLabel})
              </p>
              <p className="text-sm text-[#3E5247] mt-0.5">{rec.reason}</p>
            </div>
            <button
              type="button"
              onClick={() => handleUseTimer(recTech.id)}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Use this timer</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </section>

      {/* Method Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TECHNIQUES.map((tech) => (
          <article key={tech.id} className="card-surface p-5 md:p-6 flex flex-col">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg font-extrabold text-[#1F2A24]">{tech.name}</h3>
              <span className="text-sm font-bold text-[#227A52] tabular-nums whitespace-nowrap">
                {tech.shortLabel}
              </span>
            </div>

            <p className="mt-1.5 text-sm text-[#5F6B63]">
              <strong className="text-[#1F2A24]">Best for:</strong> {tech.bestFor}
            </p>
            <p className="mt-1 text-sm text-[#5F6B63]">
              <strong className="text-[#1F2A24]">Subjects:</strong> {tech.subjects}
            </p>

            <ol className="mt-4 space-y-2 text-sm text-[#1F2A24] list-decimal list-inside leading-relaxed flex-1">
              {tech.steps.map((step, i) => (
                <li key={i} className="text-[#3C4A41]">
                  {step}
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => handleUseTimer(tech.id)}
              className="mt-5 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6F4EC] text-[#227A52] text-sm font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer"
            >
              <span>Use this timer</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </article>
        ))}
      </section>

      {/* Spaced Repetition Guide + Manager */}
      <RevisionList />
    </div>
  );
}
