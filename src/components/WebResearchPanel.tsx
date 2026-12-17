import React, { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { GroundedSource } from '../types';
import { base64ToAudioUrl } from '../utils/audio';
import { MathContent } from './MathContent';

export function WebResearchPanel() {
  const [query, setQuery] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sampleQueries = [
    'Latest NTA JEE Main 2027 Paper 1 exam pattern, marking scheme, and syllabus updates',
    'High-weightage Physics chapters in JEE Main over the last 5 years',
    'Compare NCERT inorganic chemistry p-block exceptions commonly tested in JEE Main',
  ];

  const runSearch = async (textOverride?: string) => {
    const q = (textOverride ?? query).trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    setNote(null);
    setAudioUrl(null);
    try {
      const resp = await fetch('/api/google/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, referenceUrl: referenceUrl.trim() || undefined }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Web research query failed.');
      setAnswer(data.answer || '');
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setNote(data.note || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach web search.');
    } finally {
      setLoading(false);
    }
  };

  const handleListen = async () => {
    if (!answer.trim() || ttsLoading) return;
    setTtsLoading(true);
    try {
      const resp = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: answer }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Audio generation failed.');
      setAudioUrl(base64ToAudioUrl(data.audioBase64, data.mimeType || 'audio/wav'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate audio.');
    } finally {
      setTtsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Google Web & NTA Exam Research
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Search live Google web results for NTA bulletins, JEE Main syllabus updates, PYQ trends, or analyze any study article URL.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask about NTA JEE Main dates, cutoffs, syllabus changes, or NCERT topics..."
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>{loading ? 'Searching...' : 'Search Web'}</span>
            </button>
          </div>

          <input
            type="url"
            value={referenceUrl}
            onChange={(e) => setReferenceUrl(e.target.value)}
            placeholder="Optional: paste a specific article or PDF page URL (https://...) to summarize"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </form>

        <div className="flex flex-wrap gap-2">
          {sampleQueries.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setQuery(s);
                runSearch(s);
              }}
              className="text-left px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {answer && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Verified Summary
            </h2>
            <button
              type="button"
              disabled={ttsLoading}
              onClick={handleListen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {ttsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{ttsLoading ? 'Preparing Audio...' : 'Listen'}</span>
            </button>
          </div>

          {audioUrl && (
            <audio controls autoPlay playsInline src={audioUrl} className="w-full h-10" />
          )}

          {note && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
              {note}
            </div>
          )}

          <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            <MathContent text={answer} />
          </div>

          {sources.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Trusted & Grounded Websites ({sources.length})</span>
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  Direct verified links
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-medium text-blue-700 dark:text-blue-400 truncate">
                        {src.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {src.trusted && (
                          <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <span className="truncate">{src.domain || src.url}</span>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
