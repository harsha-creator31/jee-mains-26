import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  AdminStudentStats,
  AuditEntry,
  LearningResource,
  LoginRecord,
  Subject,
  SyllabusTopic,
  SyllabusUnit,
  UserAccount,
  UserRole,
} from '../types';
import { ActiveTab } from './PortalLayout';

interface AdminPortalProps {
  activeSection: Extract<
    ActiveTab,
    'admin-users' | 'admin-resources' | 'admin-syllabus' | 'admin-audit'
  >;
  users: UserAccount[];
  studentStats: Record<string, AdminStudentStats>;
  resources: LearningResource[];
  syllabus: SyllabusUnit[];
  auditLogs: AuditEntry[];
  loginHistory: LoginRecord[];
  onUpdateTeacherStatus: (
    userId: string,
    input: {
      status: 'approved' | 'rejected';
      credentialsVerified?: boolean;
      teacherAccessPassword?: string;
    }
  ) => Promise<void> | void;
  onSetTeacherAccessPassword: (userId: string, password: string) => Promise<void>;
  onPromoteRole: (userId: string, role: UserRole) => void;
  onReviewResource: (resourceId: string, status: 'approved' | 'rejected') => void;
  onAddTopic: (
    unitId: string,
    topic: Pick<SyllabusTopic, 'title' | 'keyConcept' | 'estimatedHours'>
  ) => void;
}

