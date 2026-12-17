import { useState } from 'react';
import { AlertCircle, Calendar, CalendarDays, Loader2 } from 'lucide-react';
import { StudySprintPlan, Subject, SyllabusUnit, TopicMastery, UserAccount } from '../types';

interface StudyPlannerPanelProps {
  currentUser: UserAccount;
  syllabus: SyllabusUnit[];
  masteryMap: Record<string, TopicMastery>;
  studyPlan: StudySprintPlan | null;
  onSavePlan: (plan: StudySprintPlan) => void;
  onOpenCalendar?: () => void;
}

export function StudyPlannerPanel({
  currentUser,
  syllabus,
  masteryMap,
  studyPlan,
  onSavePlan,
  onOpenCalendar,
}: StudyPlannerPanelProps) {
  const [dailyHours, setDailyHours] = useState(currentUser.dailyHours || 6);
  const [targetScore, setTargetScore] = useState(currentUser.targetScore || 240);
  const [focusSubjects, setFocusSubjects] = useState<Subject[]>([
    'Physics',
    'Chemistry',
    'Mathematics',
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSubject = (sub: Subject) => {
    setFocusSubjects((prev) =>
      prev.includes(sub)
        ? prev.length > 1
          ? prev.filter((s) => s !== sub)
          : prev
        : [...prev, sub]
    );
  };

  const pendingUnits = syllabus
    .filter(
      (u) =>
        focusSubjects.includes(u.subject) &&
        u.topics.some((t) => {
          const s = masteryMap[t.id] || 'not_started';
          return s !== 'mastered' && s !== 'completed';
        })
    )
    .map((u) => `${u.subject}: ${u.title}`);

  const handleGeneratePlan = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetExam: currentUser.targetExam || 'JEE Main 2027 Session 1',
          dailyHours,
          targetScore,
          focusSubjects,
          pendingUnits,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to build study sprint plan.');
      }
      onSavePlan({
        strategySummary: data.strategySummary || '',
        days: Array.isArray(data.days) ? data.days : [],
        generatedAt: new Date().toISOString().slice(0, 10),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study plan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            AI 7-Day Study Sprint Planner
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Automatically prioritizes your {pendingUnits.length} incomplete syllabus units across
            concept blocks, PYQ drills, and active recall.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Daily Study Hours ({dailyHours} hrs/day)
            </label>
            <input
              type="range"
              min={2}
              max={14}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Score (out of 300)
            </label>
            <input
              type="number"
              min={100}
              max={300}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Focus Subjects
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['Physics', 'Chemistry', 'Mathematics'] as Subject[]).map((sub) => {
                const active = focusSubjects.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => toggleSubject(sub)}
                    className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={handleGeneratePlan}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CalendarDays className="w-4 h-4" />
            )}
            <span>{loading ? 'Building Schedule...' : 'Generate 7-Day Sprint'}</span>
          </button>
        </div>
      </section>

      {studyPlan && studyPlan.days.length > 0 && (
        <section className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                Sprint Strategy · Generated {studyPlan.generatedAt}
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {studyPlan.strategySummary}
              </p>
            </div>
            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                <span>Schedule in Calendar</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {studyPlan.days.map((day, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    {day.dayLabel}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {day.theme}
                  </div>
                </div>
                <div className="space-y-2.5">
                  {day.blocks.map((b, bIdx) => (
                    <div key={bIdx} className="text-xs leading-relaxed">
                      <div className="flex items-center justify-between font-medium text-slate-800 dark:text-slate-200">
                        <span>{b.subject}</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {b.durationHours}h
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{b.task}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
