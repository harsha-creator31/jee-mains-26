import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  FlashcardItem,
  LearningResource,
  Subject,
  SyllabusTopic,
  SyllabusUnit,
  TopicMastery,
} from '../types';
import { base64ToAudioUrl } from '../utils/audio';
import { MathContent } from './MathContent';

interface TopicBrief {
  coreIdea: string;
  keyFormulas: string[];
  commonTrap: string;
  workedExample: {
    question: string;
    solution: string;
  };
}

interface SearchMatchItem {
  unit: SyllabusUnit;
  topic: SyllabusTopic;
  matchedSubConcept?: string;
}

interface SyllabusExplorerProps {
  syllabus: SyllabusUnit[];
  resources: LearningResource[];
  masteryMap: Record<string, TopicMastery>;
  onSetMastery: (topicId: string, mastery: TopicMastery) => void;
  onAskTutorTopic: (unit: SyllabusUnit, topic: SyllabusTopic) => void;
  onQuizUnit: (unit: SyllabusUnit) => void;
}

function extractDomainLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'Academic Resource';
  }
}

export function SyllabusExplorer({
  syllabus,
  resources,
  masteryMap,
  onSetMastery,
  onAskTutorTopic,
  onQuizUnit,
}: SyllabusExplorerProps) {
  const [subjectFilter, setSubjectFilter] = useState<'All' | Subject>('All');
  const [classFilter, setClassFilter] = useState<'All' | 'Class 11' | 'Class 12'>('All');
  const [query, setQuery] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(syllabus[0]?.id || '');
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>(() =>
    syllabus[0]?.id ? { [syllabus[0].id]: true } : {}
  );
  const [focusedTopicId, setFocusedTopicId] = useState<string | null>(null);

  const [briefTopicId, setBriefTopicId] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefCache, setBriefCache] = useState<Record<string, TopicBrief>>({});

  const [audioLoadingTopicId, setAudioLoadingTopicId] = useState<string | null>(null);
  const [topicAudioUrls, setTopicAudioUrls] = useState<Record<string, string>>({});

  const [flashcardsByUnit, setFlashcardsByUnit] = useState<Record<string, FlashcardItem[]>>({});
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [flashcardsLoading, setFlashcardsLoading] = useState(false);
  const [flashcardsError, setFlashcardsError] = useState<string | null>(null);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return syllabus.filter((u) => {
      if (subjectFilter !== 'All' && u.subject !== subjectFilter) return false;
      if (classFilter !== 'All' && u.classLevel !== classFilter) return false;
      if (!q) return true;
      return (
        u.title.toLowerCase().includes(q) ||
        `unit ${u.unitNumber}`.includes(q) ||
        u.topics.some(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.keyConcept.toLowerCase().includes(q) ||
            (t.subConcepts || []).some((sc) => sc.toLowerCase().includes(q))
        )
      );
    });
  }, [syllabus, subjectFilter, classFilter, query]);

  // Live searchable list of matching topics & sub-concepts displayed while typing
  const searchMatches = useMemo<SearchMatchItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matches: SearchMatchItem[] = [];
    for (const unit of syllabus) {
      if (subjectFilter !== 'All' && unit.subject !== subjectFilter) continue;
      if (classFilter !== 'All' && unit.classLevel !== classFilter) continue;
      for (const topic of unit.topics) {
        const matchedSub = (topic.subConcepts || []).find((sc) =>
          sc.toLowerCase().includes(q)
        );
        const unitMatch = unit.title.toLowerCase().includes(q);
        const topicMatch =
          topic.title.toLowerCase().includes(q) ||
          topic.keyConcept.toLowerCase().includes(q) ||
          Boolean(matchedSub);
        if (topicMatch || unitMatch) {
          matches.push({ unit, topic, matchedSubConcept: matchedSub });
        }
      }
    }
    return matches.slice(0, 24);
  }, [syllabus, subjectFilter, classFilter, query]);

  const selectedUnit =
    filteredUnits.find((u) => u.id === selectedUnitId) || filteredUnits[0] || null;

  const approvedResources = selectedUnit
    ? resources.filter((r) => r.unitId === selectedUnit.id && r.status === 'approved')
    : [];

  const handleToggleUnitClick = (unit: SyllabusUnit) => {
    const isSameUnit = selectedUnit?.id === unit.id;
    setSelectedUnitId(unit.id);
    setExpandedUnitIds((prev) => ({
      ...prev,
      [unit.id]: isSameUnit ? !prev[unit.id] : true,
    }));
    setFocusedTopicId(null);
    setBriefTopicId(null);
    setBriefError(null);
    setFlashcardsError(null);
  };

  const handleJumpToSearchItem = (item: SearchMatchItem) => {
    setSelectedUnitId(item.unit.id);
    setExpandedUnitIds((prev) => ({ ...prev, [item.unit.id]: true }));
    setFocusedTopicId(item.topic.id);
    setBriefTopicId(null);
    setBriefError(null);
  };

  const handleLoadBrief = async (unit: SyllabusUnit, topic: SyllabusTopic) => {
    setBriefTopicId(topic.id);
    setBriefError(null);
    if (briefCache[topic.id]) return;

    setBriefLoading(true);
    try {
      const resp = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: unit.subject,
          unitTitle: unit.title,
          topicTitle: topic.title,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to load AI revision brief.');
      }
      setBriefCache((prev) => ({ ...prev, [topic.id]: data as TopicBrief }));
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Failed to load revision brief.');
    } finally {
      setBriefLoading(false);
    }
  };

  const handleSpeakBrief = async (topicId: string, brief: TopicBrief) => {
    if (audioLoadingTopicId === topicId || topicAudioUrls[topicId]) return;
    setAudioLoadingTopicId(topicId);
    try {
      const script = `${brief.coreIdea} Common JEE trap to avoid: ${brief.commonTrap}`;
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: script }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Audio generation failed.');
      const url = base64ToAudioUrl(data.audioBase64, data.mimeType || 'audio/wav');
      setTopicAudioUrls((prev) => ({
        ...prev,
        [topicId]: url,
      }));
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Unable to generate audio.');
    } finally {
      setAudioLoadingTopicId(null);
    }
  };

  const handleLoadFlashcards = async (unit: SyllabusUnit) => {
    setFlashcardsError(null);
    setFlashcardsLoading(true);
    try {
      const resp = await fetch('/api/ai/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: unit.subject, unitTitle: unit.title }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to generate flashcards.');
      setFlashcardsByUnit((prev) => ({ ...prev, [unit.id]: data.cards || [] }));
    } catch (err) {
      setFlashcardsError(err instanceof Error ? err.message : 'Failed to load flashcards.');
    } finally {
      setFlashcardsLoading(false);
    }
  };

  const activeTopic = selectedUnit?.topics.find((t) => t.id === briefTopicId) || null;
  const activeBrief = activeTopic ? briefCache[activeTopic.id] : null;
  const unitFlashcards = selectedUnit ? flashcardsByUnit[selectedUnit.id] || [] : [];

  return (
    <div className="space-y-6">
      {/* Filter Toolbar & Live Search */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubjectFilter(sub)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    subjectFilter === sub
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['All', 'Class 11', 'Class 12'] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    classFilter === cls
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any topic or concept (e.g. Bernoulli, SN1, Bayes)..."
              className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear topic search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Live Matching Topic List while searching */}
        {query.trim() && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Matching Topics & Concepts List ({searchMatches.length})
              </span>
              <span>Click any item to open its chapter concepts</span>
            </div>
            {searchMatches.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No topics or concepts matched "{query.trim()}".
              </div>
            ) : (
              <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60">
                {searchMatches.map((item) => {
                  const st = masteryMap[item.topic.id] || 'not_started';
                  return (
                    <li key={`${item.unit.id}-${item.topic.id}`}>
                      <button
                        type="button"
                        onClick={() => handleJumpToSearchItem(item)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.topic.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.unit.subject} · Unit {item.unit.unitNumber}: {item.unit.title}
                            {item.matchedSubConcept ? ` · Concept: ${item.matchedSubConcept}` : ` · ${item.topic.keyConcept}`}
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 capitalize">
                          {st === 'not_started'
                            ? 'Not Started'
                            : st === 'in_progress'
                              ? 'Studying'
                              : st === 'completed'
                                ? 'Completed'
                                : 'Mastered'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Two-Zone Split Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Expandable Chapters/Units with inline Concept Preview */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[760px] overflow-y-auto">
          {filteredUnits.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No syllabus units match your current filters.
            </div>
          ) : (
            filteredUnits.map((unit) => {
              const selected = selectedUnit?.id === unit.id;
              const isExpanded = Boolean(expandedUnitIds[unit.id]);
              const mastered = unit.topics.filter((t) => masteryMap[t.id] === 'mastered').length;
              const completed = unit.topics.filter((t) => masteryMap[t.id] === 'completed').length;
              const done = mastered + completed;
              return (
                <div
                  key={unit.id}
                  className={selected ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleUnitClick(unit)}
                    aria-expanded={isExpanded}
                    className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {unit.subject} · {unit.classLevel} · {unit.weightage}
                      </span>
                      <span className="font-mono tabular-nums inline-flex items-center gap-1">
                        {done > 0 && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span>
                          {done}/{unit.topics.length} completed
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span
                        className={`text-sm font-semibold ${
                          selected
                            ? 'text-blue-700 dark:text-blue-300'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        Unit {unit.unitNumber}. {unit.title}
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-3.5 pt-1 space-y-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/50">
                      {unit.topics.map((topic) => {
                        const tStatus = masteryMap[topic.id] || 'not_started';
                        const isDone = tStatus === 'completed' || tStatus === 'mastered';
                        return (
                          <button
                            key={topic.id}
                            type="button"
                            onClick={() => {
                              setSelectedUnitId(unit.id);
                              setFocusedTopicId(topic.id);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                              focusedTopicId === topic.id
                                ? 'bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800'
                                : 'hover:bg-white dark:hover:bg-slate-900'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-medium text-slate-800 dark:text-slate-100">
                              <span className="truncate">{topic.title}</span>
                              {isDone && (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                            </div>
                            {topic.subConcepts && topic.subConcepts.length > 0 && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                                {topic.subConcepts.join(' · ')}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right Zone: Topics, Granular Concepts, Revision Briefs, Flashcards & Trusted Resources */}
        <div className="lg:col-span-7 space-y-6">
          {selectedUnit ? (
            <>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Unit {selectedUnit.unitNumber} · {selectedUnit.subject} · {selectedUnit.classLevel} ·{' '}
                      {selectedUnit.weightage}
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 mt-1">
                      {selectedUnit.title}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                      {selectedUnit.topics.filter((t) => masteryMap[t.id] === 'mastered').length} Mastered ·{' '}
                      {selectedUnit.topics.filter((t) => masteryMap[t.id] === 'completed').length} Completed ·{' '}
                      {selectedUnit.topics.filter((t) => masteryMap[t.id] === 'in_progress').length} Studying
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={flashcardsLoading}
                      onClick={() => handleLoadFlashcards(selectedUnit)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      {flashcardsLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Layers className="w-3.5 h-3.5" />
                      )}
                      <span>Quick Flashcards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuizUnit(selectedUnit)}
                      className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      Generate Unit Quiz
                    </button>
                  </div>
                </div>

                <div className="space-y-5">
                  {selectedUnit.topics.map((topic) => {
                    const status = masteryMap[topic.id] || 'not_started';
                    const highlighted = focusedTopicId === topic.id;
                    return (
                      <div
                        key={topic.id}
                        className={`pb-5 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0 space-y-3 rounded-lg transition-colors ${
                          highlighted
                            ? 'p-3.5 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800'
                            : ''
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              {status === 'mastered' && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              {status === 'completed' && (
                                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                              )}
                              {status === 'in_progress' && (
                                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                              )}
                              {status === 'not_started' && (
                                <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {topic.title}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {topic.keyConcept} · Est. {topic.estimatedHours}h study
                            </p>
                          </div>

                          {/* Checkmarks only render on an actually completed/mastered active button */}
                          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0 self-start">
                            {(
                              [
                                { id: 'not_started', label: 'Not Started' },
                                { id: 'in_progress', label: 'Studying' },
                                { id: 'completed', label: 'Completed' },
                                { id: 'mastered', label: 'Mastered' },
                              ] as const
                            ).map((opt) => {
                              const isSelected = status === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => onSetMastery(topic.id, opt.id)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                    isSelected
                                      ? opt.id === 'mastered'
                                        ? 'bg-emerald-600 text-white'
                                        : opt.id === 'completed'
                                          ? 'bg-blue-600 text-white'
                                          : opt.id === 'in_progress'
                                            ? 'bg-amber-600 text-white'
                                            : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                                  }`}
                                >
                                  {isSelected && opt.id === 'mastered' && (
                                    <CheckCircle2 className="w-3 h-3" />
                                  )}
                                  {isSelected && opt.id === 'completed' && (
                                    <Check className="w-3 h-3" />
                                  )}
                                  {isSelected && opt.id === 'in_progress' && (
                                    <Clock className="w-3 h-3" />
                                  )}
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Granular Concepts covered in this Topic */}
                        {topic.subConcepts && topic.subConcepts.length > 0 && (
                          <div className="pl-5 space-y-1.5">
                            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              Concepts in this Topic
                            </div>
                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                              {topic.subConcepts.map((concept) => (
                                <li key={concept} className="flex items-start gap-1.5">
                                  <span aria-hidden="true" className="text-blue-600 dark:text-blue-400 mt-0.5">
                                    •
                                  </span>
                                  <span>{concept}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pl-5">
                          <button
                            type="button"
                            onClick={() => handleLoadBrief(selectedUnit, topic)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>AI Revision Brief</span>
                          </button>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => onAskTutorTopic(selectedUnit, topic)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Ask AI Tutor</span>
                          </button>
                        </div>

                        {briefTopicId === topic.id && (
                          <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                            {briefLoading && !activeBrief ? (
                              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 py-2">
                                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                                <span>Synthesizing JEE formulas and worked example...</span>
                              </div>
                            ) : briefError ? (
                              <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-400">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{briefError}</span>
                              </div>
                            ) : activeBrief ? (
                              <div className="space-y-3 text-xs leading-relaxed">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                                    Core Concept
                                  </div>
                                  <button
                                    type="button"
                                    disabled={audioLoadingTopicId === topic.id}
                                    onClick={() => handleSpeakBrief(topic.id, activeBrief)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                                  >
                                    {audioLoadingTopicId === topic.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Volume2 className="w-3.5 h-3.5" />
                                    )}
                                    <span>Listen</span>
                                  </button>
                                </div>
                                {topicAudioUrls[topic.id] && (
                                  <audio
                                    controls
                                    autoPlay
                                    playsInline
                                    src={topicAudioUrls[topic.id]}
                                    className="w-full h-9"
                                  />
                                )}
                                <div className="text-slate-700 dark:text-slate-300">
                                  <MathContent text={activeBrief.coreIdea} />
                                </div>
                                <div>
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                                    Key Equations
                                  </div>
                                  <ul className="space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                                    {activeBrief.keyFormulas.map((f, idx) => (
                                      <li key={idx} className="flex items-baseline gap-2">
                                        <span aria-hidden="true">•</span>
                                        <MathContent text={f} inline />
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div>
                                  <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1">
                                    Common JEE Trap
                                  </div>
                                  <div className="text-slate-700 dark:text-slate-300">
                                    <MathContent text={activeBrief.commonTrap} />
                                  </div>
                                </div>
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                                    Solved Example
                                  </div>
                                  <div className="text-slate-800 dark:text-slate-200 font-medium">
                                    <MathContent text={activeBrief.workedExample.question} />
                                  </div>
                                  <div className="text-slate-600 dark:text-slate-300 mt-1.5">
                                    <MathContent text={activeBrief.workedExample.solution} />
                                  </div>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Recall Flashcards Deck */}
              {(flashcardsError || unitFlashcards.length > 0) && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                      Active Recall Flashcards
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Click any card to reveal answer
                    </span>
                  </div>
                  {flashcardsError ? (
                    <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-400">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{flashcardsError}</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {unitFlashcards.map((card, idx) => {
                        const key = `${selectedUnit.id}-${idx}`;
                        const flipped = Boolean(flippedCards[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setFlippedCards((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className={`text-left p-4 rounded-xl border transition-colors ${
                              flipped
                                ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                              {flipped ? 'Answer' : `Card ${idx + 1} · Prompt`}
                            </div>
                            <div className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                              <MathContent text={flipped ? card.back : card.front} />
                            </div>
                            {flipped && card.formula && (
                              <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-blue-700 dark:text-blue-400">
                                <MathContent
                                  text={
                                    !card.formula.includes('$') && card.formula.includes('\\')
                                      ? `$${card.formula}$`
                                      : card.formula
                                  }
                                  inline
                                />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Verified Learning Resources Section */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                    Trusted Academic Resources
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {approvedResources.length} verified links
                  </span>
                </div>

                {approvedResources.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No approved external links mapped to this unit yet. Teachers can submit resources
                    from the Teacher portal.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {approvedResources.map((res) => {
                      const domain = extractDomainLabel(res.url);
                      return (
                        <div
                          key={res.id}
                          className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                {domain}
                              </span>
                              <span>·</span>
                              <span>{res.kind}</span>
                              <span>·</span>
                              <span>By {res.submittedBy}</span>
                            </div>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {res.title}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {res.description}
                            </p>
                          </div>
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
