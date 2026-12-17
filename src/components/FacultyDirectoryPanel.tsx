import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { Subject, UserAccount } from '../types';

interface FacultyDirectoryPanelProps {
  users: UserAccount[];
}

export function FacultyDirectoryPanel({ users }: FacultyDirectoryPanelProps) {
  const [subjectFilter, setSubjectFilter] = useState<'All' | Subject>('All');

  const verifiedTeachers = useMemo(
    () =>
      users.filter((u) => {
        if (u.role !== 'teacher' || u.teacherStatus !== 'approved') return false;
        if (subjectFilter === 'All') return true;
        return u.teacherProfile?.primarySubject === subjectFilter;
      }),
    [users, subjectFilter]
  );

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Verified Faculty & Academic Mentors
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Explore your JEEVERSE teachers’ qualifications, teaching experience, subject specializations, and academic credentials.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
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
      </section>

      {verifiedTeachers.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No verified teachers match the selected subject filter yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Once the Administrator verifies and approves faculty members, their professional profiles appear here.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {verifiedTeachers.map((teacher) => {
            const tp = teacher.teacherProfile;
            return (
              <article
                key={teacher.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                          {teacher.name}
                        </h2>
                        <ShieldCheck
                          className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-label="Verified Faculty"
                        />
                      </div>
                      <div className="text-xs font-medium text-blue-700 dark:text-blue-400 mt-0.5">
                        {tp?.primarySubject || 'STEM'} Educator
                        {tp?.designation ? ` · ${tp.designation}` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      {tp?.experienceYears ?? 0} yrs exp
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {tp?.highestQualification || 'Faculty'}
                        {tp?.university ? ` (${tp.university})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="tabular-nums">
                        Joined Teaching: {tp?.joiningYear || '—'}
                      </span>
                    </div>
                    {tp?.currentInstitution && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{tp.currentInstitution}</span>
                      </div>
                    )}
                    {tp?.additionalSubjects && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Additional Subjects: {tp.additionalSubjects}</span>
                      </div>
                    )}
                  </div>

                  {tp?.resumeSummary && (
                    <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-lg p-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                        <span>Academic Experience & Teaching Background</span>
                      </div>
                      <p>{tp.resumeSummary}</p>
                    </div>
                  )}

                  {tp?.specializations && tp.specializations.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Skills & JEE Specializations
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tp.specializations.map((skill) => (
                          <span
                            key={skill}
                            className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {tp?.certifications && (
                    <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <Award className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Credentials:</strong> {tp.certifications}
                      </span>
                    </div>
                  )}
                </div>

                {tp?.portfolioUrl && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <a
                      href={tp.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      <span>Academic Profile / Lectures</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
