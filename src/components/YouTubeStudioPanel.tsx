import React, { useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ExternalLink,
  Loader2,
  Play,
  Search,
  Youtube,
} from 'lucide-react';
import { ResourceKind, Subject, SyllabusUnit, YouTubeVideoResult } from '../types';

interface YouTubeStudioPanelProps {
  syllabus: SyllabusUnit[];
  canSaveResource: boolean;
  onSaveToResources: (input: {
    unitId: string;
    subject: Subject;
    title: string;
    url: string;
    kind: ResourceKind;
    description: string;
  }) => Promise<void>;
}

export function YouTubeStudioPanel({
  syllabus,
  canSaveResource,
  onSaveToResources,
}: YouTubeStudioPanelProps) {
  const [subject, setSubject] = useState<Subject | ''>('');
  const [unitId, setUnitId] = useState('');
  const [query, setQuery] = useState('');
  const [videos, setVideos] = useState<YouTubeVideoResult[]>([]);
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const subjectUnits = subject ? syllabus.filter((u) => u.subject === subject) : [];
  const selectedUnit = subjectUnits.find((u) => u.id === unitId) || null;

  const runSearch = async (searchText?: string, subjectOverride?: Subject | '') => {
    const activeSubject = subjectOverride ?? subject;
    const q = (searchText ?? query).trim() || (selectedUnit ? `${selectedUnit.title} JEE Main` : '');
    if (!q) {
      setError('Please select a subject and chapter name or enter a topic to search.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/youtube/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, subject: activeSubject || undefined }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to search YouTube lectures.');
      const list = (data.videos || []) as YouTubeVideoResult[];
      setVideos(list);
      if (list.length > 0) setActiveVideo(list[0]);
      else setError('No playable YouTube lectures matched that query. Try another chapter or keyword.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search YouTube.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (vid: YouTubeVideoResult) => {
    const unit = selectedUnit || subjectUnits[0] || syllabus[0];
    await onSaveToResources({
      unitId: unit.id,
      subject: (subject || unit.subject) as Subject,
      title: vid.title,
      url: vid.url,
      kind: 'Video Lecture',
      description: `YouTube lecture by ${vid.channelTitle} mapped to ${unit.title}.`,
    });
    setSavedIds((prev) => ({ ...prev, [vid.videoId]: true }));
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            YouTube Lecture Discovery
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Find and watch verified JEE Main Physics, Chemistry, and Mathematics video lectures without leaving your study workspace.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <select
            aria-label="Select Subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value as Subject | '');
              setUnitId('');
            }}
            className="sm:col-span-3 px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="">Select Subject</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
          </select>

          <select
            aria-label="Select Chapter Name"
            disabled={!subject}
            value={unitId}
            onChange={(e) => {
              const nextId = e.target.value;
              setUnitId(nextId);
              const chosen = subjectUnits.find((u) => u.id === nextId);
              if (chosen) {
                setQuery(`${chosen.title} JEE Main`);
              }
            }}
            className="sm:col-span-4 px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
          >
            <option value="">Select Chapter Name</option>
            {subjectUnits.map((u) => (
              <option key={u.id} value={u.id}>
                Unit {u.unitNumber}: {u.title}
              </option>
            ))}
          </select>

          <div className="relative sm:col-span-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Or type any topic..."
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Youtube className="w-4 h-4" />}
            <span>{loading ? 'Searching...' : 'Search'}</span>
          </button>
        </form>

        {subjectUnits.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Chapters in {subject}:</span>
            {subjectUnits.slice(0, 4).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setUnitId(u.id);
                  setQuery(`${u.title} JEE Main`);
                  runSearch(`${u.title} JEE Main`, subject);
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {u.title}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {videos.length > 0 && (() => {
        const highDemandVideos = videos.filter((v) => v.isHighDemand);
        const remainingVideos = videos.filter((v) => !v.isHighDemand);

        const renderQueueRow = (vid: YouTubeVideoResult) => {
          const isSelected = activeVideo?.videoId === vid.videoId;
          const metaParts = [vid.channelTitle, vid.viewsLabel, vid.durationLabel].filter(Boolean);
          return (
            <button
              key={vid.videoId}
              type="button"
              onClick={() => setActiveVideo(vid)}
              className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors ${
                isSelected
                  ? 'bg-blue-50/70 dark:bg-blue-950/40'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="relative w-28 aspect-video rounded-md overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                <img
                  src={vid.thumbnailUrl}
                  alt={vid.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-slate-950/20 flex items-center justify-center">
                  <Play className="w-4 h-4 text-white fill-white" />
                </div>
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {metaParts.join(' · ')}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                  {vid.title}
                </div>
              </div>
            </button>
          );
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Embedded Player */}
            <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {activeVideo && (
                <>
                  <div className="aspect-video bg-slate-950">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.videoId}`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {[
                          activeVideo.channelTitle,
                          activeVideo.viewsLabel,
                          activeVideo.durationLabel,
                          subject || undefined,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                        {activeVideo.title}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {canSaveResource && (
                        <button
                          type="button"
                          onClick={() => handleSave(activeVideo)}
                          disabled={savedIds[activeVideo.videoId]}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                        >
                          {savedIds[activeVideo.videoId] ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              <span>Save to Syllabus</span>
                            </>
                          )}
                        </button>
                      )}
                      <a
                        href={activeVideo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <span>Watch on YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Playlist Queue: Most Visited & High-Demand First, Then Remaining */}
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-h-[600px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {highDemandVideos.length > 0 && (
                <>
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-400">
                    <span>Most Visited & High-Demand Channels</span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {highDemandVideos.length}
                    </span>
                  </div>
                  {highDemandVideos.map(renderQueueRow)}
                </>
              )}

              {remainingVideos.length > 0 && (
                <>
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>Remaining Classes</span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {remainingVideos.length}
                    </span>
                  </div>
                  {remainingVideos.map(renderQueueRow)}
                </>
              )}
            </section>
          </div>
        );
      })()}
    </div>
  );
}
