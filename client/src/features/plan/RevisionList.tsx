import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { REVIEW_INTERVALS_DAYS } from '@shared/constants';
import { useApp } from '@/context/AppContext';
import { formatFriendlyDate } from '@/lib/dates';
import { getActiveReviews } from '@/lib/stats';

export function RevisionList({ compact = false }: { compact?: boolean }) {
  const { data, today, addReview, markReviewDone, deleteReview } = useApp();
  const [topic, setTopic] = useState('');

  const active = getActiveReviews(data.reviews);
  const items = compact ? active.filter((r) => r.dueDate <= today) : active;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    addReview(topic);
    setTopic('');
  };

  return (
    <section className="card-surface p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#1F2A24]">
            {compact ? 'Due revisions' : 'Spaced Repetition'}
          </h2>
          <p className="text-sm text-[#5F6B63]">
            {compact
              ? 'Topics ready for a quick memory check today'
              : 'Reviews repeat after 1, 3, 7, 14, and 30 days.'}
          </p>
        </div>
        <span className="text-sm font-bold text-[#227A52] tabular-nums shrink-0">
          {items.length}
        </span>
      </div>

      {!compact ? (
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 mb-4">
          <label htmlFor="revision-topic-input" className="sr-only">
            Topic to review
          </label>
          <input
            id="revision-topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={120}
            placeholder="Add a topic (e.g. Cellular respiration)"
            className="flex-1 min-h-[44px] rounded-xl border border-[#D8E1DA] bg-[#FAFBF7] px-3.5 text-sm text-[#1F2A24] placeholder:text-[#89958D]"
          />
          <button
            type="submit"
            disabled={!topic.trim()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#227A52] text-white text-sm font-bold hover:bg-[#1B6443] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add topic</span>
          </button>
        </form>
      ) : null}

      {items.length === 0 ? (
        <p className="text-sm text-[#5F6B63] py-3">
          {compact
            ? 'Nothing due right now. Add topics in Guide whenever you learn something worth keeping.'
            : 'No topics scheduled yet. Add a concept above to start building long-term memory.'}
        </p>
      ) : (
        <ul className="divide-y divide-[#E9EFEA]">
          {items.map((item) => {
            const isDue = item.dueDate <= today;
            const stageInterval = REVIEW_INTERVALS_DAYS[item.stage] ?? 30;
            return (
              <li
                key={item.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1F2A24] truncate">
                    {item.topic}
                  </p>
                  <p className="text-xs text-[#5F6B63] mt-0.5 tabular-nums">
                    Stage {item.stage + 1} / 5 ({stageInterval}d) ·{' '}
                    <span className={isDue ? 'font-bold text-[#B36B00]' : ''}>
                      {isDue ? 'Due now' : formatFriendlyDate(item.dueDate, today)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => markReviewDone(item.id)}
                    aria-label={`Mark "${item.topic}" as reviewed`}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#E6F4EC] text-[#227A52] text-xs font-bold hover:bg-[#d7ecdf] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Reviewed</span>
                  </button>
                  {!compact ? (
                    <button
                      type="button"
                      onClick={() => deleteReview(item.id)}
                      aria-label={`Delete "${item.topic}"`}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#5F6B63] hover:bg-[#F3ECEA] hover:text-[#B43D2C] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
