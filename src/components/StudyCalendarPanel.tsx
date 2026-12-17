import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Circle,
  Download,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CalendarEvent, StudySprintPlan, Subject } from '../types';

interface StudyCalendarPanelProps {
  events: CalendarEvent[];
  studyPlan: StudySprintPlan | null;
  onAddEvent: (input: Omit<CalendarEvent, 'id' | 'completed'>) => Promise<void>;
  onToggleEvent: (id: string, completed: boolean) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onImportSprint: (startDate?: string) => Promise<void>;
  onGoToPlanner: () => void;
}

export function StudyCalendarPanel({
  events,
  studyPlan,
  onAddEvent,
  onToggleEvent,
  onDeleteEvent,
  onImportSprint,
  onGoToPlanner,
}: StudyCalendarPanelProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<CalendarEvent['subject'] | ''>('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('17:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState('');
  const [filterSubject, setFilterSubject] = useState<'All' | CalendarEvent['subject']>('All');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleEvents = events.filter((ev) =>
    filterSubject === 'All' ? true : ev.subject === filterSubject
  );

  const completedCount = events.filter((e) => e.completed).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject) return;
    setBusy(true);
    setError(null);
    try {
      await onAddEvent({
        title,
        subject,
        date,
        startTime,
        durationMinutes,
        notes,
      });
      setTitle('');
      setNotes('');
      setSubject('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save calendar session.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportSprint = async () => {
    setBusy(true);
    setError(null);
    try {
      await onImportSprint(todayStr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import sprint.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Study Schedule & Session Calendar
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {events.length} scheduled sessions · {completedCount} completed · Export to Google, Apple, or Outlook Calendar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {studyPlan ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleImportSprint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Import AI Sprint</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToPlanner}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Build AI Sprint First</span>
            </button>
          )}

          <a
            href="/api/calendar/export.ics"
            download="jeeverse-study-schedule.ics"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .ICS Calendar</span>
          </a>
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Session Form */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Schedule Study Session
          </h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Session Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Electrostatics Gauss Law Numericals"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Subject
                </label>
                <select
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as CalendarEvent['subject'] | '')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Select Subject
                  </option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Mock Test">Mock Test</option>
                  <option value="Revision">Revision</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Duration (mins)
                </label>
                <input
                  type="number"
                  min={15}
                  max={360}
                  step={15}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Start Time
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Chapters, PYQ years, or formula sheet reminders..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add to Calendar</span>
            </button>
          </form>
        </section>

        {/* Upcoming Sessions Agenda */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Upcoming Agenda
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Mock Test', 'Revision'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterSubject(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filterSubject === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No study sessions scheduled for this filter yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onToggleEvent(ev.id, !ev.completed)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    {ev.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {ev.date} · {ev.startTime} · {ev.durationMinutes} min · {ev.subject}
                      </div>
                      <div
                        className={`text-sm font-medium ${
                          ev.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {ev.title}
                      </div>
                      {ev.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">{ev.notes}</p>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    aria-label={`Remove ${ev.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
