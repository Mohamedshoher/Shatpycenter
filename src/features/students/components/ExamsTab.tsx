import { useState, useCallback, useEffect, useRef } from 'react';
import Trash2    from 'lucide-react/dist/esm/icons/trash-2';
import Pencil    from 'lucide-react/dist/esm/icons/pencil';
import X         from 'lucide-react/dist/esm/icons/x';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import ChevronUp   from 'lucide-react/dist/esm/icons/chevron-up';
import Target    from 'lucide-react/dist/esm/icons/target';
import Plus      from 'lucide-react/dist/esm/icons/plus';
import CalendarDays from 'lucide-react/dist/esm/icons/calendar-days';
import BookOpen  from 'lucide-react/dist/esm/icons/book-open';
import CheckCircle from 'lucide-react/dist/esm/icons/check-circle';
import User      from 'lucide-react/dist/esm/icons/user';
import BarChart3 from 'lucide-react/dist/esm/icons/bar-chart-3';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/utils';
import { useAuthStore } from '../../../store/useAuthStore';
import { useGroups } from '@/features/groups/hooks/useGroups';
import { useTeachers } from '@/features/teachers/hooks/useTeachers';
import type { ExamGoal, ExamRecord } from '../services/recordsService';
import { Student } from '@/types';
import type { StudentRecordsHook } from '../hooks/types';
import { GOALS_FEATURE_ENABLED } from '@/config/features';

type ExamType = 'جديد' | 'ماضي قريب' | 'ماضي بعيد';
const EXAM_TYPES: ExamType[] = ['جديد', 'ماضي قريب', 'ماضي بعيد'];

const TYPE_CONFIG: Record<ExamType, {
    color: string; bg: string; border: string;
    activeBg: string; headerBg: string; listBg: string; tabActive: string;
}> = {
    'جديد':      {
        color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200',
        activeBg: 'bg-blue-600', headerBg: 'bg-blue-600', listBg: 'bg-blue-50/60',
        tabActive: 'bg-blue-600 text-white shadow-md shadow-blue-200',
    },
    'ماضي قريب': {
        color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200',
        activeBg: 'bg-amber-500', headerBg: 'bg-amber-500', listBg: 'bg-amber-50/60',
        tabActive: 'bg-amber-500 text-white shadow-md shadow-amber-200',
    },
    'ماضي بعيد': {
        color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200',
        activeBg: 'bg-purple-600', headerBg: 'bg-purple-600', listBg: 'bg-purple-50/60',
        tabActive: 'bg-purple-600 text-white shadow-md shadow-purple-200',
    },
};

const LINES_PER_PAGE = 15;

const TYPE_CHART_HEX: Record<ExamType, { main: string; light: string; track: string }> = {
    'جديد':      { main: '#16a34a', light: '#dcfce7', track: '#f0fdf4' },
    'ماضي قريب': { main: '#d97706', light: '#fef3c7', track: '#fffbeb' },
    'ماضي بعيد': { main: '#9333ea', light: '#f3e8ff', track: '#faf5ff' },
};

const isPassedGrade = (grade?: string | null): boolean => {
    const normalized = (grade || '').trim();
    return normalized === 'ممتاز' || normalized === 'جيد جداً' || normalized === 'جيد جدا' || normalized === 'جيد';
};

const getExamLines = (exam: ExamRecord): number =>
    (Number(exam.pagesCount) || 0) * LINES_PER_PAGE + (Number(exam.linesCount) || 0);

const formatLinesSummary = (totalLines: number): string => {
    if (totalLines <= 0) return '0 سطر';
    const pages = Math.floor(totalLines / LINES_PER_PAGE);
    const remLines = totalLines % LINES_PER_PAGE;
    if (pages === 0) return `${remLines} سطر`;
    if (remLines === 0) return `${totalLines} سطر (${pages} ص)`;
    return `${totalLines} سطر (${pages} ص و ${remLines} س)`;
};

const today = () => new Date().toISOString().split('T')[0];

function calcEndDate(startDate: string, sessions: number): string {
    if (!startDate || sessions <= 0) return '';
    const date = new Date(startDate);
    let count = 0;
    
    if (date.getDay() !== 4 && date.getDay() !== 5) {
        count = 1;
    }
    
    while (count < sessions) {
        date.setDate(date.getDate() + 1);
        const day = date.getDay();
        if (day !== 4 && day !== 5) count++;
    }
    
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().split('T')[0];
}

function daysLeft(endDate: string) {
    const diff = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
    if (diff < 0) return { label: `تأخر ${Math.abs(diff)} يوم`, cls: 'text-red-500 bg-red-50 border-red-200' };
    if (diff === 0) return { label: 'آخر يوم!', cls: 'text-orange-500 bg-orange-50 border-orange-200' };
    return { label: `${diff} يوم متبق`, cls: 'text-green-600 bg-green-50 border-green-200' };
}

const fmt = (d: string) =>
    d ? new Date(d).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '';

const measureLabel = (exam: ExamRecord) => {
    if (exam.pagesCount && exam.linesCount) return `${exam.pagesCount} ص و ${exam.linesCount} س`;
    if (exam.pagesCount) return `${exam.pagesCount} صفحة`;
    if (exam.linesCount) return `${exam.linesCount} سطر`;
    return null;
};

const gradeColor = (grade: string) => {
    if (grade === 'ممتاز') return 'bg-green-100 text-green-700 border-green-200';
    if (grade === 'يعاد')  return 'bg-red-100 text-red-600 border-red-200';
    return 'bg-blue-100 text-blue-700 border-blue-200';
};

