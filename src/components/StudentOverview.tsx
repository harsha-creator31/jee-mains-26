import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Sparkles } from 'lucide-react';
import { QuizAttempt, Subject, SyllabusUnit, TopicMastery, UserAccount } from '../types';
import { ActiveTab } from './PortalLayout';

interface StudentOverviewProps {
  currentUser: UserAccount;
  syllabus: SyllabusUnit[];
  masteryMap: Record<string, TopicMastery>;
  quizHistory: QuizAttempt[];
  onNavigate: (tab: ActiveTab) => void;
  onStartUnitQuiz: (unit: SyllabusUnit) => void;
  onUpdateGoals: (goals: { targetExam: string; targetScore: number; dailyHours: number }) => void;
}

export function StudentOverview({
  currentUser,
  syllabus,
  masteryMap,
  quizHistory,
  onNavigate,
  onStartUnitQuiz,
  onUpdateGoals,
}: StudentOverviewProps) {
  const [editingGoals, setEditingGoals] = useState(false);
  const [targetExam, setTargetExam] = useState(currentUser.targetExam || 'JEE Main 2027 Session 1');
  const [targetScore, setTargetScore] = useState(currentUser.targetScore || 245);
  const [dailyHours, setDailyHours] = useState(currentUser.dailyHours || 7);

  const allTopics = syllabus.flatMap((u) => u.topics);
  const masteredCount = allTopics.filter((t) => masteryMap[t.id] === 'mastered').length;
  const completedCount = allTopics.filter((t) => masteryMap[t.id] === 'completed').length;
  const inProgressCount = allTopics.filter((t) => masteryMap[t.id] === 'in_progress').length;
  const doneCount = masteredCount + completedCount;
  const overallPercent = allTopics.length
    ? Math.round(
        ((masteredCount + completedCount * 0.85 + inProgressCount * 0.4) / allTopics.length) * 100
      )
    : 0;

  const avgQuizAccuracy = quizHistory.length
    ? Math.round(quizHistory.reduce((acc, q) => acc + q.accuracy, 0) / quizHistory.length)
    : 0;

  const subjectStats = (['Physics', 'Chemistry', 'Mathematics'] as Subject[]).map((subject) => {
    const units = syllabus.filter((u) => u.subject === subject);
    const topics = units.flatMap((u) => u.topics);
    const mastered = topics.filter((t) => masteryMap[t.id] === 'mastered').length;
    const completed = topics.filter((t) => masteryMap[t.id] === 'completed').length;
    const inProgress = topics.filter((t) => masteryMap[t.id] === 'in_progress').length;
    const done = mastered + completed;
    const pct = topics.length ? Math.round((done / topics.length) * 100) : 0;
    return {
      subject,
      unitCount: units.length,
      topicCount: topics.length,
      mastered,
      completed,
      done,
      inProgress,
      pct,
    };
  });

  const recommendedUnits = syllabus
    .filter((u) =>
      u.topics.some((t) => {
        const s = masteryMap[t.id] || 'not_started';
        return s !== 'mastered' && s !== 'completed';
      })
    )
    .slice(0, 4);

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGoals({ targetExam, targetScore, dailyHours });
    setEditingGoals(false);
  };

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
            {currentUser.targetExam || 'JEE Main 2027 Session 1'} · Target {currentUser.targetScore || 245}/300 ·{' '}
            {currentUser.dailyHours || 7} hrs/day
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Welcome back, {currentUser.name.split(' ')[0]}. Keep your momentum steady.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Track every JEE Main 2027 Paper 1 topic, ask the AI STEM Tutor for step-by-step derivations,
            and test yourself with adaptive mock quizzes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tutor')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask AI Tutor</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Practice Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => setEditingGoals((v) => !v)}
            className="px-3 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
          >
            {editingGoals ? 'Close Goals' : 'Edit Targets'}
          </button>
        </div>
      </section>

      {editingGoals && (
        <form
          onSubmit={handleSaveGoals}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Exam Window
            </label>
            <input
              type="text"
              value={targetExam}
              onChange={(e) => setTargetExam(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Score (out of 300)
            </label>
            <input
              type="number"
              min={90}
              max={300}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Daily Study Hours
            </label>
            <input
              type="number"
              min={1}
              max={16}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Save Targets
          </button>
        </form>
      )}

      {/* 4-Column Metric Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Syllabus Readiness
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {overallPercent}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {masteredCount} mastered · {completedCount} completed · {inProgressCount} studying
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Topics Covered
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {doneCount} / {allTopics.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Completed or mastered across {syllabus.length} units
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Quiz Accuracy
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {quizHistory.length ? `${avgQuizAccuracy}%` : '—'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {quizHistory.length} practice sessions completed
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Weekly Study Budget
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {(currentUser.dailyHours || 7) * 7} hrs
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Balanced across PCM blocks
          </div>
        </div>
      </section>

      {/* Subject Breakdown + Recommended Next Units */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Subject Mastery
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('syllabus')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Open Syllabus</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-5">
            {subjectStats.map((s) => (
              <div key={s.subject} className="space-y-2">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {s.subject}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {s.done}/{s.topicCount} done ({s.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-200"
                    style={{ width: `${s.pct}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {s.mastered} mastered · {s.completed} completed · {s.inProgress} studying
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Priority Next Units
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              High-yield incomplete chapters
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recommendedUnits.map((unit) => {
              const mastered = unit.topics.filter((t) => masteryMap[t.id] === 'mastered').length;
              const completed = unit.topics.filter((t) => masteryMap[t.id] === 'completed').length;
              const done = mastered + completed;
              return (
                <div
                  key={unit.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {unit.subject} · {unit.classLevel} · {unit.weightage} · {done}/{unit.topics.length} done ({mastered} mastered)
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {unit.title}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('syllabus')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Study</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartUnitQuiz(unit)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Quiz Unit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Quiz History */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Recent Practice Sessions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            New AI Quiz
          </button>
        </div>
        {quizHistory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No quizzes completed yet. Launch an AI Practice Quiz to benchmark your accuracy.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Subject</th>
                  <th className="py-2.5 pr-4 font-medium">Unit</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Score</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Accuracy</th>
                  <th className="py-2.5 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {quizHistory.slice(0, 6).map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {q.subject}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{q.unitTitle}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {q.score}/{q.total}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {q.accuracy}%
                    </td>
                    <td className="py-3 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                      {q.date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
