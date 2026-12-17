import React, { useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  FileUp,
  GraduationCap,
  HeartPulse,
  Save,
  User,
  Users,
} from 'lucide-react';
import { StudentProfile, Subject, TeacherProfile, UserAccount } from '../types';

interface ProfileResumePanelProps {
  currentUser: UserAccount;
  onUpdateProfile: (
    userId: string,
    patch: {
      name?: string;
      targetExam?: string;
      targetScore?: number;
      dailyHours?: number;
      studentProfile?: StudentProfile;
      teacherProfile?: TeacherProfile;
    }
  ) => Promise<UserAccount>;
}

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

export function ProfileResumePanel({ currentUser, onUpdateProfile }: ProfileResumePanelProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Common
  const [name, setName] = useState(currentUser.name);

  // Student fields
  const sp = currentUser.studentProfile;
  const [classLevel, setClassLevel] = useState<StudentProfile['classLevel']>(
    sp?.classLevel || 'Class 11'
  );
  const [board, setBoard] = useState(sp?.board || '');
  const [schoolName, setSchoolName] = useState(sp?.schoolName || '');
  const [phone, setPhone] = useState(sp?.phone || '');
  const [city, setCity] = useState(sp?.city || '');
  const [dateOfBirth, setDateOfBirth] = useState(sp?.dateOfBirth || '');
  const [bloodGroup, setBloodGroup] = useState(sp?.bloodGroup || 'O+');
  const [fatherName, setFatherName] = useState(sp?.fatherName || '');
  const [fatherOccupation, setFatherOccupation] = useState(sp?.fatherOccupation || '');
  const [fatherPhone, setFatherPhone] = useState(sp?.fatherPhone || '');
  const [motherName, setMotherName] = useState(sp?.motherName || '');
  const [motherOccupation, setMotherOccupation] = useState(sp?.motherOccupation || '');
  const [motherPhone, setMotherPhone] = useState(sp?.motherPhone || '');
  const [hobbiesText, setHobbiesText] = useState((sp?.hobbies || []).join(', '));
  const [skillsText, setSkillsText] = useState((sp?.skills || []).join(', '));
  const [achievements, setAchievements] = useState(sp?.achievements || '');
  const [bio, setBio] = useState(sp?.bio || '');

  // Teacher fields
  const tp = currentUser.teacherProfile;
  const [tcPhone, setTcPhone] = useState(tp?.phone || '');
  const [tcSubject, setTcSubject] = useState<Subject>(tp?.primarySubject || 'Physics');
  const [tcExtra, setTcExtra] = useState(tp?.additionalSubjects || '');
  const [tcJoiningYear, setTcJoiningYear] = useState(tp?.joiningYear || new Date().getFullYear());
  const [tcExperience, setTcExperience] = useState(tp?.experienceYears || 0);
  const [tcQualification, setTcQualification] = useState(tp?.highestQualification || '');
  const [tcUniversity, setTcUniversity] = useState(tp?.university || '');
  const [tcInstitution, setTcInstitution] = useState(tp?.currentInstitution || '');
  const [tcDesignation, setTcDesignation] = useState(tp?.designation || '');
  const [tcSpecsText, setTcSpecsText] = useState((tp?.specializations || []).join(', '));
  const [tcCertifications, setTcCertifications] = useState(tp?.certifications || '');
  const [tcSummary, setTcSummary] = useState(tp?.resumeSummary || '');
  const [tcPortfolioUrl, setTcPortfolioUrl] = useState(tp?.portfolioUrl || '');
  const [tcResumeFileName, setTcResumeFileName] = useState(tp?.resumeFileName || '');
  const [tcResumeFileDataUrl, setTcResumeFileDataUrl] = useState(tp?.resumeFileDataUrl || '');

  const splitTags = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleResumeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Resume file must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setTcResumeFileName(file.name);
      setTcResumeFileDataUrl(typeof reader.result === 'string' ? reader.result : '');
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      if (currentUser.role === 'teacher') {
        await onUpdateProfile(currentUser.id, {
          name: name.trim(),
          teacherProfile: {
            phone: tcPhone,
            primarySubject: tcSubject,
            additionalSubjects: tcExtra,
            joiningYear: tcJoiningYear,
            experienceYears: tcExperience,
            highestQualification: tcQualification,
            university: tcUniversity,
            currentInstitution: tcInstitution,
            designation: tcDesignation,
            specializations: splitTags(tcSpecsText),
            certifications: tcCertifications,
            resumeSummary: tcSummary,
            portfolioUrl: tcPortfolioUrl,
            resumeFileName: tcResumeFileName || undefined,
            resumeFileDataUrl: tcResumeFileDataUrl || undefined,
          },
        });
      } else {
        await onUpdateProfile(currentUser.id, {
          name: name.trim(),
          studentProfile: {
            classLevel,
            board,
            schoolName,
            phone,
            city,
            dateOfBirth,
            bloodGroup,
            fatherName,
            fatherOccupation,
            fatherPhone,
            motherName,
            motherOccupation,
            motherPhone,
            hobbies: splitTags(hobbiesText),
            skills: splitTags(skillsText),
            achievements,
            bio,
          },
        });
      }
      setEditing(false);
      setSaveMessage('Profile & resume saved cleanly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (currentUser.role === 'teacher') {
    return (
      <div className="space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                  {currentUser.name}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {tp?.designation || 'Faculty Educator'} · {tp?.primarySubject || 'STEM'} · Joined{' '}
                  {tp?.joiningYear || '—'} · {currentUser.email}
                </p>
                {tp?.credentialsVerified && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Admin Verified ({tp.verifiedBy || 'Administrator'} · {tp.verifiedAt || 'Active'})
                    </span>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditing((v) => !v);
                setSaveMessage(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancel Edit' : 'Update Faculty CV'}</span>
            </button>
          </div>

          {saveMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
              {saveMessage}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {!editing ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">Qualification</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {tp?.highestQualification || 'Not provided'}
                  </div>
                  <div className="text-xs text-slate-500">{tp?.university || '—'}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">Institution & Joining</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {tp?.currentInstitution || 'Independent Faculty'}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Joined {tp?.joiningYear || '—'} · {tp?.experienceYears ?? 0} yrs experience
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">Contact & Documents</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {tp?.phone || 'Phone not listed'}
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {tp?.portfolioUrl && (
                      <a
                        href={tp.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Portfolio</span>
                      </a>
                    )}
                    {tp?.resumeFileDataUrl && (
                      <a
                        href={tp.resumeFileDataUrl}
                        download={tp.resumeFileName || 'faculty-resume.pdf'}
                        className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Download className="w-3 h-3" />
                        <span>{tp.resumeFileName || 'Resume Document'}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Professional Resume Summary
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {tp?.resumeSummary || 'No summary added yet.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Subject Specializations
                  </h3>
                  <div className="text-sm text-slate-800 dark:text-slate-200">
                    {tp?.specializations?.length ? tp.specializations.join(' · ') : '—'}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Certifications & Achievements
                  </h3>
                  <div className="text-sm text-slate-800 dark:text-slate-200">
                    {tp?.certifications || '—'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Subject</label>
                  <select
                    value={tcSubject}
                    onChange={(e) => setTcSubject(e.target.value as Subject)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone</label>
                  <input
                    type="tel"
                    value={tcPhone}
                    onChange={(e) => setTcPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Highest Qualification</label>
                  <input
                    type="text"
                    required
                    value={tcQualification}
                    onChange={(e) => setTcQualification(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">University</label>
                  <input
                    type="text"
                    value={tcUniversity}
                    onChange={(e) => setTcUniversity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Joining Year</label>
                  <input
                    type="number"
                    value={tcJoiningYear}
                    onChange={(e) => setTcJoiningYear(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    value={tcExperience}
                    onChange={(e) => setTcExperience(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Institution</label>
                  <input
                    type="text"
                    value={tcInstitution}
                    onChange={(e) => setTcInstitution(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Designation</label>
                  <input
                    type="text"
                    value={tcDesignation}
                    onChange={(e) => setTcDesignation(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Additional Subjects</label>
                  <input
                    type="text"
                    value={tcExtra}
                    onChange={(e) => setTcExtra(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Specializations (comma-separated)</label>
                  <input
                    type="text"
                    value={tcSpecsText}
                    onChange={(e) => setTcSpecsText(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Certifications & Awards</label>
                  <input
                    type="text"
                    value={tcCertifications}
                    onChange={(e) => setTcCertifications(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Resume Summary</label>
                <textarea
                  rows={3}
                  required
                  value={tcSummary}
                  onChange={(e) => setTcSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Portfolio URL</label>
                  <input
                    type="url"
                    value={tcPortfolioUrl}
                    onChange={(e) => setTcPortfolioUrl(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Upload / Replace Resume File</label>
                  <label className="flex items-center justify-between px-3 py-2 text-xs rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer">
                    <span className="truncate">{tcResumeFileName || 'Choose PDF / DOCX / TXT'}</span>
                    <FileUp className="w-4 h-4 shrink-0" />
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={handleResumeUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Faculty CV'}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    );
  }

  // STUDENT RESUME & PROFILE DOSSIER
  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
                {currentUser.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {sp?.classLevel || 'Class 11'} · {sp?.board || 'Board'} · {sp?.schoolName || 'School'} ·{' '}
                {currentUser.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setSaveMessage(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editing ? 'Cancel Edit' : 'Edit Student Resume'}</span>
          </button>
        </div>

        {saveMessage && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
            {saveMessage}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {!editing ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <GraduationCap className="w-4 h-4 text-blue-600" />
                  <span>Academic Standing</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {sp?.classLevel || 'Class 11'} ({sp?.board || 'CBSE'})
                </div>
                <div className="text-xs text-slate-500">
                  {sp?.schoolName || 'School not added'} · {sp?.city || 'City not added'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <HeartPulse className="w-4 h-4 text-rose-600" />
                  <span>Personal & Health</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Blood Group: {sp?.bloodGroup || 'Not set'}
                </div>
                <div className="text-xs text-slate-500">
                  DOB: {sp?.dateOfBirth || '—'} · Phone: {sp?.phone || '—'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>Parents & Family</span>
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>Father:</strong> {sp?.fatherName || '—'}{' '}
                  {sp?.fatherOccupation ? `(${sp.fatherOccupation})` : ''}{' '}
                  {sp?.fatherPhone ? `· ${sp.fatherPhone}` : ''}
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>Mother:</strong> {sp?.motherName || '—'}{' '}
                  {sp?.motherOccupation ? `(${sp.motherOccupation})` : ''}{' '}
                  {sp?.motherPhone ? `· ${sp.motherPhone}` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <User className="w-3.5 h-3.5" />
                  <span>Hobbies & Interests</span>
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200">
                  {sp?.hobbies?.length ? sp.hobbies.join(' · ') : 'No hobbies listed yet.'}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Award className="w-3.5 h-3.5" />
                  <span>Skills & Strengths</span>
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200">
                  {sp?.skills?.length ? sp.skills.join(' · ') : 'No skills listed yet.'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Academic Achievements
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {sp?.achievements || 'Add olympiads, school honors, or competition milestones.'}
                </p>
              </div>
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Personal Statement & Goal
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {sp?.bio || 'Share your engineering goal and study vision.'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Class / Grade</label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value as StudentProfile['classLevel'])}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="Class 11">Class 11</option>
                  <option value="Class 12">Class 12</option>
                  <option value="Dropper / Repeater">Dropper / Repeater</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Board</label>
                <input
                  type="text"
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">School Name</label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">City / State</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Phone & DOB</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Father's Name</label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Father's Occupation</label>
                <input
                  type="text"
                  value={fatherOccupation}
                  onChange={(e) => setFatherOccupation(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Father's Phone</label>
                <input
                  type="tel"
                  value={fatherPhone}
                  onChange={(e) => setFatherPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Mother's Name</label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mother's Occupation</label>
                <input
                  type="text"
                  value={motherOccupation}
                  onChange={(e) => setMotherOccupation(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mother's Phone</label>
                <input
                  type="tel"
                  value={motherPhone}
                  onChange={(e) => setMotherPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Hobbies (comma-separated)</label>
                <input
                  type="text"
                  value={hobbiesText}
                  onChange={(e) => setHobbiesText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Skills (comma-separated)</label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Academic Achievements</label>
                <input
                  type="text"
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bio / Career Goal</label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Student Resume'}</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