// ألوان مميزة لكل شهر (12 شهراً) حتى يظهر كل شهر بلون مختلف عن الآخر بوضوح
const MONTH_THEMES = [
    { card: 'bg-blue-50/85 border-blue-200',       badge: 'bg-blue-100 text-blue-800 border-blue-200',       dot: 'bg-blue-500' },
    { card: 'bg-emerald-50/85 border-emerald-200', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
    { card: 'bg-amber-50/85 border-amber-200',     badge: 'bg-amber-100 text-amber-800 border-amber-200',     dot: 'bg-amber-500' },
    { card: 'bg-purple-50/85 border-purple-200',   badge: 'bg-purple-100 text-purple-800 border-purple-200',   dot: 'bg-purple-500' },
    { card: 'bg-rose-50/85 border-rose-200',       badge: 'bg-rose-100 text-rose-800 border-rose-200',       dot: 'bg-rose-500' },
    { card: 'bg-teal-50/85 border-teal-200',       badge: 'bg-teal-100 text-teal-800 border-teal-200',       dot: 'bg-teal-500' },
    { card: 'bg-orange-50/85 border-orange-200',   badge: 'bg-orange-100 text-orange-800 border-orange-200',   dot: 'bg-orange-500' },
    { card: 'bg-indigo-50/85 border-indigo-200',   badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',   dot: 'bg-indigo-500' },
    { card: 'bg-lime-50/85 border-lime-200',       badge: 'bg-lime-100 text-lime-800 border-lime-200',       dot: 'bg-lime-600' },
    { card: 'bg-pink-50/85 border-pink-200',       badge: 'bg-pink-100 text-pink-800 border-pink-200',       dot: 'bg-pink-500' },
    { card: 'bg-cyan-50/85 border-cyan-200',       badge: 'bg-cyan-100 text-cyan-800 border-cyan-200',       dot: 'bg-cyan-500' },
    { card: 'bg-yellow-50/85 border-yellow-200',   badge: 'bg-yellow-100 text-yellow-800 border-yellow-200',   dot: 'bg-yellow-500' },
] as const;

const DEFAULT_MONTH_THEME = {
    card: 'bg-white border-gray-200',
    badge: 'bg-gray-100 text-gray-600 border-gray-200',
    dot: 'bg-gray-400',
};

const getMonthKey = (date?: string | null): string => {
    if (!date || date.length < 7) return '';
    return date.slice(0, 7);
};

const getMonthTheme = (monthKey: string) => {
    const m = parseInt(monthKey.split('-')[1] || '', 10);
    if (!m || m < 1 || m > 12) return DEFAULT_MONTH_THEME;
    return MONTH_THEMES[m - 1];
};

const formatMonthTitle = (monthKey: string): string => {
    const [y, m] = monthKey.split('-').map(Number);
    if (!y || !m) return 'غير محدد';
    return new Date(y, m - 1, 1).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
};

// المدرس يقدر يحذف اختبار سجّله هو نفسه في نفس يوم التسجيل فقط (يعتمد على وقت الإنشاء
// الفعلي وليس تاريخ الاختبار المُدخل، حتى لو اختار تاريخاً غير اليوم). المدير بلا قيود.
const isDeletableByTeacher = (exam: ExamRecord) => {
    if (!exam.timestamp) return false;
    return new Date(exam.timestamp).toISOString().split('T')[0] === today();
};

export default function ExamsTab({ student, records }: { student: Student; records: StudentRecordsHook }) {
    const { user } = useAuthStore();
    const { data: groups = [] } = useGroups();
    const { data: teachers = [] } = useTeachers();
    const { exams, addExam, deleteExam, updateExam, goals, addGoal, updateGoal, deleteGoal } = records;
    const canEdit = user?.role === 'director' || user?.role === 'teacher' || user?.role === 'supervisor';
    const canEditExamDetails = user?.role === 'director' || user?.role === 'supervisor';
    const isDirector = user?.role === 'director';

    const studentGroup = groups.find((g) => g.id === student.groupId);
    const studentGroupName = studentGroup?.name || '';
    const isTalqeenGroup = studentGroupName.includes('تلقين');
    const isPagesOnlyGroup =
        !isTalqeenGroup &&
        (studentGroupName.includes('قرآن') ||
            studentGroupName.includes('قران') ||
            studentGroupName.includes('نور بيان') ||
            studentGroupName.includes('نور البيان') ||
            studentGroupName.includes('تجويد'));

    const studentTeacherName = (() => {
        if (!studentGroup?.teacherId) return '';
        return teachers.find((t) => t.id === studentGroup.teacherId)?.fullName || '';
    })();

    const examinerOptions = (() => {
        const names = teachers
            .filter((t) => t.status === 'active' && t.role !== 'schedule_secretary')
            .map((t) => t.fullName);
        if (user?.displayName && !names.includes(user.displayName)) {
            names.unshift(user.displayName);
        }
        return Array.from(new Set(names));
    })();

    // ── التبويب النشط ──
    const [activeTab, setActiveTab] = useState<ExamType>('جديد');

    // ── الأهداف المفتوحة ──
    const [expandedGoals, setExpandedGoals] = useState<Record<string, boolean>>({});
    const toggleGoal = (id: string) =>
        setExpandedGoals(p => ({ ...p, [id]: !p[id] }));
    
    const [showUnclassified, setShowUnclassified] = useState(!GOALS_FEATURE_ENABLED);

    // ── مودال تسجيل / تعديل اختبار ──
    const [examModal, setExamModal] = useState<{ open: boolean; type: ExamType; goalId: string; editingExam?: ExamRecord | null } | null>(null);
    const [surahName, setSurahName] = useState('');
    const [examGrade, setExamGrade] = useState('ممتاز');
    const [examDate, setExamDate]   = useState(today());
    const [pagesCount, setPagesCount] = useState('');
    const [linesCount, setLinesCount] = useState('');
    const [examinerName, setExaminerName] = useState('');

    // ── مودال الهدف (إضافة / تعديل) ──
    const [goalModal, setGoalModal] = useState<{ open: boolean; type: ExamType; editing: ExamGoal | null } | null>(null);
    const [goalTitle,    setGoalTitle]    = useState('');
    const [goalStart,    setGoalStart]    = useState(today());
    const [goalEnd,      setGoalEnd]      = useState('');
    const [goalSessions, setGoalSessions] = useState<number | ''>('');

    // ── مودال إنهاء الهدف ──
    const [completeModal, setCompleteModal] = useState<ExamGoal | null>(null);
    const [completedByName, setCompletedByName] = useState('');

    // ── مودال الرسم البياني لمستوى الطالب بالأسطر ──
    const [chartModalTab, setChartModalTab] = useState<ExamType | null>(null);

    // ── فتح مودال الاختبار (إضافة) ──
    const openExamModal = (type: ExamType, goalId: string) => {
        const defaultExaminer = isDirector
            ? (studentTeacherName || user?.displayName || '')
            : (user?.teacherName || user?.displayName || '');
        setSurahName(''); setExamDate(today()); setExamGrade('ممتاز');
        setPagesCount(''); setLinesCount('');
        setExaminerName(defaultExaminer);
        setExamModal({ open: true, type, goalId, editingExam: null });
        // افتح قائمة الهدف تلقائياً
        setExpandedGoals(p => ({ ...p, [goalId]: true }));
    };

    // ── فتح مودال تعديل الاختبار (للمدير والمشرف) ──
    const openEditExamModal = (exam: ExamRecord) => {
        const resolvedType = (EXAM_TYPES.includes(exam.type as ExamType) ? exam.type : activeTab) as ExamType;
        setSurahName(exam.surah || '');
        setExamGrade(exam.grade || 'ممتاز');
        setExamDate(exam.date || today());
        setPagesCount(exam.pagesCount !== null && exam.pagesCount !== undefined ? String(exam.pagesCount) : '');
        setLinesCount(exam.linesCount !== null && exam.linesCount !== undefined ? String(exam.linesCount) : '');
        setExaminerName(exam.recordedBy || '');
        setExamModal({ open: true, type: resolvedType, goalId: exam.goalId || '', editingExam: exam });
    };

    // ── حفظ الاختبار (إضافة أو تعديل) ──
    const handleSaveExam = () => {
        if (!examModal) return;
        if (!surahName.trim()) return alert('أدخل اسم السورة');
        if (!examDate.trim()) return alert('أدخل التاريخ');

        const editing = examModal.editingExam;
        const showPages = Boolean(editing) || !isTalqeenGroup;
        const showLines = Boolean(editing) || !isPagesOnlyGroup;

        if (!showPages && showLines) {
            if (!linesCount.trim()) return alert('أدخل عدد الأسطر');
        } else if (showPages && !showLines) {
            if (!pagesCount.trim()) return alert('أدخل عدد الصفحات');
        } else if (!pagesCount.trim() && !linesCount.trim()) {
            return alert('أدخل عدد الصفحات أو عدد الأسطر');
        }

        const nextPages = showPages && pagesCount.trim() ? Number(pagesCount) : null;
        const nextLines = showLines && linesCount.trim() ? Number(linesCount) : null;

        if (editing) {
            updateExam.mutate({
                id: editing.id,
                data: {
                    surah: surahName.trim(),
                    type: examModal.type,
                    grade: examGrade,
                    date: examDate,
                    pagesCount: nextPages,
                    linesCount: nextLines,
                    ...(isDirector ? { recordedBy: examinerName.trim() || undefined } : {}),
                },
            });
            setExamModal(null);
            return;
        }

        const recordedBy = isDirector
            ? (examinerName.trim() || undefined)
            : (user?.teacherName || user?.displayName || undefined);
        addExam.mutate({
            studentId: student.id,
            surah: surahName.trim(),
            type: examModal.type,
            grade: examGrade,
            date: examDate,
            goalId: examModal.goalId || null,
            pagesCount: nextPages,
            linesCount: nextLines,
            recordedBy,
        });
        setExamModal(null);
    };

    // ── فتح مودال الهدف ──
    const openGoalModal = useCallback((type: ExamType, existing: ExamGoal | null = null) => {
        setGoalModal({ open: true, type, editing: existing });
        setGoalTitle(existing?.title || '');
        setGoalStart(existing?.startDate || today());
        setGoalSessions(existing?.sessionsCount ?? '');
        setGoalEnd(existing?.endDate || '');
    }, []);

    const handleSessionsChange = (val: string) => {
        const n = val === '' ? '' : Math.max(1, parseInt(val) || 1);
        setGoalSessions(n);
        if (n !== '' && goalStart) setGoalEnd(calcEndDate(goalStart, n as number));
    };

    const handleGoalStartChange = (val: string) => {
        setGoalStart(val);
        if (goalSessions !== '' && val) setGoalEnd(calcEndDate(val, goalSessions as number));
    };

    const handleSaveGoal = () => {
        if (!goalModal) return;
        if (!goalTitle.trim()) return alert('أدخل عنوان الهدف');
        if (!goalEnd) return alert('أدخل تاريخ النهاية أو عدد الحصص');
        const payload = {
            studentId: student.id,
            examType: goalModal.type,
            title: goalTitle,
            startDate: goalStart,
            endDate: goalEnd,
            sessionsCount: goalSessions === '' ? undefined : goalSessions as number,
        };
        if (goalModal.editing) {
            updateGoal.mutate({ id: goalModal.editing.id, data: payload });
        } else {
            addGoal.mutate(payload);
        }
        setGoalModal(null);
    };

    // ── إنهاء الهدف ──
    const handleCompleteGoal = () => {
        if (!completeModal) return;
        if (!completedByName.trim()) return alert('أدخل اسم المعلم/المعلمة');
        updateGoal.mutate({
            id: completeModal.id,
            data: {
                isCompleted: true,
                completedBy: completedByName.trim(),
                completedAt: new Date().toISOString(),
            },
        });
        setCompleteModal(null);
        setCompletedByName('');
    };

    // ── الأهداف حسب النوع النشط ──
    const activeGoals: ExamGoal[] = goals.filter((g) => g.examType === activeTab);
    const activeGoalCount = (type: ExamType) => goals.filter((g) => g.examType === type).length;
    const cfg = TYPE_CONFIG[activeTab];

    // ── الاختبارات غير المصنفة (التي لا يوجد هدف من نفس نوعها) ──
    // ملحوظة: طالما ميزة الأهداف موقوفة، تظهر كل الاختبارات هنا حتى لو كانت
    // مسجّلة قديماً تحت هدف (goalId)، لأن بطاقات الأهداف لا تُعرض أصلاً الآن.
    const unclassifiedExams = exams
        .filter((e) => (GOALS_FEATURE_ENABLED ? !e.goalId : true) && e.type === activeTab)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // عرض قائمة الاختبارات مفصولة حسب كل شهر وملوّنة بلونه مع إظهار اسم المُدرّسة
    const renderExamList = (examList: ExamRecord[], allowEdit: boolean) => {
        const monthGroups: { monthKey: string; label: string; theme: ReturnType<typeof getMonthTheme>; items: ExamRecord[] }[] = [];
        const groupMap = new Map<string, number>();

        examList.forEach((exam) => {
            const monthKey = getMonthKey(exam.date) || 'unknown';
            const existingIdx = groupMap.get(monthKey);
            if (existingIdx !== undefined) {
                monthGroups[existingIdx].items.push(exam);
            } else {
                groupMap.set(monthKey, monthGroups.length);
                monthGroups.push({
                    monthKey,
                    label: monthKey === 'unknown' ? 'غير محدد' : formatMonthTitle(monthKey),
                    theme: getMonthTheme(monthKey),
                    items: [exam],
                });
            }
        });

        return (
            <div className="space-y-4">
                {monthGroups.map((group) => (
                    <div key={group.monthKey} className="space-y-2">
                        <div className="flex items-center gap-2">
                            <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-0.5 rounded-full border shrink-0", group.theme.badge)}>
                                <span className={cn("w-2 h-2 rounded-full", group.theme.dot)} />
                                <span>{group.label}</span>
                                <span className="opacity-75 font-sans">({group.items.length})</span>
                            </span>
                            <div className="h-px flex-1 bg-gray-200/80" />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {group.items.map((exam) => {
                                const monthKey = getMonthKey(exam.date);
                                const theme = getMonthTheme(monthKey);
                                const teacherName = exam.recordedBy;

                                return (
                                    <div
                                        key={exam.id}
                                        className={cn(
                                            "p-3 rounded-[16px] border shadow-sm hover:shadow-md transition-all flex flex-col gap-2",
                                            theme.card
                                        )}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-black text-gray-900 text-sm truncate">{exam.surah}</span>
                                                <span className={cn("text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0", gradeColor(exam.grade))}>
                                                    {exam.grade}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {allowEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditExamModal(exam)}
                                                        className="w-6 h-6 text-blue-500 hover:text-blue-700 flex items-center justify-center rounded-md hover:bg-white/70"
                                                        title="تعديل الاختبار"
                                                    >
                                                        <Pencil size={11} />
                                                    </button>
                                                )}
                                                {(user?.role === 'director' || (user?.role === 'teacher' && isDeletableByTeacher(exam))) && (
                                                    <button onClick={() => deleteExam.mutate(exam.id)} className="w-6 h-6 text-gray-400 hover:text-red-500 flex items-center justify-center rounded-md hover:bg-white/70" title="حذف (اليوم فقط)">
                                                        <Trash2 size={11} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 border-t border-black/5 pt-1.5">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-[10px] font-bold bg-white/80 text-gray-600 px-2 py-0.5 rounded-lg border border-black/5">{exam.type}</span>
                                                {measureLabel(exam) && (
                                                    <span className="text-[10px] font-bold bg-white/80 text-indigo-600 px-2 py-0.5 rounded-lg border border-indigo-100">{measureLabel(exam)}</span>
                                                )}
                                            </div>
                                            <span className={cn("inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0", theme.badge)}>
                                                <span className={cn("w-1.5 h-1.5 rounded-full", theme.dot)} />
                                                {exam.date}
                                            </span>
                                        </div>

                                        {teacherName && (
                                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-600 bg-white/70 px-2.5 py-1 rounded-lg border border-black/5 w-fit">
                                                <User size={10} className="text-gray-400 shrink-0" />
                                                <span>المعلمة: {teacherName}</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="space-y-4">

            {/* ═══ تبويبات الأنواع ═══ */}
            <div className="flex gap-2 bg-gray-100 p-1.5 rounded-2xl">
                {EXAM_TYPES.map(type => {
                    const c = TYPE_CONFIG[type];
                    const goalCount = activeGoalCount(type);
                    const examCount = exams.filter((e) => e.type === type).length;
                    const isActive = activeTab === type;
                    return (
                        <button
                            key={type}
                            onClick={() => setActiveTab(type)}
                            className={cn(
                                "flex-1 py-2.5 px-2 rounded-xl text-xs font-black transition-all duration-200 flex flex-col items-center gap-1",
                                isActive ? c.tabActive : "text-gray-400 hover:text-gray-600"
                            )}
                        >
                            <span>{type}</span>
                            <div className="flex items-center gap-1">
                                {GOALS_FEATURE_ENABLED && (
                                    <span className={cn(
                                        "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                                        isActive ? "bg-white/25 text-white" : "bg-gray-200 text-gray-400"
                                    )}>
                                        {goalCount} هدف
                                    </span>
                                )}
                                <span className={cn(
                                    "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                                    isActive ? "bg-white/20 text-white" : "bg-gray-200 text-gray-400"
                                )}>
                                    {examCount} اختبار
                                </span>
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* زر إضافة هدف جديد (في الأعلى) — الأهداف موقوفة مؤقتاً */}
            {GOALS_FEATURE_ENABLED && canEdit && (
                <button
                    onClick={() => openGoalModal(activeTab)}
                    className={cn(
                        "w-full py-3 rounded-2xl border-2 border-dashed text-sm font-bold flex items-center justify-center gap-2 transition-all hover:border-solid",
                        cfg.color, cfg.border, cfg.bg, "hover:bg-white"
                    )}
                >
                    <Plus size={15} />
                    إضافة هدف جديد في «{activeTab}»
                </button>
            )}

            {/* زر تسجيل اختبار مباشر (بدون هدف) — يظهر طالما الأهداف موقوفة */}
            {!GOALS_FEATURE_ENABLED && canEdit && (
                <button
                    onClick={() => openExamModal(activeTab, '')}
                    className={cn(
                        "w-full py-3 rounded-2xl border-2 border-dashed text-sm font-bold flex items-center justify-center gap-2 transition-all hover:border-solid",
                        cfg.color, cfg.border, cfg.bg, "hover:bg-white"
                    )}
                >
                    <Plus size={15} />
                    تسجيل اختبار «{activeTab}»
                </button>
            )}

            {/* ═══ قائمة الأهداف للنوع النشط — الأهداف موقوفة مؤقتاً ═══ */}
            <div className="space-y-3">
                {!GOALS_FEATURE_ENABLED && unclassifiedExams.length === 0 && (
                    <div className={cn("rounded-2xl border-2 border-dashed p-6 text-center", cfg.border)}>
                        <Target size={28} className={cn("mx-auto mb-2 opacity-40", cfg.color)} />
                        <p className="text-sm font-bold text-gray-400">لا توجد اختبارات مسجّلة لهذا النوع بعد</p>
                    </div>
                )}

                {GOALS_FEATURE_ENABLED && activeGoals.length === 0 && (
                    <div className={cn("rounded-2xl border-2 border-dashed p-6 text-center", cfg.border)}>
                        <Target size={28} className={cn("mx-auto mb-2 opacity-40", cfg.color)} />
                        <p className="text-sm font-bold text-gray-400">لا توجد أهداف لهذا النوع بعد</p>
                        <p className="text-xs text-gray-300 mt-1">أضف هدفاً لتبدأ تسجيل الاختبارات</p>
                    </div>
                )}

                {GOALS_FEATURE_ENABLED && activeGoals.map((goal) => {
                    const goalExams = exams
                        .filter((e) => e.goalId === goal.id)
                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                    const isOpen = expandedGoals[goal.id] ?? false;
                    const dl = goal.isCompleted ? null : daysLeft(goal.endDate);

                    return (
                        <div
                            key={goal.id}
                            className={cn(
                                "rounded-[22px] border overflow-hidden shadow-sm transition-all",
                                goal.isCompleted ? "border-green-300" : cfg.border
                            )}
                        >
                            {/* ── رأس الهدف ── */}
                            <div className={cn(
                                "p-4",
                                goal.isCompleted ? "bg-green-600" : cfg.headerBg
                            )}>
                                {/* السطر الأول والثاني */}
                                <div className="flex flex-col gap-3">
                                    {/* العنوان */}
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center shrink-0">
                                            {goal.isCompleted
                                                ? <CheckCircle size={14} className="text-white" />
                                                : <Target size={14} className="text-white" />
                                            }
                                        </div>
                                        <p className="text-white font-black text-sm truncate">{goal.title}</p>
                                    </div>

                                    {/* أزرار التحكم */}
                                    <div className="flex items-center gap-1 shrink-0">
                                        {canEdit && !goal.isCompleted && (
                                            <>
                                                {/* زر إضافة اختبار */}
                                                <button
                                                    onClick={() => openExamModal(activeTab, goal.id)}
                                                    className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-white text-gray-700 hover:bg-white/90 transition-colors shadow-sm"
                                                >
                                                    <Plus size={11} /> اختبار
                                                </button>
                                                {/* زر إنهاء الهدف */}
                                                <button
                                                    onClick={() => { setCompleteModal(goal); setCompletedByName(user?.teacherName || user?.displayName || ''); }}
                                                    className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                                                    title="وضع علامة إنهاء"
                                                >
                                                    <CheckCircle size={11} /> إنهاء
                                                </button>
                                                {/* تعديل */}
                                                <button
                                                    onClick={() => openGoalModal(activeTab, goal)}
                                                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                                                    title="تعديل الهدف"
                                                >
                                                    <Pencil size={12} />
                                                </button>
                                            </>
                                        )}
                                        {/* حذف */}
                                        {user?.role === 'director' && (
                                            <button
                                                onClick={() => { if (confirm('حذف الهدف وكل اختباراته؟')) deleteGoal.mutate(goal.id); }}
                                                className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/20 hover:bg-red-400/60 text-white transition-colors"
                                                title="حذف"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        )}
                                        {/* فتح / إغلاق */}
                                        <button
                                            onClick={() => toggleGoal(goal.id)}
                                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                                        >
                                            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </button>
                                    </div>
                                </div>

                                {/* معلومات الهدف */}
                                <div className="mt-3 bg-white/15 rounded-xl p-3 space-y-2">
                                    {goal.isCompleted ? (
                                        <div className="flex items-center gap-2">
                                            <CheckCircle size={14} className="text-white" />
                                            <span className="text-white font-black text-xs">
                                                تم الإنهاء بواسطة: {goal.completedBy}
                                            </span>
                                            {goal.completedAt && (
                                                <span className="text-white/60 text-[10px] font-bold mr-auto">
                                                    {fmt(goal.completedAt.split('T')[0])}
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                                            <span className="flex items-center gap-1 text-white/80 text-[10px] font-bold">
                                                <CalendarDays size={10} /> {fmt(goal.startDate)}
                                            </span>
                                            <span className="text-white/40">→</span>
                                            <span className="flex items-center gap-1 text-white/80 text-[10px] font-bold">
                                                <CalendarDays size={10} /> {fmt(goal.endDate)}
                                            </span>
                                            {goal.sessionsCount && (
                                                <span className="flex items-center gap-1 text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">
                                                    <BookOpen size={9} /> {goal.sessionsCount} حصة
                                                </span>
                                            )}
                                            {dl && (
                                                <span className={cn("text-[10px] font-black px-2 py-0.5 rounded-full border mr-auto", dl.cls)}>
                                                    {dl.label}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                    {/* عدد الاختبارات */}
                                    <div className="flex items-center gap-2 pt-1 border-t border-white/20">
                                        <span className="text-white/60 text-[10px] font-bold">
                                            {goalExams.length} اختبار مسجّل
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* ── قائمة الاختبارات المنسدلة ── */}
                            {isOpen && (
                                <div className={cn("p-3", goal.isCompleted ? "bg-green-50/40" : cfg.listBg)}>
                                    {goalExams.length === 0 ? (
                                        <p className="text-center py-5 text-gray-400 text-xs font-bold">
                                            لا توجد اختبارات مسجّلة
                                        </p>
                                    ) : (
                                        renderExamList(goalExams, canEditExamDetails && !goal.isCompleted)
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* ── قسم الاختبارات غير المصنفة (التي تظهر دائماً في حال وجودها) ── */}
                {unclassifiedExams.length > 0 && (
                    <div className="rounded-[22px] border border-gray-200 overflow-hidden shadow-sm transition-all bg-gray-50">
                        <div 
                            className="p-4 bg-gray-200 cursor-pointer flex items-center justify-between"
                            onClick={() => setShowUnclassified(!showUnclassified)}
                        >
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 bg-white/50 rounded-lg flex items-center justify-center shrink-0">
                                    <BookOpen size={14} className="text-gray-600" />
                                </div>
                                <p className="text-gray-800 font-black text-sm">
                                    {GOALS_FEATURE_ENABLED ? '📂 اختبارات غير مصنفة' : 'الاختبارات المسجّلة'}
                                    <span className="text-[10px] bg-white text-gray-600 px-2 py-0.5 rounded-full mr-2">
                                        {unclassifiedExams.length} اختبار
                                    </span>
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setChartModalTab(activeTab);
                                    }}
                                    title="الرسم البياني لمستوى الطالب بالأسطر"
                                    aria-label="الرسم البياني لمستوى الطالب بالأسطر"
                                    className={cn(
                                        "h-7 px-2 flex items-center gap-1 rounded-lg bg-white hover:bg-white/90 text-[11px] font-black shadow-sm transition-colors",
                                        cfg.color
                                    )}
                                >
                                    <BarChart3 size={14} />
                                    <span className="hidden sm:inline">رسم بياني</span>
                                </button>
                                <button
                                    type="button"
                                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/50 hover:bg-white text-gray-600 transition-colors"
                                >
                                    {showUnclassified ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                </button>
                            </div>
                        </div>
                        
                        {showUnclassified && (
                            <div className="p-3 bg-gray-50/60">
                                {renderExamList(unclassifiedExams, canEditExamDetails)}
                            </div>
                        )}
                    </div>
                )}

            </div>


            {/* ═══════════════════════════════════════
                مودال تسجيل / تعديل اختبار
            ════════════════════════════════════════ */}
            {examModal?.open && (() => {
                const isEditingExam = Boolean(examModal.editingExam);
                const showPagesField = isEditingExam || !isTalqeenGroup;
                const showLinesField = isEditingExam || !isPagesOnlyGroup;
                const isSavingExam = addExam.isPending || updateExam.isPending;

                return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={e => { if (e.target === e.currentTarget) setExamModal(null); }}>
                    <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-[28px] shadow-2xl overflow-hidden" style={{ animation: 'popIn 0.2s ease-out' }}>
                        <div className={cn("px-6 pt-6 pb-5", TYPE_CONFIG[examModal.type].headerBg)}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-black text-white text-base">
                                        {isEditingExam ? 'تعديل الاختبار' : 'تسجيل اختبار'}
                                    </h3>
                                    <p className="text-white/70 text-xs font-bold mt-0.5">النوع: {examModal.type}</p>
                                </div>
                                <button onClick={() => setExamModal(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors">
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="px-6 py-5 space-y-4">
                            {isEditingExam && (
                                <div>
                                    <label className="text-xs font-bold text-gray-500 block mb-1.5">نوع الاختبار</label>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {EXAM_TYPES.map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setExamModal(prev => prev ? { ...prev, type: t } : prev)}
                                                className={cn(
                                                    "h-10 rounded-xl text-[11px] font-bold border transition-all",
                                                    examModal.type === t
                                                        ? cn(TYPE_CONFIG[t].activeBg, "text-white border-transparent shadow-sm")
                                                        : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                                                )}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">اسم السورة / الجزء</label>
                                <input
                                    type="text" value={surahName}
                                    onChange={e => setSurahName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSaveExam()}
                                    placeholder="مثال: من 1 إلى 30 الحاقة"
                                    autoFocus
                                    className="w-full h-12 rounded-xl px-4 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:bg-white transition-all"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">
                                    {!showPagesField && showLinesField ? (
                                        'عدد الأسطر'
                                    ) : showPagesField && !showLinesField ? (
                                        'عدد الصفحات'
                                    ) : (
                                        <>
                                            عدد الصفحات أو عدد الأسطر <span className="text-gray-400 font-normal">(أدخل واحداً منهما)</span>
                                        </>
                                    )}
                                </label>
                                <div className={cn("grid gap-3", !showPagesField || !showLinesField ? "grid-cols-1" : "grid-cols-2")}>
                                    {showPagesField && (
                                        <input
                                            type="number" min="0" inputMode="numeric"
                                            value={pagesCount}
                                            onChange={e => setPagesCount(e.target.value)}
                                            onKeyDown={e => e.key === 'Enter' && handleSaveExam()}
                                            placeholder="عدد الصفحات"
                                            className="w-full h-12 rounded-xl px-3 text-sm text-center font-bold border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:bg-white transition-all"
                                        />
                                    )}
                                    {showLinesField && (
                                        <input
                                            type="number" min="0" inputMode="numeric"
                                            value={linesCount}
                                            onChange={e => setLinesCount(e.target.value)}
                                            onKeyDown={e => e.key === 'Enter' && handleSaveExam()}
                                            placeholder="عدد الأسطر"
                                            className="w-full h-12 rounded-xl px-3 text-sm text-center font-bold border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:bg-white transition-all"
                                        />
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">التقدير</label>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {(['ممتاز', 'جيد جداً', 'جيد', 'يعاد'] as const).map(g => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => setExamGrade(g)}
                                            className={cn(
                                                "h-11 rounded-xl text-[11px] font-bold border transition-all",
                                                examGrade === g
                                                    ? cn(TYPE_CONFIG[examModal.type].activeBg, "text-white border-transparent shadow-sm")
                                                    : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                                            )}
                                        >
                                            {g}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">📅 التاريخ</label>
                                <input type="date" value={examDate} onChange={e => setExamDate(e.target.value)} className="w-full h-11 rounded-xl px-3 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 cursor-pointer" />
                            </div>

                            {isDirector && (
                                <div>
                                    <label className="text-xs font-bold text-gray-500 block mb-1.5">👩‍🏫 المُدرّسة / المختبرة</label>
                                    <select
                                        value={examinerName}
                                        onChange={e => setExaminerName(e.target.value)}
                                        className="w-full h-11 rounded-xl px-3 text-sm font-bold border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300"
                                    >
                                        {!examinerOptions.includes(examinerName) && examinerName && (
                                            <option value={examinerName}>{examinerName}</option>
                                        )}
                                        {examinerOptions.map((name) => (
                                            <option key={name} value={name}>{name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="flex gap-3 pt-1">
                                <Button onClick={handleSaveExam} disabled={isSavingExam} className={cn("flex-1 h-12 text-sm font-bold rounded-xl", TYPE_CONFIG[examModal.type].activeBg)}>
                                    {isSavingExam ? 'جاري الحفظ...' : isEditingExam ? '✓ حفظ التعديلات' : '✓ حفظ الاختبار'}
                                </Button>
                                <button onClick={() => setExamModal(null)} className="px-5 h-12 rounded-xl text-sm font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
                );
            })()}


            {/* ═══════════════════════════════════════
                مودال إنهاء الهدف
            ════════════════════════════════════════ */}
            {completeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={e => { if (e.target === e.currentTarget) setCompleteModal(null); }}>
                    <div className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl overflow-hidden" style={{ animation: 'slideUp 0.25s cubic-bezier(0.34,1.56,0.64,1)' }}>
                        <div className="bg-green-600 px-6 pt-6 pb-5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-black text-white text-base">إنهاء الهدف</h3>
                                    <p className="text-white/70 text-xs font-bold mt-0.5 max-w-[200px] truncate">{completeModal.title}</p>
                                </div>
                                <button onClick={() => setCompleteModal(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30">
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="px-6 py-5 space-y-4">
                            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
                                <CheckCircle size={28} className="text-green-500 mx-auto mb-1" />
                                <p className="text-sm font-bold text-green-700">تأكيد إنهاء هذا الهدف</p>
                                <p className="text-xs text-green-500 mt-0.5">لن تتمكن من تعديل الاختبارات بعد الإنهاء</p>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">اسم المعلم/المعلمة الذي أنهى الهدف</label>
                                <input
                                    type="text"
                                    value={completedByName}
                                    onChange={e => setCompletedByName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleCompleteGoal()}
                                    placeholder="أ. محمد أحمد"
                                    autoFocus
                                    className="w-full h-12 rounded-xl px-4 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-300 focus:bg-white transition-all"
                                />
                            </div>
                            <div className="flex gap-3">
                                <Button
                                    onClick={handleCompleteGoal}
                                    disabled={updateGoal.isPending}
                                    className="flex-1 h-12 text-sm font-bold rounded-xl bg-green-600 hover:bg-green-700"
                                >
                                    {updateGoal.isPending ? 'جاري الحفظ...' : '✓ تأكيد الإنهاء'}
                                </Button>
                                <button onClick={() => setCompleteModal(null)} className="px-5 h-12 rounded-xl text-sm font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* ═══════════════════════════════════════
                مودال إضافة / تعديل هدف
            ════════════════════════════════════════ */}
            {goalModal?.open && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm p-4" onClick={e => { if (e.target === e.currentTarget) setGoalModal(null); }}>
                    <div className="w-full max-w-md bg-white rounded-[28px] shadow-2xl overflow-hidden" style={{ animation: 'slideUp 0.25s cubic-bezier(0.34,1.56,0.64,1)' }}>
                        <div className={cn("px-6 pt-6 pb-5", TYPE_CONFIG[goalModal.type].headerBg)}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-black text-white text-base">
                                        {goalModal.editing ? 'تعديل الهدف' : 'إضافة هدف جديد'}
                                    </h3>
                                    <p className="text-white/70 text-xs font-bold mt-0.5">النوع: {goalModal.type}</p>
                                </div>
                                <button onClick={() => setGoalModal(null)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30">
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="px-6 py-5 space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">عنوان الهدف</label>
                                <input type="text" value={goalTitle} onChange={e => setGoalTitle(e.target.value)} placeholder="مثال: إنهاء مراجعة جزء عم" autoFocus className="w-full h-12 rounded-xl px-4 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 block mb-1.5">📅 تاريخ البداية</label>
                                    <input type="date" value={goalStart} onChange={e => handleGoalStartChange(e.target.value)} className="w-full h-12 rounded-xl px-3 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 cursor-pointer" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 block mb-1.5">
                                        <BookOpen size={10} className="inline ml-1" />عدد الحصص
                                        <span className="text-[9px] text-gray-400 mr-1">(يحسب النهاية)</span>
                                    </label>
                                    <input type="number" min="1" value={goalSessions} onChange={e => handleSessionsChange(e.target.value)} placeholder="20" className="w-full h-12 rounded-xl px-3 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 text-center font-bold" />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 block mb-1.5">🏁 تاريخ النهاية المتوقع <span className="text-[9px] text-gray-400">(الخميس والجمعة إجازة)</span></label>
                                <input type="date" value={goalEnd} onChange={e => setGoalEnd(e.target.value)} min={goalStart} className="w-full h-12 rounded-xl px-3 text-sm border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-300 cursor-pointer" />
                                {goalEnd && <p className="text-[10px] text-gray-400 mt-1 text-center font-bold">{fmt(goalEnd)}</p>}
                            </div>
                            <div className="flex gap-3 pt-1">
                                <Button onClick={handleSaveGoal} disabled={addGoal.isPending || updateGoal.isPending} className={cn("flex-1 h-12 text-sm font-bold rounded-xl", TYPE_CONFIG[goalModal.type].activeBg)}>
                                    {addGoal.isPending || updateGoal.isPending ? 'جاري الحفظ...' : '✓ حفظ الهدف'}
                                </Button>
                                <button onClick={() => setGoalModal(null)} className="px-5 h-12 rounded-xl text-sm font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">إلغاء</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══════════════════════════════════════
                مودال الرسم البياني لمستوى الطالب بالأسطر
            ════════════════════════════════════════ */}
            {chartModalTab && (
                <StudentExamChartModal
                    studentName={student.fullName}
                    enrollmentDate={student.enrollmentDate}
                    exams={exams}
                    activeChartType={chartModalTab}
                    onSelectType={setChartModalTab}
                    onClose={() => setChartModalTab(null)}
                />
            )}

            <style>{`
                @keyframes slideUp {
                    from { transform: translateY(60px); opacity: 0; }
                    to   { transform: translateY(0); opacity: 1; }
                }
                @keyframes popIn {
                    from { transform: scale(0.95); opacity: 0; }
                    to   { transform: scale(1); opacity: 1; }
                }
            `}</style>
        </div>
    );
}

interface ChartPoint {
    id: string;
    label: string;
    subLabel: string;
    detailTitle: string;
    lines: number;
    badge?: string;
}

const parseIsoDatePrefix = (raw?: string | null): string => {
    if (!raw) return '';
    const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : '';
};

const buildMonthRange = (startMonth: string, endMonth: string): string[] => {
    const [sy, sm] = startMonth.split('-').map(Number);
    const [ey, em] = endMonth.split('-').map(Number);
    if (!sy || !sm || !ey || !em) return [];
    const months: string[] = [];
    let y = sy;
    let m = sm;
    // حد أقصى 120 شهراً لحماية الواجهة من أي تاريخ إدخال غير منطقي
    while ((y < ey || (y === ey && m <= em)) && months.length < 120) {
        months.push(`${y}-${String(m).padStart(2, '0')}`);
        m += 1;
        if (m > 12) {
            m = 1;
            y += 1;
        }
    }
    return months;
};

function StudentExamChartModal({
    studentName,
    enrollmentDate,
    exams,
    activeChartType,
    onSelectType,
    onClose,
}: {
    studentName: string;
    enrollmentDate?: string;
    exams: ExamRecord[];
    activeChartType: ExamType;
    onSelectType: (type: ExamType) => void;
    onClose: () => void;
}) {
    const [chartMode, setChartMode] = useState<'monthly' | 'exam'>('monthly');
    const [activeIdx, setActiveIdx] = useState<number | null>(null);
    const chartScrollRef = useRef<HTMLDivElement>(null);

    const hex = TYPE_CHART_HEX[activeChartType];
    const cfg = TYPE_CONFIG[activeChartType];

    const todayStr = today();
    const currentMonth = todayStr.slice(0, 7);
    const enrollIso = parseIsoDatePrefix(enrollmentDate);

    // فلترة اختبارات النوع المختار حتى اليوم الحالي وترتيبها تصاعدياً (من الأقدم للأحدث)
    const typeExams = exams
        .filter((e) => {
            if (e.type !== activeChartType) return false;
            const d = parseIsoDatePrefix(e.date);
            return !d || d <= todayStr;
        })
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // احتساب الممتاز والجيد جداً والجيد فقط — واستبعاد اليعاد تماماً
    const countedExams = typeExams.filter((e) => isPassedGrade(e.grade));
    const excludedRetakeCount = typeExams.filter((e) => (e.grade || '').trim() === 'يعاد').length;
    const measuredExams = countedExams.filter((e) => getExamLines(e) > 0);
    const unmeasuredCount = countedExams.length - measuredExams.length;

    const earliestExamIso = parseIsoDatePrefix(countedExams[0]?.date || typeExams[0]?.date);
    const rangeStartDate =
        enrollIso && earliestExamIso
            ? enrollIso <= earliestExamIso
                ? enrollIso
                : earliestExamIso
            : enrollIso || earliestExamIso || todayStr;
    const startMonth = rangeStartDate.slice(0, 7);

    const totalLines = countedExams.reduce((sum, e) => sum + getExamLines(e), 0);
    const avgLines = measuredExams.length > 0 ? Math.round(totalLines / measuredExams.length) : 0;
    const highestExam = measuredExams.reduce<ExamRecord | null>(
        (best, cur) => (!best || getExamLines(cur) > getExamLines(best) ? cur : best),
        null
    );
    const maxSingleLines = highestExam ? getExamLines(highestExam) : 0;

    // تجميع الأسطر شهرياً منذ دخول الطالب إلى اليوم الحالي (تشمل الأشهر ذات الصفر سطر)
    const monthlyPoints: ChartPoint[] = (() => {
        const monthMap = new Map<string, { total: number; count: number }>();
        for (const exam of countedExams) {
            const key = getMonthKey(exam.date);
            if (!key) continue;
            const prev = monthMap.get(key) || { total: 0, count: 0 };
            monthMap.set(key, {
                total: prev.total + getExamLines(exam),
                count: prev.count + 1,
            });
        }
        const allMonths = buildMonthRange(startMonth, currentMonth);
        return allMonths.map((monthKey) => {
            const info = monthMap.get(monthKey) || { total: 0, count: 0 };
            const [y, m] = monthKey.split('-').map(Number);
            const shortLabel =
                y && m
                    ? new Date(y, m - 1, 1).toLocaleDateString('ar-EG', { month: 'short', year: '2-digit' })
                    : 'غير محدد';
            return {
                id: monthKey,
                label: shortLabel,
                subLabel: info.count > 0 ? `${info.count} اختبار` : 'لا يوجد',
                detailTitle: formatMonthTitle(monthKey),
                lines: info.total,
                badge: info.count > 0 ? `${info.count} اختبار ناجح` : 'بدون اختبارات',
            };
        });
    })();

    const examPoints: ChartPoint[] = measuredExams.map((exam) => ({
        id: exam.id,
        label: exam.date ? exam.date.slice(5) : '',
        subLabel: exam.surah,
        detailTitle: `${exam.surah} · ${fmt(exam.date)}`,
        lines: getExamLines(exam),
        badge: exam.grade,
    }));

    const points = chartMode === 'monthly' ? monthlyPoints : examPoints;

    // أبعاد الرسم البياني (منطقة + خط متدرج)
    const svgW = Math.max(460, points.length * 64 + 64);
    const svgH = 210;
    const padLeft = 42;
    const padRight = 24;
    const padTop = 32;
    const padBottom = 38;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;
    const maxVal = Math.max(...points.map((p) => p.lines), 15);
    const scaleMax = Math.ceil(maxVal / 15) * 15;

    const coords = points.map((pt, i) => {
        const x =
            points.length === 1
                ? padLeft + plotW / 2
                : padLeft + (i / (points.length - 1)) * plotW;
        const y = padTop + plotH - (pt.lines / scaleMax) * plotH;
        return { x, y, pt };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const areaPath =
        coords.length > 0
            ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + plotH} L ${coords[0].x} ${padTop + plotH} Z`
            : '';

    const currentMonthIdx = points.findIndex((p) => p.id === currentMonth);
    const defaultIdx =
        chartMode === 'monthly' && currentMonthIdx !== -1
            ? currentMonthIdx
            : coords.length > 0
            ? coords.length - 1
            : null;
    const selectedIndex =
        activeIdx !== null && activeIdx < coords.length ? activeIdx : defaultIdx;
    const selectedCoord = selectedIndex !== null ? coords[selectedIndex] : null;
    const gradId = `exam-area-grad-${activeChartType === 'جديد' ? 'new' : activeChartType === 'ماضي قريب' ? 'near' : 'far'}`;

    useEffect(() => {
        setActiveIdx(null);
        const frame = requestAnimationFrame(() => {
            const el = chartScrollRef.current;
            if (el) {
                el.scrollLeft = el.scrollWidth;
            }
        });
        return () => cancelAnimationFrame(frame);
    }, [activeChartType, chartMode, points.length]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className="w-full max-w-2xl max-h-[92vh] bg-white rounded-[28px] shadow-2xl overflow-hidden flex flex-col"
                style={{ animation: 'popIn 0.2s ease-out' }}
            >
                {/* الرأس */}
                <div className={cn("px-5 py-4 text-white flex items-center justify-between shrink-0", cfg.headerBg)}>
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                            <BarChart3 size={18} className="text-white" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="font-black text-base sm:text-lg leading-snug">
                                {studentName}
                            </h3>
                            <p className="text-[11px] sm:text-xs text-white/85 font-bold mt-0.5">
                                من {fmt(rangeStartDate)} إلى {fmt(todayStr)}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors shrink-0"
                    >
                        <X size={15} />
                    </button>
                </div>

                {/* تبويبات: جديد / ماضي قريب / ماضي بعيد */}
                <div className="px-5 pt-3 pb-2 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex gap-1.5 bg-gray-200/70 p-1 rounded-xl flex-1 min-w-[240px]">
                        {EXAM_TYPES.map((type) => {
                            const tCount = exams.filter((e) => e.type === type && isPassedGrade(e.grade)).length;
                            const isSel = activeChartType === type;
                            return (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => {
                                        onSelectType(type);
                                        setActiveIdx(null);
                                    }}
                                    className={cn(
                                        "flex-1 py-1.5 px-2 rounded-lg text-[11px] font-black transition-all flex items-center justify-center gap-1",
                                        isSel ? TYPE_CONFIG[type].tabActive : "text-gray-500 hover:text-gray-700"
                                    )}
                                >
                                    <span>{type}</span>
                                    <span
                                        className={cn(
                                            "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                                            isSel ? "bg-white/25 text-white" : "bg-white text-gray-500"
                                        )}
                                    >
                                        {tCount}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* تبديل شهري / كل اختبار */}
                    <div className="flex bg-gray-200/70 p-1 rounded-xl text-[11px] font-black">
                        <button
                            type="button"
                            onClick={() => {
                                setChartMode('monthly');
                                setActiveIdx(null);
                            }}
                            className={cn(
                                "px-2.5 py-1 rounded-lg transition-all",
                                chartMode === 'monthly' ? "bg-white text-gray-800 shadow-sm" : "text-gray-500"
                            )}
                        >
                            شهرياً
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setChartMode('exam');
                                setActiveIdx(null);
                            }}
                            className={cn(
                                "px-2.5 py-1 rounded-lg transition-all",
                                chartMode === 'exam' ? "bg-white text-gray-800 shadow-sm" : "text-gray-500"
                            )}
                        >
                            كل اختبار
                        </button>
                    </div>
                </div>

                {/* المحتوى */}
                <div className="p-5 overflow-y-auto space-y-4">
                    {/* بطاقات الملخص */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-3 text-center">
                            <p className="text-[10px] font-bold text-gray-400">إجمالي الأسطر المحتسبة</p>
                            <p className="text-base font-black text-gray-800 mt-0.5">{totalLines} سطر</p>
                            <p className="text-[10px] font-bold text-gray-400 mt-0.5">{formatLinesSummary(totalLines)}</p>
                        </div>
                        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-3 text-center">
                            <p className="text-[10px] font-bold text-gray-400">متوسط الاختبار</p>
                            <p className="text-base font-black text-gray-800 mt-0.5">{avgLines} سطر</p>
                            <p className="text-[10px] font-bold text-gray-400 mt-0.5">من {measuredExams.length} اختبار</p>
                        </div>
                        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-3 text-center">
                            <p className="text-[10px] font-bold text-gray-400">أعلى اختبار</p>
                            <p className="text-base font-black text-gray-800 mt-0.5">{maxSingleLines} سطر</p>
                            <p className="text-[10px] font-bold text-gray-400 mt-0.5 truncate">
                                {highestExam ? highestExam.surah : '—'}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-3 text-center">
                            <p className="text-[10px] font-bold text-gray-400">الاختبارات المحتسبة</p>
                            <p className="text-base font-black text-gray-800 mt-0.5">{countedExams.length} اختبار</p>
                            <p className="text-[10px] font-bold text-red-500 mt-0.5">
                                {excludedRetakeCount > 0 ? `مستبعد (يعاد): ${excludedRetakeCount}` : 'لا يوجد يعاد'}
                            </p>
                        </div>
                    </div>

                    {/* تنبيهات الحالات الخاصة */}
                    {unmeasuredCount > 0 && (
                        <div className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                            يوجد {unmeasuredCount} اختبار ناجح بدون عدد صفحات أو أسطر مسجّل، ولذلك لم يظهر في منحنى الأسطر.
                        </div>
                    )}

                    {/* الرسم البياني (منحنى ومساحة) */}
                    {coords.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center">
                            <BarChart3 size={30} className="mx-auto mb-2 text-gray-300" />
                            <p className="text-sm font-bold text-gray-500">
                                لا توجد اختبارات ناجحة مسجّلة بالأسطر في «{activeChartType}» بعد
                            </p>
                            {excludedRetakeCount > 0 && (
                                <p className="text-xs font-bold text-red-400 mt-1">
                                    يوجد {excludedRetakeCount} اختبار «يعاد» غير محسوب في المستوى
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
                            {/* بطاقة النقطة المحددة (تشبه بطاقة القراءة العائمة) */}
                            {selectedCoord && (
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-2 py-1.5 rounded-xl bg-gray-50 border border-gray-100">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span
                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: hex.main }}
                                        />
                                        <span className="text-xs font-black text-gray-800 truncate">
                                            {selectedCoord.pt.detailTitle}
                                        </span>
                                        {selectedCoord.pt.badge && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                                                {selectedCoord.pt.badge}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-white border border-gray-200 text-gray-800">
                                        {formatLinesSummary(selectedCoord.pt.lines)}
                                    </span>
                                </div>
                            )}

                            <div ref={chartScrollRef} className="overflow-x-auto" dir="ltr">
                                <svg
                                    viewBox={`0 0 ${svgW} ${svgH}`}
                                    className="w-full h-auto select-none"
                                    style={{ minWidth: svgW }}
                                >
                                    <defs>
                                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={hex.main} stopOpacity="0.28" />
                                            <stop offset="100%" stopColor={hex.main} stopOpacity="0.02" />
                                        </linearGradient>
                                    </defs>

                                    {/* خطوط الشبكة الأفقية */}
                                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                                        const y = padTop + plotH - ratio * plotH;
                                        const tickVal = Math.round(scaleMax * ratio);
                                        return (
                                            <g key={ratio}>
                                                <line
                                                    x1={padLeft}
                                                    y1={y}
                                                    x2={svgW - padRight}
                                                    y2={y}
                                                    stroke="#e5e7eb"
                                                    strokeWidth="1"
                                                />
                                                <text
                                                    x={padLeft - 6}
                                                    y={y + 3}
                                                    textAnchor="end"
                                                    fontSize="10"
                                                    fontWeight="700"
                                                    fill="#9ca3af"
                                                >
                                                    {tickVal}
                                                </text>
                                            </g>
                                        );
                                    })}

                                    {/* التعبئة المتدرجة أسفل المنحنى */}
                                    {coords.length >= 2 && (
                                        <path d={areaPath} fill={`url(#${gradId})`} />
                                    )}

                                    {/* خط المنحنى */}
                                    {coords.length >= 2 && (
                                        <path
                                            d={linePath}
                                            fill="none"
                                            stroke={hex.main}
                                            strokeWidth="2.8"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    )}

                                    {/* خط رأسي متقطع عند النقطة المحددة */}
                                    {selectedCoord && (
                                        <line
                                            x1={selectedCoord.x}
                                            y1={padTop}
                                            x2={selectedCoord.x}
                                            y2={padTop + plotH}
                                            stroke="#9ca3af"
                                            strokeWidth="1.2"
                                            strokeDasharray="3 3"
                                        />
                                    )}

                                    {/* النقاط + مناطق التمرير + تسميات المحور السيني */}
                                    {coords.map((c, idx) => {
                                        const isActive = idx === selectedIndex;
                                        const hitW = coords.length === 1 ? plotW : plotW / coords.length;
                                        return (
                                            <g
                                                key={c.pt.id}
                                                className="cursor-pointer"
                                                onClick={() => setActiveIdx(idx)}
                                            >
                                                <rect
                                                    x={c.x - hitW / 2}
                                                    y={padTop}
                                                    width={hitW}
                                                    height={plotH + padBottom}
                                                    fill="transparent"
                                                />
                                                {(isActive || coords.length <= 10) && (
                                                    <text
                                                        x={c.x}
                                                        y={c.y - 10}
                                                        textAnchor="middle"
                                                        fontSize="10"
                                                        fontWeight="800"
                                                        fill={isActive ? '#111827' : '#6b7280'}
                                                    >
                                                        {c.pt.lines} س
                                                    </text>
                                                )}
                                                <circle
                                                    cx={c.x}
                                                    cy={c.y}
                                                    r={isActive ? 6 : 3.5}
                                                    fill={isActive ? hex.main : '#ffffff'}
                                                    stroke={hex.main}
                                                    strokeWidth={isActive ? 2.5 : 1.8}
                                                />
                                                <text
                                                    x={c.x}
                                                    y={padTop + plotH + 17}
                                                    textAnchor="middle"
                                                    fontSize="10"
                                                    fontWeight={isActive ? '800' : '600'}
                                                    fill={isActive ? '#111827' : '#6b7280'}
                                                >
                                                    {c.pt.label}
                                                </text>
                                            </g>
                                        );
                                    })}
                                </svg>
                            </div>
                        </div>
                    )}

                    {/* تفاصيل الاختبارات المحتسبة (من الأقدم للأحدث) */}
                    {measuredExams.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs font-black text-gray-600">
                                تفاصيل الاختبارات المحتسبة ({measuredExams.length})
                            </p>
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                                {measuredExams.map((exam) => {
                                    const lines = getExamLines(exam);
                                    const pct = maxSingleLines > 0 ? Math.round((lines / maxSingleLines) * 100) : 0;
                                    return (
                                        <div
                                            key={exam.id}
                                            className="rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-2 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="font-bold text-gray-800 truncate">{exam.surah}</span>
                                                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0", gradeColor(exam.grade))}>
                                                        {exam.grade}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="font-black text-gray-700">{formatLinesSummary(lines)}</span>
                                                    <span className="text-[10px] text-gray-400 font-bold" dir="ltr">{exam.date}</span>
                                                </div>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-gray-200/70 overflow-hidden">
                                                <div
                                                    className="h-full rounded-full transition-all"
                                                    style={{ width: `${pct}%`, backgroundColor: hex.main }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}