export function AdminPortal({
  activeSection,
  users,
  studentStats,
  resources,
  syllabus,
  auditLogs,
  loginHistory,
  onUpdateTeacherStatus,
  onSetTeacherAccessPassword,
  onPromoteRole,
  onReviewResource,
  onAddTopic,
}: AdminPortalProps) {
  const [selectedSubject, setSelectedSubject] = useState<Subject | ''>('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicConcept, setNewTopicConcept] = useState('');
  const [newTopicHours, setNewTopicHours] = useState(2);

  // Separate Admin directory tabs
  const [directoryTab, setDirectoryTab] = useState<
    'pending-teachers' | 'teachers' | 'students' | 'admins'
  >('pending-teachers');

  // Teacher verification state per applicant
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [passcodeMap, setPasscodeMap] = useState<Record<string, string>>({});
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [adminErr, setAdminErr] = useState<string | null>(null);

  const pendingTeachers = users.filter(
    (u) => u.role === 'teacher' && (u.teacherStatus || 'pending') === 'pending'
  );
  const approvedOrReviewedTeachers = users.filter(
    (u) => u.role === 'teacher' && u.teacherStatus !== 'pending'
  );
  const studentAccounts = users.filter((u) => u.role === 'student');
  const adminAccounts = users.filter((u) => u.role === 'admin');
  const pendingResources = resources.filter((r) => r.status === 'pending');

  const generateSamplePasscode = (uid: string) => {
    const num = Math.floor(100000 + Math.random() * 900000);
    setPasscodeMap((prev) => ({ ...prev, [uid]: `FAC-${num}` }));
  };

  const handleApproveTeacher = async (teacherId: string) => {
    setAdminErr(null);
    setAdminMsg(null);
    const verified = Boolean(verifiedMap[teacherId]);
    const passcode = (passcodeMap[teacherId] || '').trim();
    if (!verified) {
      setAdminErr('Check the credential verification box after inspecting the teacher resume.');
      return;
    }
    if (passcode.length < 6) {
      setAdminErr('Enter a Teacher Access Password (at least 6 characters) to grant login access.');
      return;
    }
    try {
      await onUpdateTeacherStatus(teacherId, {
        status: 'approved',
        credentialsVerified: true,
        teacherAccessPassword: passcode,
      });
      setAdminMsg(
        `Teacher approved and Teacher Access Password ("${passcode}") issued. Share this access password securely with the teacher.`
      );
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Unable to approve teacher.');
    }
  };

  const handleResetTeacherPass = async (teacherId: string) => {
    setAdminErr(null);
    setAdminMsg(null);
    const passcode = (passcodeMap[teacherId] || '').trim();
    if (passcode.length < 6) {
      setAdminErr('New Teacher Access Password must be at least 6 characters.');
      return;
    }
    try {
      await onSetTeacherAccessPassword(teacherId, passcode);
      setAdminMsg(`Updated Teacher Access Password to "${passcode}".`);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Unable to update access password.');
    }
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnitId || !newTopicTitle.trim() || !newTopicConcept.trim()) return;
    onAddTopic(selectedUnitId, {
      title: newTopicTitle,
      keyConcept: newTopicConcept,
      estimatedHours: newTopicHours,
    });
    setNewTopicTitle('');
    setNewTopicConcept('');
  };

  if (activeSection === 'admin-users') {
    const inspectedUser = users.find((u) => u.id === inspectedUserId) || null;
    const inspectedStats = inspectedUser ? studentStats[inspectedUser.id] : undefined;

    const directoryTabs = [
      {
        id: 'pending-teachers' as const,
        label: `Pending Teachers (${pendingTeachers.length})`,
      },
      {
        id: 'teachers' as const,
        label: `Verified Teachers (${approvedOrReviewedTeachers.length})`,
      },
      {
        id: 'students' as const,
        label: `Students (${studentAccounts.length})`,
      },
      {
        id: 'admins' as const,
        label: `Administrators (${adminAccounts.length})`,
      },
    ];

    const renderDossierInspector = (target: UserAccount) => {
      const stats = studentStats[target.id];
      return (
        <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              {target.name} · {target.role.toUpperCase()} Details
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {target.email} · Joined {target.createdAt}
            </div>
          </div>

          {target.studentProfile && (
            <div className="space-y-3">
              {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Mastered Topics</div>
                    <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {stats.masteredCount}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Completed Topics</div>
                    <div className="text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                      {stats.completedCount}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Quizzes Taken</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {stats.quizCount}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Solo Game Logs</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {stats.soloScoreCount}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Online Game Logs</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {stats.onlineScoreCount}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 dark:text-slate-300">
                <div>
                  <strong>Class / Board:</strong> {target.studentProfile.classLevel} ·{' '}
                  {target.studentProfile.board || '—'} ·{' '}
                  {target.studentProfile.schoolName || '—'}
                </div>
                <div>
                  <strong>Phone / City:</strong> {target.studentProfile.phone || '—'} ·{' '}
                  {target.studentProfile.city || '—'}
                </div>
                <div>
                  <strong>Blood Group / DOB:</strong>{' '}
                  {target.studentProfile.bloodGroup || '—'} ·{' '}
                  {target.studentProfile.dateOfBirth || '—'}
                </div>
                <div>
                  <strong>Target Exam / Score:</strong> {target.targetExam || 'JEE Main 2027'} (
                  {target.targetScore ?? 240}/300)
                </div>
                <div>
                  <strong>Father:</strong> {target.studentProfile.fatherName || '—'} (
                  {target.studentProfile.fatherOccupation || '—'}
                  {target.studentProfile.fatherPhone ? `, ${target.studentProfile.fatherPhone}` : ''})
                </div>
                <div>
                  <strong>Mother:</strong> {target.studentProfile.motherName || '—'} (
                  {target.studentProfile.motherOccupation || '—'}
                  {target.studentProfile.motherPhone ? `, ${target.studentProfile.motherPhone}` : ''})
                </div>
                <div>
                  <strong>Hobbies:</strong>{' '}
                  {target.studentProfile.hobbies.join(', ') || '—'}
                </div>
                <div>
                  <strong>Skills:</strong>{' '}
                  {target.studentProfile.skills.join(', ') || '—'}
                </div>
                {target.studentProfile.achievements && (
                  <div className="sm:col-span-2">
                    <strong>Achievements:</strong> {target.studentProfile.achievements}
                  </div>
                )}
              </div>

              {stats && stats.recentQuizzes.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    Recent Quiz Attempts
                  </div>
                  <div className="space-y-1">
                    {stats.recentQuizzes.map((qz) => (
                      <div key={qz.id} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span>
                          {qz.subject} · {qz.unitTitle} ({qz.date})
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {qz.score}/{qz.total} ({qz.accuracy}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {target.teacherProfile && (
            <div className="space-y-2 text-slate-700 dark:text-slate-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <strong>Primary Subject:</strong> {target.teacherProfile.primarySubject}
                  {target.teacherProfile.additionalSubjects
                    ? ` (Also: ${target.teacherProfile.additionalSubjects})`
                    : ''}
                </div>
                <div>
                  <strong>Joining Year / Exp:</strong> {target.teacherProfile.joiningYear} ·{' '}
                  {target.teacherProfile.experienceYears} yrs
                </div>
                <div>
                  <strong>Qualification:</strong> {target.teacherProfile.highestQualification}
                  {target.teacherProfile.university ? ` (${target.teacherProfile.university})` : ''}
                </div>
                <div>
                  <strong>Institution / Role:</strong>{' '}
                  {target.teacherProfile.currentInstitution || '—'}
                  {target.teacherProfile.designation ? ` · ${target.teacherProfile.designation}` : ''}
                </div>
                <div>
                  <strong>Specializations:</strong>{' '}
                  {target.teacherProfile.specializations.join(', ') || '—'}
                </div>
                <div>
                  <strong>Certifications:</strong> {target.teacherProfile.certifications || '—'}
                </div>
              </div>
              <div>
                <strong>Resume Summary:</strong> {target.teacherProfile.resumeSummary}
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                {target.teacherProfile.portfolioUrl && (
                  <a
                    href={target.teacherProfile.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Portfolio / Academic Link</span>
                  </a>
                )}
                {target.teacherProfile.resumeFileDataUrl && (
                  <a
                    href={target.teacherProfile.resumeFileDataUrl}
                    download={target.teacherProfile.resumeFileName || 'teacher-resume.pdf'}
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download {target.teacherProfile.resumeFileName || 'Resume'}</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="space-y-6">
        {adminErr && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {adminErr}
          </div>
        )}
        {adminMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
            {adminMsg}
          </div>
        )}

        {/* Separate Role Tabs instead of listing everyone mixed together */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              Account Verification & Separate Directories
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Review Pending Teachers, Verified Faculty, Student Records & Scores, and Administrators in separate views.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {directoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setDirectoryTab(tab.id);
                  setInspectedUserId(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  directoryTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {/* Tab 1: Pending Teacher Applications */}
        {directoryTab === 'pending-teachers' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                  Pending Teacher Applications & Resume Verification
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Inspect each applicant’s resume, qualification, and joining year, then set a Teacher Access Password to permit login.
                </p>
              </div>
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400 tabular-nums">
                {pendingTeachers.length} awaiting review
              </span>
            </div>

            {pendingTeachers.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No teacher applications are currently awaiting approval.
              </p>
            ) : (
              <div className="space-y-4">
                {pendingTeachers.map((t) => {
                  const tp = t.teacherProfile;
                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 space-y-4"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t.email} · {tp?.phone || 'No phone'} · Applied {t.createdAt}
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 pt-1">
                          <strong>Subject:</strong> {tp?.primarySubject || '—'} ·{' '}
                          <strong>Qualification:</strong> {tp?.highestQualification || '—'}{' '}
                          {tp?.university ? `(${tp.university})` : ''} ·{' '}
                          <strong>Joining Year:</strong> {tp?.joiningYear || '—'} ·{' '}
                          <strong>Experience:</strong> {tp?.experienceYears ?? 0} yrs
                        </div>
                        {tp?.currentInstitution && (
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            <strong>Institution:</strong> {tp.currentInstitution}
                            {tp.designation ? ` · ${tp.designation}` : ''}
                          </div>
                        )}
                        {tp?.resumeSummary && (
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                            {tp.resumeSummary}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-3 pt-1">
                          {tp?.portfolioUrl && (
                            <a
                              href={tp.portfolioUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Portfolio / Profile</span>
                            </a>
                          )}
                          {tp?.resumeFileDataUrl && (
                            <a
                              href={tp.resumeFileDataUrl}
                              download={tp.resumeFileName || 'teacher-resume.pdf'}
                              className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download {tp.resumeFileName || 'Resume'}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(verifiedMap[t.id])}
                            onChange={(e) =>
                              setVerifiedMap((prev) => ({ ...prev, [t.id]: e.target.checked }))
                            }
                            className="accent-emerald-600"
                          />
                          <span>
                            I inspected {t.name}'s resume, joining year, and academic qualifications.
                          </span>
                        </label>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <div className="flex-1 flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                              type="text"
                              value={passcodeMap[t.id] || ''}
                              onChange={(e) =>
                                setPasscodeMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                              }
                              placeholder="Assign Teacher Access Password (min 6 chars)"
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => generateSamplePasscode(t.id)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              Generate
                            </button>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleApproveTeacher(t.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve & Issue Access</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTeacherStatus(t.id, {
                                  status: 'rejected',
                                  credentialsVerified: false,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Decline</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Verified / Reviewed Teachers */}
        {directoryTab === 'teachers' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Faculty Directory (Verified & Reviewed Teachers)
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {approvedOrReviewedTeachers.length} teachers
              </span>
            </div>

            {approvedOrReviewedTeachers.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No verified or reviewed teacher accounts yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Name</th>
                      <th className="py-2.5 pr-4 font-medium">Subject & Qualification</th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                      <th className="py-2.5 pr-4 font-medium">CV & Access Pass</th>
                      <th className="py-2.5 font-medium text-right">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {approvedOrReviewedTeachers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{u.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                          {u.teacherProfile?.primarySubject || '—'} ·{' '}
                          {u.teacherProfile?.highestQualification || '—'} (
                          {u.teacherProfile?.experienceYears ?? 0} yrs)
                        </td>
                        <td className="py-3 pr-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                          {u.teacherStatus || 'pending'}
                          {u.hasTeacherAccessPass ? ' · Pass Issued' : ''}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedUserId((cur) => (cur === u.id ? null : u.id))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-3 h-3" />
                              <span>{inspectedUserId === u.id ? 'Hide CV' : 'Inspect CV'}</span>
                            </button>
                            {u.teacherStatus === 'approved' && (
                              <div className="inline-flex items-center gap-1">
                                <input
                                  type="text"
                                  value={passcodeMap[u.id] || ''}
                                  onChange={(e) =>
                                    setPasscodeMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                                  }
                                  placeholder="New access pass"
                                  className="w-28 px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleResetTeacherPass(u.id)}
                                  className="px-2 py-1 text-xs rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium"
                                >
                                  Set Pass
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <select
                            aria-label={`Role for ${u.name}`}
                            value={u.role}
                            onChange={(e) => onPromoteRole(u.id, e.target.value as UserRole)}
                            className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          >
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {inspectedUser &&
              inspectedUser.role === 'teacher' &&
              renderDossierInspector(inspectedUser)}
          </section>
        )}

        {/* Tab 3: Registered Students & Performance */}
        {directoryTab === 'students' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Registered Students & Academic Details
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {studentAccounts.length} students
              </span>
            </div>

            {studentAccounts.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No students have created an account yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Student Name</th>
                      <th className="py-2.5 pr-4 font-medium">Class & School</th>
                      <th className="py-2.5 pr-4 font-medium">Topics / Quizzes / Games</th>
                      <th className="py-2.5 pr-4 font-medium">Full Details</th>
                      <th className="py-2.5 font-medium text-right">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {studentAccounts.map((u) => {
                      const st = studentStats[u.id];
                      return (
                        <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {u.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                            {u.studentProfile?.classLevel || 'Class 11'} ·{' '}
                            {u.studentProfile?.board || '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            {st
                              ? `${st.masteredCount + st.completedCount} done · ${st.quizCount} quizzes · ${
                                  st.soloScoreCount + st.onlineScoreCount
                                } games`
                              : '0 activity'}
                          </td>
                          <td className="py-3 pr-4">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedUserId((cur) => (cur === u.id ? null : u.id))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-3 h-3" />
                              <span>
                                {inspectedUserId === u.id ? 'Hide Details' : 'Inspect Student'}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 text-right">
                            <select
                              aria-label={`Role for ${u.name}`}
                              value={u.role}
                              onChange={(e) => onPromoteRole(u.id, e.target.value as UserRole)}
                              className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            >
                              <option value="student">Student</option>
                              <option value="teacher">Teacher</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {inspectedUser &&
              inspectedUser.role === 'student' &&
              renderDossierInspector(inspectedUser)}
            {inspectedStats && inspectedUser?.role === 'student' ? null : null}
          </section>
        )}

        {/* Tab 4: Administrators */}
        {directoryTab === 'admins' && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Portal Administrators
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {adminAccounts.length} administrators
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Name</th>
                    <th className="py-2.5 pr-4 font-medium">Email</th>
                    <th className="py-2.5 font-medium text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adminAccounts.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {u.name}
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-3 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {u.createdAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    );
  }

  if (activeSection === 'admin-resources') {
    return (
      <div className="space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Pending Resource Submissions
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {pendingResources.length} pending
            </span>
          </div>

          {pendingResources.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              All submitted resources have been reviewed.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingResources.map((res) => {
                const unit = syllabus.find((u) => u.id === res.unitId);
                return (
                  <div
                    key={res.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {res.subject} · {unit?.title || res.unitId} · {res.kind} · Submitted by{' '}
                        {res.submittedBy}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {res.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{res.description}</p>
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-700 dark:text-blue-400 hover:underline pt-1"
                      >
                        <span>Inspect URL</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewResource(res.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewResource(res.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Source Registry ({resources.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {resources.map((res) => (
              <div
                key={res.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {res.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {res.subject} · {res.kind} · {res.submittedBy}
                  </div>
                </div>
                <span
                  className={`text-xs font-medium capitalize shrink-0 ${
                    res.status === 'approved'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : res.status === 'rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {res.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (activeSection === 'admin-syllabus') {
    const subjectUnits = selectedSubject
      ? syllabus.filter((u) => u.subject === selectedSubject)
      : [];
    const selectedUnit = subjectUnits.find((u) => u.id === selectedUnitId) || null;
    return (
      <div className="space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div>
            <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Add Syllabus Topic & Key Concept
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Expand any JEE Main 2027 Paper 1 unit; new topics appear immediately for students.
            </p>
          </div>

          <form onSubmit={handleAddTopic} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Subject
                </label>
                <select
                  required
                  value={selectedSubject}
                  onChange={(e) => {
                    setSelectedSubject(e.target.value as Subject | '');
                    setSelectedUnitId('');
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="" disabled>
                    Select Subject
                  </option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Chapter Name
                </label>
                <select
                  required
                  disabled={!selectedSubject}
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                >
                  <option value="" disabled>
                    Select Chapter Name
                  </option>
                  {subjectUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unitNumber}: {u.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Estimated Study Hours
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={newTopicHours}
                  onChange={(e) => setNewTopicHours(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Topic Title
                </label>
                <input
                  type="text"
                  required
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="e.g. Rolling Motion on Curved Tracks"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Key Concept Summary
                </label>
                <input
                  type="text"
                  required
                  value={newTopicConcept}
                  onChange={(e) => setNewTopicConcept(e.target.value)}
                  placeholder="e.g. Instantaneous axis of rotation and static friction direction"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Topic</span>
              </button>
            </div>
          </form>
        </section>

        {selectedUnit && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              {selectedUnit.subject} · {selectedUnit.title} ({selectedUnit.topics.length} topics)
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedUnit.topics.map((t) => (
                <div key={t.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {t.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.keyConcept} · {t.estimatedHours}h
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            User Login History
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {loginHistory.length} sessions recorded
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Timestamp</th>
                <th className="py-2.5 pr-4 font-medium">User</th>
                <th className="py-2.5 pr-4 font-medium">Email</th>
                <th className="py-2.5 pr-4 font-medium">Event</th>
                <th className="py-2.5 font-medium">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loginHistory.slice(0, 25).map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {item.timestamp}
                  </td>
                  <td className="py-3 pr-4 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {item.userName} ({item.role})
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                    {item.userEmail}
                  </td>
                  <td className="py-3 pr-4 text-xs capitalize text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {item.action}
                  </td>
                  <td className="py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {item.device}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Platform Audit Log
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {auditLogs.length} entries
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Timestamp</th>
                <th className="py-2.5 pr-4 font-medium">Actor</th>
                <th className="py-2.5 pr-4 font-medium">Action</th>
                <th className="py-2.5 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="py-3 pr-4 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {log.actor} ({log.role})
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 text-slate-600 dark:text-slate-300">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
