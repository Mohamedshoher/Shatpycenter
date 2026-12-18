"use client";

import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Trophy from 'lucide-react/dist/esm/icons/trophy'
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up'
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down'
import ChevronRight from 'lucide-react/dist/esm/icons/chevron-right'
import ChevronLeft from 'lucide-react/dist/esm/icons/chevron-left'
import User from 'lucide-react/dist/esm/icons/user'
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle'
import Calendar from 'lucide-react/dist/esm/icons/calendar'
import MessageCircle from 'lucide-react/dist/esm/icons/message-circle';
import SlidersHorizontal from 'lucide-react/dist/esm/icons/sliders-horizontal';
import { cn, getWhatsAppUrl } from '@/lib/utils';
import { FadeIn, SlideIn } from '@/components/ui/transition';
import X from 'lucide-react/dist/esm/icons/x';

// --- استيراد الـ Hooks والـ Stores الخاصة بالتطبيق ---
import { useStudents } from '@/features/students/hooks/useStudents';
import { useGroups } from '@/features/groups/hooks/useGroups';
import { useTeachers } from '@/features/teachers/hooks/useTeachers';
import { useAuthStore } from '@/store/useAuthStore';

import dynamic from 'next/dynamic';
import { useAllExams } from '@/features/students/hooks/useAllExams';
import { useAllGoals } from '@/features/students/hooks/useAllGoals';
import { getAllAttendanceForMonth } from '@/features/students/services/recordsService';
import { Student } from '@/types';
import Target from 'lucide-react/dist/esm/icons/target';
import CheckCircle from 'lucide-react/dist/esm/icons/check-circle';
import { GOALS_FEATURE_ENABLED } from '@/config/features';

const StudentDetailModal = dynamic(() => import('@/features/students/components/StudentDetailModal'), { ssr: false });

// --- تعريف الأنواع والقواميس المساعدة ---
type TabType = 'notTested' | 'mostTested' | 'performance' | 'goals';

const EXAM_TYPE_MAP: Record<string, string> = {
    'new': 'جديد',
    'near': 'ماضي قريب',
    'far': 'ماضي بعيد'
};

// تنسيق عدد الصفحات على أساس أن الصفحة = 15 سطراً (مثال: 33 أو 33.4 حيث 4 = عدد الأسطر)
const formatPagesDecimal = (rawLines: number) => {
    const pages = Math.floor(rawLines / 15);
    const remLines = rawLines % 15;
    return remLines === 0 ? `${pages}` : `${pages}.${remLines}`;
};

const formatPagesTooltip = (rawLines: number) => {
    const pages = Math.floor(rawLines / 15);
    const remLines = rawLines % 15;
    return `${pages} صفحة و${remLines} سطر (إجمالي ${rawLines} سطر — الصفحة = 15 سطراً)`;
};

export default function ExamsReportPage() {
    // --- 1. جلب البيانات الأساسية من الـ Hooks ---
    const { data: students } = useStudents();
    const { data: groups } = useGroups();
    const { data: teachers } = useTeachers();
    const { user } = useAuthStore();
    const router = useRouter();

    // صفحة الاختبارات ممنوعة على السكرتارية تماماً
    useEffect(() => {
        if (user?.role === 'schedule_secretary') router.push('/schedules');
    }, [user, router]);

    // --- 2. إعدادات الفلترة والأذونات ---
    // إذا كان المستخدم "مدرس"، نقوم بتصفية المجموعات لتظهر مجموعاته فقط
    const filteredGroupsList = groups?.filter((g) => {
        if (user?.role === 'teacher') return g.teacherId === user.teacherId;
        if (user?.role === 'supervisor') {
            const sections = user.responsibleSections || [];
            return sections.some(section => g.name.includes(section));
        }
        return true;
    }) || [];
    const assignedGroupIds = filteredGroupsList.map((g) => g.id);
    const relevantStudentIds = useMemo(() => {
        if (!students || user?.role === 'director') return undefined;
        return students.filter(s => s.groupId && assignedGroupIds.includes(s.groupId)).map(s => s.id);
    }, [students, assignedGroupIds, user?.role]);

    // --- 3. حالات الصفحة (State Management) ---
    const [activeTab, setActiveTab] = useState<TabType>('performance'); // التبويب النشط
    const [selectedGroupId, setSelectedGroupId] = useState('all'); // المجموعة المختارة للفلترة
    const [selectedExamType, setSelectedExamType] = useState('new'); // نوع الاختبار (جديد، قريب، بعيد)
    const [examsLimit] = useState('1'); // الحد الأدنى للاختبارات (لتبويب الأكثر اختباراً)
    const [performanceFilter, setPerformanceFilter] = useState<'all' | 'new' | 'near' | 'far' | 'none'>('all'); // فلتر تبويب الأداء
    const [performanceTypeFilter, setPerformanceTypeFilter] = useState<'all' | 'quran' | 'talqeen' | 'noor' | 'tajweed' | 'readings'>('all'); // فلتر نوع المجموعة

    const [selectedRemainingCount, setSelectedRemainingCount] = useState('all'); // فلتر عدد الاختبارات المتبقية (3، 2، 1)
    const [minSessionsFilter, setMinSessionsFilter] = useState(''); // فلتر "لم يختبروا": عدد حصص الحضور (على الأقل)
    const [goalsGroupFilter, setGoalsGroupFilter] = useState('all'); // فلتر المجموعة لتبويب الأهداف
    const [goalsExamTypeFilter, setGoalsExamTypeFilter] = useState<'all' | 'new' | 'near' | 'far'>('all'); // فلتر نوع الاختبار لتبويب الأهداف

    // --- 4. إدارة الوقت والتاريخ ---
    const [selectedDate, setSelectedDate] = useState(new Date()); // التاريخ المختار للتقارير الشهرية
    const [selectedHalf, setSelectedHalf] = useState<1 | 2 | 'all'>(new Date().getDate() <= 15 ? 1 : 2); // نصف الشهر المختار (أو الشهر كاملاً)
    const [selectedStudentForDetails, setSelectedStudentForDetails] = useState<Student | null>(null); // الطالب المختار لعرض تفاصيله
    const [showFilters, setShowFilters] = useState(false); // إظهار/إخفاء لوحة الفلاتر (لتبسيط الواجهة على الموبايل)

    // تحويل التاريخ إلى مفتاح (مثل 2023-10) لجلب بيانات الاختبارات من السيرفر
    const monthKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}`;
    const { data: allExams = [] } = useAllExams(monthKey, selectedHalf === 'all' ? undefined : selectedHalf, relevantStudentIds);
    const { data: allGoals = [] } = useAllGoals(relevantStudentIds);

    // عدد حصص الحضور الفعلية لكل طالب هذا الشهر، لعرضها بجانب كل طالب في تبويب "لم يختبروا"
    const { data: attendanceByStudent = {} } = useQuery({
        queryKey: ['attendance-month-summary', monthKey],
        queryFn: () => getAllAttendanceForMonth(monthKey),
    });
    const presentCountByStudent = useMemo(() => {
        const map = new Map<string, number>();
        Object.entries(attendanceByStudent).forEach(([studentId, records]) => {
            map.set(studentId, records.filter((r) => r.status === 'present').length);
        });
        return map;
    }, [attendanceByStudent]);

    // تسميات الشهور باللغة العربية
    const currentMonthLabel = selectedDate.toLocaleDateString('ar-EG', { month: 'long' });
    const monthLabelWithYear = selectedDate.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });

    // التنقل بين الشهور
    const goToPreviousMonth = () => {
        const d = new Date(selectedDate);
        d.setMonth(d.getMonth() - 1);
        setSelectedDate(d);
    };

    const goToNextMonth = () => {
        const d = new Date(selectedDate);
        d.setMonth(d.getMonth() + 1);
        setSelectedDate(d);
    };

    // --- 5. منطق حساب البيانات (Business Logic) باستخدام useMemo لتحسين الأداء ---

    // أ- حساب الطلاب الذين "لم يختبروا" هذا الشهر بناءً على الفلاتر
    const notTestedStudents = useMemo(() => {
        let base = (students || []).filter((s) => s.status === 'active');

        if (selectedGroupId !== 'all') {
            base = base.filter((s) => s.groupId === selectedGroupId);
        } else if (user?.role === 'teacher' || user?.role === 'supervisor') {
            base = base.filter((s) => s.groupId && assignedGroupIds.includes(s.groupId));
        }

        const selectedArabicType = EXAM_TYPE_MAP[selectedExamType] || 'جديد';

        return base
            .map((s) => {
                const groupName = groups?.find((g) => g.id === s.groupId)?.name || 'غير محدد';

                // تحديد عدد الاختبارات المطلوبة حسب نوع المجموعة
                // تلقين/نور بيان/تجويد: 2، قرآن (الافتراضي): 3
                const isReducedReq = groupName.includes('تلقين') || groupName.includes('نور بيان') || groupName.includes('نور البيان') || groupName.includes('تجويد');
                const requiredCount = isReducedReq ? 2 : 3;

                // جلب اختبارات الطالب لهذا النصف (باستثناء "يعاد")
                const studentExams = allExams.filter((e) => e.studentId === s.id && e.grade?.trim() !== 'يعاد');

                // حساب الأنواع الفريدة التي اختبرها الطالب (مثلاً: جديد، ماضي قريب)
                // إذا اختبر مرتين "جديد" تحسب مرة واحدة
                const completedTypes = Array.from(new Set(studentExams.map((e) => e.type?.trim())));

                // هل اختبر النوع المحدد في الفلتر؟
                const hasDoneSelected = completedTypes.includes(selectedArabicType.trim());

                // هل استوفى النصاب المطلوب؟
                const hasMetQuota = completedTypes.length >= requiredCount;

                // عدد الاختبارات المتبقية
                const remainingCount = Math.max(0, requiredCount - completedTypes.length);

                return {
                    ...s,
                    groupName,
                    completedTypes,
                    hasDoneSelected,
                    hasMetQuota,
                    remainingCount
                };
            })
            .filter((s) => {
                // فلتر العدد المتبقي إذا كان محدداً
                if (selectedRemainingCount !== 'all' && s.remainingCount !== parseInt(selectedRemainingCount)) {
                    return false;
                }

                // فلتر عدد حصص الحضور (على الأقل) إذا كُتب رقم
                if (minSessionsFilter.trim() !== '') {
                    const minSessions = parseInt(minSessionsFilter);
                    if (!isNaN(minSessions) && (presentCountByStudent.get(s.id) || 0) < minSessions) {
                        return false;
                    }
                }

                // "لم يختبروا أي شيء": لم يسجَّل له أي نوع اختبار إطلاقاً هذه الفترة
                if (selectedExamType === 'none') {
                    return s.completedTypes.length === 0;
                }

                // يظهر الطالب إذا:
                // 1. لم يختبر النوع المختار حالياً
                // 2. ولم يستوف النصاب الكلي المطلوب منه بعد
                return !s.hasDoneSelected && !s.hasMetQuota;
            })
            .map((s, i: number) => ({
                ...s,
                rank: i + 1,
                // تنسيق العرض: محمد أحمد (جديد، ماضي قريب)
                completedDisplay: s.completedTypes.length > 0 ? `(${s.completedTypes.join(' - ')})` : ''
            }));
    }, [students, groups, allExams, selectedGroupId, selectedExamType, selectedRemainingCount, minSessionsFilter, presentCountByStudent, user, assignedGroupIds]);

    // ب- حساب الطلاب "الأكثر اختباراً" بناءً على عدد مرات الاختبار
    const mostTestedStudents = useMemo(() => {
        let base = (students || []).filter((s) => s.status === 'active');

        if (selectedGroupId !== 'all') {
            base = base.filter((s) => s.groupId === selectedGroupId);
        } else if (user?.role === 'teacher' || user?.role === 'supervisor') {
            base = base.filter((s) => s.groupId && assignedGroupIds.includes(s.groupId));
        }

        const limit = parseInt(examsLimit) || 0;
        const arabicType = EXAM_TYPE_MAP[selectedExamType];

        return base.map((s) => {
            const studentExams = allExams.filter((e) =>
                e.studentId === s.id &&
                (!arabicType || e.type?.trim() === arabicType.trim()) &&
                e.grade?.trim() !== 'يعاد' // استبعاد الاختبارات التي نتيجتها "يعاد"
            );

            const examsList = studentExams
                .map((e) => `${e.surah || 'اختبار'} (${e.type?.trim() || 'اختبار'}: ${e.grade?.trim() || 'لم يسجل'})`)
                .join('\n- ');

            return {
                ...s,
                examsCount: studentExams.length,
                examsList,
                groupName: groups?.find((g) => g.id === s.groupId)?.name || 'غير محدد'
            };
        })
            .filter((s) => s.examsCount >= limit && s.examsCount > 0)
            .sort((a, b) => b.examsCount - a.examsCount)
            .map((s, i: number) => ({ ...s, rank: i + 1 }));
    }, [students, groups, allExams, selectedGroupId, selectedExamType, examsLimit, user, assignedGroupIds]);

    // د- الأهداف المنجزة
    const completedGoalsData = useMemo(() => {
        if (!allGoals || !students || !groups) return [];
        return allGoals
            .filter((g) => g.isCompleted)
            .map((g) => {
                const student = students.find((s) => s.id === g.studentId);
                const group = student ? groups.find((gr) => gr.id === student.groupId) : null;
                const teacherName = g.completedBy || (group ? teachers?.find((t) => t.id === group.teacherId)?.fullName : "غير محدد");

                return {
                    ...g,
                    student,
                    groupId: group?.id,
                    groupName: group?.name || "غير محدد",
                    teacherName
                };
            })
            .filter((g) => g.student)
            .filter((g) => goalsGroupFilter === 'all' || g.groupId === goalsGroupFilter)
            .filter((g) => goalsExamTypeFilter === 'all' || g.examType?.trim() === EXAM_TYPE_MAP[goalsExamTypeFilter])
            .filter((g) => {
                if (!g.completedAt) return false;
                const d = new Date(g.completedAt);
                const goalMonthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                return goalMonthKey === monthKey;
            })
            .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime());
    }, [allGoals, students, groups, teachers, goalsGroupFilter, goalsExamTypeFilter, monthKey]);

    // ج- تجميع بيانات الأداء لكل مجموعة (إحصائيات الرسوم البيانية)
    const performanceData = useMemo(() => {
        let baseGroups = (groups || []);
        if (user?.role === 'teacher' || user?.role === 'supervisor') {
            baseGroups = baseGroups.filter((g) => assignedGroupIds.includes(g.id));
        }

        // تصفية حسب نوع المجموعة (قرآن، تلقين، نور البيان)
        if (performanceTypeFilter !== 'all') {
            baseGroups = baseGroups.filter((g) => {
                const name = g.name || '';
                if (performanceTypeFilter === 'quran') return name.includes('قرآن');
                if (performanceTypeFilter === 'talqeen') return name.includes('تلقين');
                if (performanceTypeFilter === 'noor') return name.includes('نور بيان') || name.includes('نور البيان');
                if (performanceTypeFilter === 'tajweed') return name.includes('تجويد');
                if (performanceTypeFilter === 'readings') return name.includes('القراءات');
                return true;
            });
        }

                return baseGroups.map((g) => {
                    const groupStudents = (students || []).filter((s) => s.groupId === g.id && s.status === 'active');
                    const groupStudentIds = new Set(groupStudents.map((s) => s.id));

                    // لكل نوع، نحسب عدد الطلاب الفريدين الذين اختبروه (مرة واحدة على الأقل)
                    // ونحتفظ بآخر اختبار (التقدير والسورة) لكل طالب في كل نوع لعرضها في النافذة المنبثقة
                    const doneStudents = {
                        new: new Set<string>(),
                        near: new Set<string>(),
                        far: new Set<string>(),
                    };
                    const totalLinesByType: Record<'new' | 'near' | 'far', number> = {
                        new: 0,
                        near: 0,
                        far: 0,
                    };
                    const studentLinesByType: Record<'new' | 'near' | 'far', Map<string, number>> = {
                        new: new Map(),
                        near: new Map(),
                        far: new Map(),
                    };
                    const lastExamByType: Record<'new' | 'near' | 'far', Map<string, { grade: string; surah: string; date: string }>> = {
                        new: new Map(),
                        near: new Map(),
                        far: new Map(),
                    };

                    for (const e of allExams || []) {
                        if (!groupStudentIds.has(e.studentId)) continue;
                        const type = e.type?.trim();
                        const key = type === 'جديد' ? 'new' : type === 'ماضي قريب' ? 'near' : type === 'ماضي بعيد' ? 'far' : null;
                        if (!key) continue;
                        doneStudents[key].add(e.studentId);
                        const examPages = Math.max(0, Number(e.pagesCount) || 0);
                        const examLines = Math.max(0, Number(e.linesCount) || 0);
                        const examTotalLines = examPages * 15 + examLines;
                        // كل 15 سطراً = صفحة واحدة
                        totalLinesByType[key] += examTotalLines;
                        studentLinesByType[key].set(e.studentId, (studentLinesByType[key].get(e.studentId) || 0) + examTotalLines);
                        const existing = lastExamByType[key].get(e.studentId);
                        if (!existing || (e.date && e.date >= existing.date)) {
                            lastExamByType[key].set(e.studentId, { grade: e.grade, surah: e.surah, date: e.date });
                        }
                    }

                    const teacherFirstName = teachers?.find((t) => t.id === g.teacherId)?.fullName?.trim().split(' ')[0] || '';

                    const isHighGrade = (grade?: string | null) => {
                        const normalized = grade?.trim();
                        return normalized === 'ممتاز' || normalized === 'جيد جداً' || normalized === 'جيد جدا';
                    };
                    const calcHighGradeRate = (key: 'new' | 'near' | 'far') => {
                        if (groupStudents.length === 0) return 0;
                        const count = groupStudents.filter((s) => isHighGrade(lastExamByType[key].get(s.id)?.grade)).length;
                        return Math.round((count / groupStudents.length) * 100);
                    };

                    const buildLists = (key: 'new' | 'near' | 'far') => ({
                        testedStudents: groupStudents
                            .filter((s) => doneStudents[key].has(s.id))
                            .map((s) => ({
                                student: s,
                                ...lastExamByType[key].get(s.id)!,
                                totalLines: studentLinesByType[key].get(s.id) || 0,
                            })),
                        notTestedStudents: groupStudents.filter((s) => !doneStudents[key].has(s.id)),
                    });

                    const notTestedAllStudents = groupStudents.filter(
                        (s) => !doneStudents.new.has(s.id) && !doneStudents.near.has(s.id) && !doneStudents.far.has(s.id)
                    );

                    return {
                        id: g.id,
                        name: g.name,
                        teacherFirstName,
                        totalStudents: groupStudents.length,
                        tested: {
                            new: doneStudents.new.size,
                            near: doneStudents.near.size,
                            far: doneStudents.far.size,
                        },
                        highGradeRate: {
                            new: calcHighGradeRate('new'),
                            near: calcHighGradeRate('near'),
                            far: calcHighGradeRate('far'),
                        },
                        totalLines: totalLinesByType,
                        notTestedAllCount: notTestedAllStudents.length,
                        notTestedAllRate: groupStudents.length > 0 ? Math.round((notTestedAllStudents.length / groupStudents.length) * 100) : 0,
                        notTested: {
                            new: Math.max(0, groupStudents.length - doneStudents.new.size),
                            near: Math.max(0, groupStudents.length - doneStudents.near.size),
                            far: Math.max(0, groupStudents.length - doneStudents.far.size),
                        },
                        details: {
                            new: buildLists('new'),
                            near: buildLists('near'),
                            far: buildLists('far'),
                            none: {
                                testedStudents: [],
                                notTestedStudents: notTestedAllStudents,
                            },
                        }
                    };
                });
    }, [groups, students, allExams, user, assignedGroupIds, performanceTypeFilter, teachers]);

    // بيانات النافذة المنبثقة لتفاصيل "اختبروا/لم يختبروا" عند الضغط على شريط أداء مجموعة معينة
    const [performanceDetailTarget, setPerformanceDetailTarget] = useState<{ groupId: string; type: 'new' | 'near' | 'far' | 'none' } | null>(null);
    const performanceDetail = useMemo(() => {
        if (!performanceDetailTarget) return null;
        const group = performanceData.find((d) => d.id === performanceDetailTarget.groupId);
        if (!group) return null;
        return {
            groupName: group.name,
            teacherFirstName: group.teacherFirstName,
            type: performanceDetailTarget.type,
            ...group.details[performanceDetailTarget.type],
        };
    }, [performanceDetailTarget, performanceData]);

    // هل التبويب الحالي عنده فلاتر أصلاً؟ (الأكثر اختباراً بلا فلاتر)
    const hasFilterableTab = activeTab === 'notTested' || activeTab === 'performance' || activeTab === 'goals';

    // عدد الفلاتر المفعّلة حالياً (لإظهار شارة على زر الفلترة)
    const activeFilterCount = activeTab === 'notTested'
        ? [selectedRemainingCount !== 'all', selectedGroupId !== 'all', selectedExamType !== 'new', minSessionsFilter.trim() !== ''].filter(Boolean).length
        : activeTab === 'performance'
            ? [performanceFilter !== 'all', performanceTypeFilter !== 'all'].filter(Boolean).length
            : activeTab === 'goals'
                ? [goalsGroupFilter !== 'all', goalsExamTypeFilter !== 'all'].filter(Boolean).length
                : 0;

    if (user?.role === 'schedule_secretary') return null;

    return (
        <div className="min-h-screen bg-gray-50/50 pb-24 text-right font-sans overflow-x-hidden" dir="rtl">

            {/* --- الهيدر (رأس الصفحة) --- */}
            <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-30 px-2 md:px-6 py-3">
                <div className="flex items-center max-w-4xl mx-auto gap-1 md:gap-4">
                    <h1 className="text-sm md:text-lg font-black text-gray-800 shrink-0">
                    اختبارات <span className="md:inline hidden">({currentMonthLabel})</span>
                    </h1>

                    {/* فلتر النصف / الشهر كاملاً */}
                    <div className="relative">
                        <select
                            value={selectedHalf}
                            onChange={(e) => setSelectedHalf(e.target.value === 'all' ? 'all' : (Number(e.target.value) as 1 | 2))}
                            className="appearance-none bg-white border border-gray-200 rounded-lg pl-6 pr-2 py-1.5 text-[10px] md:text-xs font-bold text-gray-700 shadow-sm focus:outline-none"
                        >
                            <option value={1}>النصف الأول</option>
                            <option value={2}>النصف الثاني</option>
                            <option value="all">الشهر كاملاً</option>
                        </select>
                        <ChevronDown size={11} className="absolute left-1.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>

                    {/* زر اختيار الشهر */}
                    <div className="flex bg-gray-100/50 p-1 rounded-xl items-center gap-1 border border-gray-100 flex-row-reverse mr-auto">
                        <div className="flex items-center gap-0.5 md:gap-1 bg-white p-0.5 md:p-1 rounded-lg border border-gray-200 shadow-sm justify-center">
                            <button onClick={goToNextMonth} className="w-5 h-5 md:w-6 md:h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-600 transition-colors">
                                <ChevronLeft size={12} />
                            </button>
                            <div className="flex items-center gap-0.5 md:gap-1.5 px-0.5 md:px-2">
                                <Calendar size={10} className="text-blue-500" />
                                <span className="text-[8px] md:text-xs font-black text-gray-700">{monthLabelWithYear}</span>
                            </div>
                            <button onClick={goToPreviousMonth} className="w-5 h-5 md:w-6 md:h-6 flex items-center justify-center hover:bg-gray-100 rounded text-gray-600 transition-colors">
                                <ChevronRight size={12} />
                            </button>
                        </div>
                    </div>

                    {/* زر إظهار/إخفاء الفلاتر (فقط للتبويبات التي تملك فلاتر) */}
                    {hasFilterableTab && (
                        <button
                            onClick={() => setShowFilters((v) => !v)}
                            className={cn(
                                "shrink-0 flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-lg text-[10px] md:text-xs font-bold border transition-all",
                                showFilters || activeFilterCount > 0
                                    ? "bg-blue-50 border-blue-200 text-blue-600"
                                    : "bg-white border-gray-100 text-gray-500"
                            )}
                        >
                            <SlidersHorizontal size={13} />
                            <span className="hidden sm:inline">فلترة</span>
                            {activeFilterCount > 0 && (
                                <span className="bg-blue-600 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center font-sans">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>
                    )}
                </div>

                {/* --- شريط التنقل بين التبويبات --- */}
                <div className="max-w-4xl mx-auto mt-2 md:mt-4 flex bg-gray-100/80 p-0.5 md:p-1 rounded-xl gap-0.5 md:gap-1 overflow-x-auto no-scrollbar px-1 md:px-0">

                    <button
                        onClick={() => setActiveTab('performance')}
                        className={cn(
                            "flex-1 py-1.5 md:py-2.5 rounded-lg text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5",
                            activeTab === 'performance' ? "bg-white text-purple-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        <TrendingUp size={12} />
                        الأداء
                    </button>
                    <button
                        onClick={() => setActiveTab('mostTested')}
                        className={cn(
                            "flex-1 py-1.5 md:py-2.5 rounded-lg text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5",
                            activeTab === 'mostTested' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        <Trophy size={12} />
                        الأكثر
                        <span className={cn("text-[8px] md:text-[10px] font-black px-1 md:px-1.5 py-0.5 rounded-full font-sans", activeTab === 'mostTested' ? "bg-blue-100 text-blue-600" : "bg-gray-200 text-gray-500")}>{mostTestedStudents.length}</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('notTested')}
                        className={cn(
                            "flex-1 py-1.5 md:py-2.5 rounded-lg text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5",
                            activeTab === 'notTested' ? "bg-white text-amber-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        <AlertCircle size={12} />
                        لم يختبروا
                        <span className={cn("text-[8px] md:text-[10px] font-black px-1 md:px-1.5 py-0.5 rounded-full font-sans", activeTab === 'notTested' ? "bg-amber-100 text-amber-600" : "bg-gray-200 text-gray-500")}>{notTestedStudents.length}</span>
                    </button>
                    {GOALS_FEATURE_ENABLED && (
                        <button
                            onClick={() => setActiveTab('goals')}
                            className={cn(
                                "flex-1 py-1.5 md:py-2.5 rounded-lg text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5",
                                activeTab === 'goals' ? "bg-white text-emerald-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
                            )}
                        >
                            <Target size={12} />
                            الأهداف
                        </button>
                    )}
                </div>

            </header>

            <main className="max-w-4xl mx-auto px-2 md:px-6 py-4 space-y-6">
                {/* --- التبويب 1: قائمة الطلاب الذين لم يختبروا (الباقي) --- */}
                    {activeTab === 'notTested' && (
                        <div className="space-y-6 animate-[fadeIn_0.3s_ease-out]">
                            {showFilters && (
                                <SlideIn show={showFilters}>
                                    <div className="flex flex-col md:flex-row-reverse items-center justify-between gap-4">
                                        <div className="flex flex-row-reverse items-center gap-1 md:gap-3 w-full md:w-auto flex-wrap justify-center">
                                            {/* فلتر المجموعة ونوع الاختبار */}
                                            <div className="relative">
                                                <select
                                                    value={selectedRemainingCount}
                                                    onChange={(e) => setSelectedRemainingCount(e.target.value)}
                                                    className="appearance-none bg-white border border-gray-100 px-5 py-2 pr-3 rounded-lg md:rounded-2xl text-[10px] md:text-sm font-bold text-gray-600 focus:outline-none text-right"
                                                >
                                                    <option value="all">الكل</option>
                                                    <option value="3">بقي 3</option>
                                                    <option value="2">بقي 2</option>
                                                    <option value="1">بقي 1</option>
                                                </select>
                                                <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                            </div>
                                            <div className="relative">
                                                <select
                                                    value={selectedGroupId}
                                                    onChange={(e) => setSelectedGroupId(e.target.value)}
                                                    className="appearance-none bg-white border border-gray-100 px-5 py-2 pr-3 rounded-lg md:rounded-2xl text-[10px] md:text-sm font-bold text-gray-600 focus:outline-none text-right"
                                                >
                                                    <option value="all">كل المجموعات</option>
                                                    {filteredGroupsList?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                                                </select>
                                                <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                            </div>
                                            <div className="relative">
                                                <select
                                                    value={selectedExamType}
                                                    onChange={(e) => setSelectedExamType(e.target.value)}
                                                    className="appearance-none bg-white border border-gray-100 px-5 py-2 pr-3 rounded-lg md:rounded-2xl text-[10px] md:text-sm font-bold text-gray-600 focus:outline-none text-right"
                                                >
                                                    <option value="new">جديد</option>
                                                    <option value="near">ماضي قريب</option>
                                                    <option value="far">بعيد</option>
                                                    <option value="none">لم يختبروا أي شيء</option>
                                                </select>
                                                <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                            </div>
                                            <div className="flex items-center gap-1.5 bg-white border border-gray-100 px-3 py-2 rounded-lg md:rounded-2xl">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={minSessionsFilter}
                                                    onChange={(e) => setMinSessionsFilter(e.target.value)}
                                                    placeholder="0"
                                                    className="w-10 bg-transparent text-center text-[10px] md:text-sm font-bold text-gray-700 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                />
                                                <span className="text-[10px] md:text-sm font-bold text-gray-500 whitespace-nowrap">حصة فأكثر</span>
                                            </div>
                                        </div>
                                    </div>
                                </SlideIn>
                            )}

                            <div className="space-y-3">
                                {/* عداد الطلاب */}
                                <div className="flex items-center justify-between px-1 mb-2">
                                    <span className="text-xs font-bold text-gray-400">طلاب القائمة</span>
                                    <span className="bg-amber-100 text-amber-700 text-xs font-black px-3 py-1 rounded-full font-sans">{notTestedStudents.length} طالب</span>
                                </div>
                                {notTestedStudents.map((student) => (
                                    <div
                                        key={student.id}
                                        onClick={() => setSelectedStudentForDetails(student)}
                                        className="bg-white rounded-[20px] p-3 flex items-center justify-between border border-gray-100 shadow-sm group cursor-pointer"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 shrink-0">
                                                <User size={18} />
                                            </div>
                                            <div className="text-right">
                                                <h3 className="font-bold text-gray-900 group-hover:text-amber-600 transition-colors text-base">
                                                    {student.fullName}
                                                    {student.completedDisplay && <span className="text-xs text-amber-600/70 mr-2 font-normal">{student.completedDisplay}</span>}
                                                </h3>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-xs text-gray-400 font-bold">{student.groupName}</span>
                                                    <span className="text-xs text-blue-500 font-bold">· حضر {presentCountByStudent.get(student.id) || 0} حصة</span>
                                                </div>
                                            </div>
                                        </div>
                                        <button className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                                            <ChevronRight size={16} />
                                        </button>
                                    </div>
                                ))}
                                {/* حالة عدم وجود طلاب (الكل اختبر) */}
                                {notTestedStudents.length === 0 && (
                                    <div className="text-center py-20 bg-white/40 rounded-[32px] border-2 border-dashed border-gray-100">
                                        <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Trophy size={32} />
                                        </div>
                                        <h3 className="text-lg font-black text-gray-800">ممتاز! الكل اختبروا</h3>
                                        <p className="text-sm text-gray-400 font-bold mt-1">جميع طلاب هذا الفلتر قد أتموا اختباراتهم لهذا الشهر</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* --- التبويب 2: الطلاب الأكثر اختباراً --- */}
                    {activeTab === 'mostTested' && (
                        <div className="space-y-3">
                            {/* عداد الطلاب */}
                            <div className="flex items-center justify-between px-1 mb-2">
                                <span className="text-[10px] md:text-xs font-bold text-gray-400">طلاب القائمة</span>
                                <span className="bg-blue-100 text-blue-700 text-[10px] md:text-xs font-black px-2 md:px-3 py-0.5 md:py-1 rounded-full font-sans">{mostTestedStudents.length} طالب</span>
                            </div>
                            {mostTestedStudents.map((student) => (
                                <div
                                    key={student.id}
                                    onClick={() => setSelectedStudentForDetails(student)}
                                    className="bg-white rounded-[16px] md:rounded-[20px] p-2.5 md:p-3 flex items-center justify-between border border-gray-100 shadow-sm group cursor-pointer"
                                >
                                    <div className="flex-1 min-w-0 flex items-center gap-2 md:gap-3">
                                        <div className="w-7 h-7 md:w-9 md:h-9 bg-blue-50 rounded-[10px] md:rounded-xl flex items-center justify-center text-blue-600 shrink-0">
                                            <User size={14} className="md:size-[18px]" />
                                        </div>
                                        <div className="text-right flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors text-sm md:text-base truncate">{student.fullName}</h3>
                                            <span className="text-[10px] md:text-xs text-gray-400 font-bold truncate block">{student.groupName}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
                                        <div className="bg-blue-50 px-2 md:px-3 py-1 md:py-1.5 rounded-[8px] md:rounded-lg flex items-center gap-1 md:gap-2">
                                            <span className="text-blue-600 font-black text-xs md:text-sm font-sans">{student.examsCount}</span>
                                            <span className="text-[9px] md:text-xs text-blue-400 font-bold">اختبار</span>
                                        </div>
                                        
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const phone = student.parentPhone || student.studentPhone || '';
                                                const cleanPhone = phone.replace(/[^0-9]/g, '');
                                                const last6Digits = cleanPhone.slice(-6);
                                                
                                                const message = `السلام عليكم ورحمة الله وبركاته 🌹\nنزف إليكم سعادة وفرحاً بتفوق الطالب/ة: *${student.fullName}*\nلقد أتم اختباراته بنجاح لهذا الشهر (${currentMonthLabel}) 🌟\n\nما تم اختباره:\n${student.examsList}\n\nنتمنى له/لها دوام التوفيق والنجاح.\n\nيمكنكم متابعة النتائج والتسجيل في الحلقات عبر رابط موقعنا:\n🔗 https://shatpycenter-um2b.vercel.app/\n\n🔐 بيانات الدخول:\nاسم المستخدم: *رقم الهاتف المسجل*\nالباسورد: *آخر 6 أرقام (${last6Digits})*\n\nمع تحيات إدارة مركز الشاطبي 🏛️`;
                                                window.open(getWhatsAppUrl(phone, message), '_blank');
                                            }}
                                            className="w-7 h-7 md:w-9 md:h-9 bg-green-50 text-green-600 rounded-[10px] md:rounded-xl flex items-center justify-center hover:bg-green-600 hover:text-white transition-all shadow-sm border border-green-100"
                                            title="إرسال التهنئة عبر واتساب"
                                        >
                                            <MessageCircle size={14} className="md:size-[18px]" />
                                        </button>

                                        <button className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                                            <ChevronRight size={12} className="md:size-[16px]" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}



                    {/* --- التبويب 3: الأهداف المنتهية --- */}
                    {GOALS_FEATURE_ENABLED && activeTab === 'goals' && (
                        <div className="space-y-3 animate-[fadeIn_0.3s_ease-out]">
                            {showFilters && (
                                <SlideIn show={showFilters}>
                                    <div className="flex justify-center md:justify-end mb-2 gap-2">
                                        <div className="relative">
                                            <select
                                                value={goalsExamTypeFilter}
                                                onChange={(e) => setGoalsExamTypeFilter(e.target.value as 'all' | 'new' | 'near' | 'far')}
                                                className="appearance-none bg-white border border-gray-100 px-5 py-2 pr-3 rounded-lg md:rounded-2xl text-[10px] md:text-sm font-bold text-gray-600 focus:outline-none text-right"
                                            >
                                                <option value="all">كل الأنواع</option>
                                                <option value="new">جديد</option>
                                                <option value="near">ماضي قريب</option>
                                                <option value="far">ماضي بعيد</option>
                                            </select>
                                            <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                        <div className="relative">
                                            <select
                                                value={goalsGroupFilter}
                                                onChange={(e) => setGoalsGroupFilter(e.target.value)}
                                                className="appearance-none bg-white border border-gray-100 px-5 py-2 pr-3 rounded-lg md:rounded-2xl text-[10px] md:text-sm font-bold text-gray-600 focus:outline-none text-right"
                                            >
                                                <option value="all">كل المجموعات</option>
                                                {filteredGroupsList?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                                            </select>
                                            <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>
                                </SlideIn>
                            )}

                            <div className="flex items-center justify-between px-1 mb-2">
                                <span className="text-[10px] md:text-xs font-bold text-gray-400">الأهداف المنجزة ({currentMonthLabel})</span>
                                <span className="bg-emerald-100 text-emerald-700 text-[10px] md:text-xs font-black px-2 md:px-3 py-0.5 md:py-1 rounded-full font-sans">{completedGoalsData.length} هدف</span>
                            </div>

                            {completedGoalsData.length === 0 ? (
                                <div className="text-center py-20 bg-white/40 rounded-[32px] border-2 border-dashed border-gray-100">
                                    <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Target size={32} />
                                    </div>
                                    <h3 className="text-lg font-black text-gray-800">لا توجد أهداف منجزة</h3>
                                    <p className="text-sm text-gray-400 font-bold mt-1">لم يتم إنجاز أي أهداف للطلاب المحددين</p>
                                </div>
                            ) : (
                                completedGoalsData.map((goal) => (
                                    <div key={goal.id} className="bg-white rounded-[16px] md:rounded-[20px] p-3 md:p-4 border border-gray-100 shadow-sm">
                                        <div className="flex items-center justify-between border-b border-gray-50 pb-3 mb-3">
                                            <div className="flex items-center gap-2">
                                                <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 shrink-0">
                                                    <CheckCircle size={16} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-sm md:text-base">{goal.title}</h3>
                                                    <span className="text-[10px] md:text-xs text-gray-400 font-bold">{goal.examType}</span>
                                                </div>
                                            </div>
                                            {goal.completedAt && (
                                                <span className="text-[10px] md:text-xs font-black text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
                                                    {new Date(goal.completedAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <div 
                                                onClick={() => setSelectedStudentForDetails(goal.student || null)}
                                                className="flex items-center gap-2 cursor-pointer group hover:bg-blue-50 p-1.5 pr-2 rounded-xl transition-colors border border-transparent hover:border-blue-100"
                                            >
                                                <div className="w-7 h-7 bg-blue-50 group-hover:bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 shrink-0 transition-colors">
                                                    <User size={14} />
                                                </div>
                                                <div className="text-right">
                                                    <h4 className="text-xs md:text-sm font-bold text-gray-800 group-hover:text-blue-700 transition-colors">{goal.student?.fullName}</h4>
                                                    <span className="text-[9px] md:text-[10px] font-bold text-gray-400">{goal.groupName}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
                                                <span className="text-[10px] md:text-xs text-gray-400 font-bold">إشراف:</span>
                                                <span className="text-xs md:text-sm font-black text-gray-700">{goal.teacherName}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* --- التبويب 4: مقارنة أداء المجموعات --- */}
                    {activeTab === 'performance' && (
                        <div className="space-y-8 animate-[fadeIn_0.3s_ease-out]">
                            {/* شريط الفلاتر التفاعلي لتبويب الأداء */}
                            {showFilters && (
                                <SlideIn show={showFilters}>
                                    <div className="flex items-center justify-start md:justify-center gap-1 md:gap-4 py-3 border-y border-gray-100 flex-row-reverse flex-wrap w-full">
                                        <button
                                            onClick={() => setPerformanceFilter('all')}
                                            className={cn("flex flex-row-reverse items-center gap-1 md:gap-3 px-2 md:px-4 py-1.5 md:py-2 rounded-xl transition-all", performanceFilter === 'all' ? "bg-blue-600 text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100")}
                                        >
                                            <span className="text-[9px] md:text-sm font-black">الكل</span>
                                            <div className={cn("w-1 h-1 md:w-2 md:h-2 rounded-full", performanceFilter === 'all' ? "bg-white/20" : "bg-blue-600")} />
                                        </button>
                                        <button
                                            onClick={() => setPerformanceFilter('new')}
                                            className={cn("flex flex-row-reverse items-center gap-1 md:gap-3 px-2 md:px-4 py-1.5 md:py-2 rounded-xl transition-all", performanceFilter === 'new' ? "bg-green-500 text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100")}
                                        >
                                            <span className="text-[9px] md:text-sm font-black">جديد</span>
                                            <div className={cn("w-1 h-1 md:w-2 md:h-2 rounded-full", performanceFilter === 'new' ? "bg-white" : "bg-green-500")} />
                                        </button>
                                        <button
                                            onClick={() => setPerformanceFilter('near')}
                                            className={cn("flex flex-row-reverse items-center gap-1 md:gap-3 px-2 md:px-4 py-1.5 md:py-2 rounded-xl transition-all", performanceFilter === 'near' ? "bg-amber-500 text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100")}
                                        >
                                            <span className="text-[9px] md:text-sm font-black">قريب</span>
                                            <div className={cn("w-1 h-1 md:w-2 md:h-2 rounded-full", performanceFilter === 'near' ? "bg-white" : "bg-amber-500")} />
                                        </button>
                                        <button
                                            onClick={() => setPerformanceFilter('far')}
                                            className={cn("flex flex-row-reverse items-center gap-1 md:gap-3 px-2 md:px-4 py-1.5 md:py-2 rounded-xl transition-all", performanceFilter === 'far' ? "bg-purple-500 text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100")}
                                        >
                                            <span className="text-[9px] md:text-sm font-black">بعيد</span>
                                            <div className={cn("w-1 h-1 md:w-2 md:h-2 rounded-full", performanceFilter === 'far' ? "bg-white" : "bg-purple-500")} />
                                        </button>
                                        <button
                                            onClick={() => setPerformanceFilter('none')}
                                            className={cn("flex flex-row-reverse items-center gap-1 md:gap-3 px-2 md:px-4 py-1.5 md:py-2 rounded-xl transition-all", performanceFilter === 'none' ? "bg-red-500 text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100")}
                                        >
                                            <span className="text-[9px] md:text-sm font-black">لم يختبر</span>
                                            <div className={cn("w-1 h-1 md:w-2 md:h-2 rounded-full", performanceFilter === 'none' ? "bg-white" : "bg-red-500")} />
                                        </button>

                                        <div className="relative">
                                            <select
                                                value={performanceTypeFilter}
                                                onChange={(e) => setPerformanceTypeFilter(e.target.value as 'all' | 'quran' | 'talqeen' | 'noor' | 'tajweed' | 'readings')}
                                                className="appearance-none bg-white border border-gray-100 px-3 md:px-5 py-1.5 md:py-2 pr-2 md:pr-3 rounded-lg md:rounded-xl text-[9px] md:text-sm font-bold text-gray-600 focus:outline-none text-right cursor-pointer"
                                            >
                                                <option value="all">كل المجموعات</option>
                                                <option value="quran">قرآن</option>
                                                <option value="talqeen">تلقين</option>
                                                <option value="noor">نور البيان</option>
                                                <option value="tajweed">تجويد</option>
                                                <option value="readings">القراءات</option>
                                            </select>
                                            <ChevronDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>
                                </SlideIn>
                            )}

                            {/* الرسوم البيانية (أشرطة التقدم) */}
                            <div className="space-y-6">
                                {performanceData.map((data) => {
                                        const totalSt = data.totalStudents;

                                        if (performanceFilter === 'all') {
                                            return (
                                                <div key={data.id} className="space-y-3 bg-white rounded-2xl p-4 border border-gray-100">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-sm font-bold text-gray-700">
                                                            {data.name}
                                                            {data.teacherFirstName && <span className="text-xs font-bold text-gray-400"> - {data.teacherFirstName}</span>}
                                                        </span>
                                                        <span className="text-xs font-black text-gray-400 font-sans">{totalSt} طالب</span>
                                                    </div>
                                                    <div className="space-y-2 pr-2">
                                                        {(['new', 'near', 'far'] as const).map(type => {
                                                            const label = { new: 'جديد', near: 'قريب', far: 'بعيد' }[type];
                                                            const testedVal = data.tested[type];
                                                            const highRate = data.highGradeRate[type];
                                                            const typeLines = data.totalLines[type];
                                                            const barColor = type === 'new' ? 'from-green-400 to-emerald-500'
                                                                : type === 'near' ? 'from-amber-400 to-orange-500'
                                                                : 'from-purple-400 to-violet-500';
                                                            const textColor = type === 'new' ? 'text-emerald-600'
                                                                : type === 'near' ? 'text-amber-600'
                                                                : 'text-purple-600';
                                                            const badgeColor = type === 'new' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                : type === 'near' ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : 'bg-purple-50 text-purple-700 border-purple-200';
                                                            return (
                                                                <button
                                                                    key={type}
                                                                    type="button"
                                                                    onClick={() => setPerformanceDetailTarget({ groupId: data.id, type })}
                                                                    className="flex items-center gap-2 w-full text-right active:scale-[0.98] transition-transform"
                                                                >
                                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                                        <span className="w-11 text-[11px] font-bold text-gray-400 whitespace-nowrap">{label}</span>
                                                                        <span
                                                                            title="نسبة الحاصلين على ممتاز أو جيد جداً من إجمالي المجموعة"
                                                                            className={cn("min-w-[38px] text-center text-[10px] font-black px-1.5 py-0.5 rounded-md border font-sans shrink-0", badgeColor)}
                                                                        >
                                                                            {highRate}%
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden shadow-inner relative">
                                                                        <div style={{ width: `${(testedVal / Math.max(totalSt, 1)) * 100}%` }} className={`absolute right-0 top-0 h-full bg-gradient-to-l ${barColor} rounded-full animate-[chartFill_0.7s_ease-out]`} />
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                                        <span className="flex items-center gap-1 text-[11px] font-black text-gray-500 font-sans">
                                                                            <span className={textColor}>{testedVal}</span>
                                                                            <span className="text-gray-300">/</span>
                                                                            <span className="text-gray-400">{totalSt}</span>
                                                                        </span>
                                                                        <span
                                                                            dir="ltr"
                                                                            title={formatPagesTooltip(typeLines)}
                                                                            className="min-w-[38px] text-center text-[10px] font-black text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-md font-sans"
                                                                        >
                                                                            {formatPagesDecimal(typeLines)}
                                                                        </span>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                        <button
                                                            type="button"
                                                            onClick={() => setPerformanceDetailTarget({ groupId: data.id, type: 'none' })}
                                                            className="flex items-center gap-2 w-full text-right active:scale-[0.98] transition-transform"
                                                        >
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className="w-11 text-[11px] font-bold text-red-500 whitespace-nowrap">لم يختبر</span>
                                                                <span
                                                                    title="نسبة الطلاب الذين لم يختبروا أي اختبار من إجمالي المجموعة"
                                                                    className="min-w-[38px] text-center text-[10px] font-black px-1.5 py-0.5 rounded-md border font-sans bg-red-50 text-red-600 border-red-200 shrink-0"
                                                                >
                                                                    {data.notTestedAllRate}%
                                                                </span>
                                                            </div>
                                                            <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden shadow-inner relative">
                                                                <div style={{ width: `${(data.notTestedAllCount / Math.max(totalSt, 1)) * 100}%` }} className="absolute right-0 top-0 h-full bg-gradient-to-l from-rose-400 to-red-500 rounded-full animate-[chartFill_0.7s_ease-out]" />
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className="flex items-center gap-1 text-[11px] font-black text-gray-500 font-sans">
                                                                    <span className="text-red-600">{data.notTestedAllCount}</span>
                                                                    <span className="text-gray-300">/</span>
                                                                    <span className="text-gray-400">{totalSt}</span>
                                                                </span>
                                                                <span className="min-w-[38px] shrink-0" aria-hidden="true" />
                                                            </div>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        if (performanceFilter === 'none') {
                                            const notTestedVal = data.notTestedAllCount;
                                            const barWidth = `${(notTestedVal / Math.max(totalSt, 1)) * 100}%`;
                                            return (
                                                <button
                                                    type="button"
                                                    key={data.id}
                                                    onClick={() => setPerformanceDetailTarget({ groupId: data.id, type: 'none' })}
                                                    className="space-y-2 w-full text-right active:scale-[0.98] transition-transform"
                                                >
                                                    <div className="flex items-center justify-between px-1 gap-2 flex-wrap">
                                                        <span className="text-sm font-bold text-gray-700">
                                                            {data.name}
                                                            {data.teacherFirstName && <span className="text-xs font-bold text-gray-400"> - {data.teacherFirstName}</span>}
                                                        </span>
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                title="نسبة الطلاب الذين لم يختبروا أي اختبار من إجمالي المجموعة"
                                                                className="text-[10px] font-black px-2 py-0.5 rounded-md border font-sans bg-red-50 text-red-600 border-red-200"
                                                            >
                                                                {data.notTestedAllRate}%
                                                            </span>
                                                            <span className="text-xs font-black text-gray-400 font-sans">
                                                                <span className="text-red-600">{notTestedVal}</span>
                                                                <span className="text-gray-300">/</span>
                                                                <span className="text-gray-500">{totalSt} لم يختبر</span>
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="h-6 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner relative">
                                                        <div style={{ width: barWidth }} className="absolute right-0 top-0 h-full bg-gradient-to-l from-rose-400 to-red-500 rounded-full animate-[chartFill_0.7s_ease-out]" />
                                                    </div>
                                                </button>
                                            );
                                        }

                                        const testedVal = data.tested[performanceFilter as 'new' | 'near' | 'far'];
                                        const highRate = data.highGradeRate[performanceFilter as 'new' | 'near' | 'far'];
                                        const typeLines = data.totalLines[performanceFilter as 'new' | 'near' | 'far'];
                                        const barWidth = `${(testedVal / Math.max(totalSt, 1)) * 100}%`;
                                        const barColor = performanceFilter === 'new' ? 'from-green-400 to-emerald-500'
                                            : performanceFilter === 'near' ? 'from-amber-400 to-orange-500'
                                            : 'from-purple-400 to-violet-500';
                                        const textColor = performanceFilter === 'new' ? 'text-emerald-600'
                                            : performanceFilter === 'near' ? 'text-amber-600'
                                            : 'text-purple-600';
                                        const badgeColor = performanceFilter === 'new' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : performanceFilter === 'near' ? 'bg-amber-50 text-amber-700 border-amber-200'
                                            : 'bg-purple-50 text-purple-700 border-purple-200';

                                        return (
                                            <button
                                                type="button"
                                                key={data.id}
                                                onClick={() => setPerformanceDetailTarget({ groupId: data.id, type: performanceFilter as 'new' | 'near' | 'far' })}
                                                className="space-y-2 w-full text-right active:scale-[0.98] transition-transform"
                                            >
                                                <div className="flex items-center justify-between px-1 gap-2 flex-wrap">
                                                    <span className="text-sm font-bold text-gray-700">
                                                        {data.name}
                                                        {data.teacherFirstName && <span className="text-xs font-bold text-gray-400"> - {data.teacherFirstName}</span>}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            title="نسبة الحاصلين على ممتاز أو جيد جداً من إجمالي المجموعة"
                                                            className={cn("text-[10px] font-black px-2 py-0.5 rounded-md border font-sans", badgeColor)}
                                                        >
                                                            {highRate}%
                                                        </span>
                                                        <span className="text-xs font-black text-gray-400 font-sans">
                                                            <span className={textColor}>{testedVal}</span>
                                                            <span className="text-gray-300">/</span>
                                                            <span className="text-gray-500">{totalSt} اختبر</span>
                                                        </span>
                                                        <span
                                                            dir="ltr"
                                                            title={formatPagesTooltip(typeLines)}
                                                            className="min-w-[38px] text-center text-[10px] font-black text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-md font-sans"
                                                        >
                                                            {formatPagesDecimal(typeLines)}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="h-6 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner relative">
                                                    <div style={{ width: barWidth }} className={`absolute right-0 top-0 h-full bg-gradient-to-l ${barColor} rounded-full animate-[chartFill_0.7s_ease-out]`} />
                                                </div>
                                            </button>
                                        );
                                })}
                            </div>
                        </div>
                    )}
            </main>

            {/* --- مودال تفاصيل الطالب (يظهر عند النقر على أي طالب) --- */}
            {selectedStudentForDetails && (
                <StudentDetailModal
                    isOpen={!!selectedStudentForDetails}
                    student={selectedStudentForDetails}
                    onClose={() => setSelectedStudentForDetails(null)}
                />
            )}

            {/* --- مودال تفاصيل من اختبر ومن لم يختبر عند الضغط على شريط أداء مجموعة --- */}
            {performanceDetail && (
                <>
                    <FadeIn show={!!performanceDetail} className="fixed inset-0 z-[220]">
                        <div onClick={() => setPerformanceDetailTarget(null)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
                    </FadeIn>
                    <SlideIn show={!!performanceDetail} className="fixed inset-0 z-[221] flex items-center justify-center p-4">
                        <div className="w-[95%] max-w-lg bg-white rounded-[32px] shadow-2xl border border-gray-100 h-[80vh] flex flex-col overflow-hidden">
                            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50 shrink-0">
                                <div className="text-right">
                                    <h3 className="text-base font-black text-gray-900">
                                        {performanceDetail.groupName}
                                        {performanceDetail.teacherFirstName && <span className="text-xs font-bold text-gray-400"> - {performanceDetail.teacherFirstName}</span>}
                                    </h3>
                                    <p className="text-xs font-bold text-gray-400 mt-0.5">
                                        {performanceDetail.type === 'none'
                                            ? `لم يختبروا أي اختبار · ${performanceDetail.notTestedStudents.length} طالب`
                                            : `${EXAM_TYPE_MAP[performanceDetail.type]} · ${performanceDetail.testedStudents.length} اختبروا / ${performanceDetail.notTestedStudents.length} لم يختبروا`}
                                    </p>
                                </div>
                                <button onClick={() => setPerformanceDetailTarget(null)} className="w-9 h-9 rounded-full bg-gray-50 flex items-center justify-center shrink-0"><X size={18} /></button>
                            </div>

                            <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-5">
                                {performanceDetail.testedStudents.length > 0 && (
                                    <div>
                                        <p className="text-[11px] font-black text-emerald-600 mb-2 px-1">اختبروا ({performanceDetail.testedStudents.length})</p>
                                        <div className="space-y-2">
                                            {performanceDetail.testedStudents.map((item) => (
                                                <button
                                                    key={item.student.id}
                                                    onClick={() => { setSelectedStudentForDetails(item.student); setPerformanceDetailTarget(null); }}
                                                    className="w-full flex items-center justify-between gap-2 bg-emerald-50/50 border border-emerald-100 rounded-2xl px-3.5 py-3 text-right hover:bg-emerald-50 transition-colors"
                                                >
                                                    <div className="min-w-0 flex-1 text-right">
                                                        <p className="text-sm font-bold text-gray-800 truncate">{item.student.fullName}</p>
                                                        {item.date && <p className="text-[10px] text-gray-400 mt-0.5 font-sans">{item.date}</p>}
                                                    </div>
                                                    <span
                                                        dir="ltr"
                                                        title={formatPagesTooltip(item.totalLines)}
                                                        className="text-[10px] font-black text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md font-sans shrink-0"
                                                    >
                                                        {formatPagesDecimal(item.totalLines)} ص
                                                    </span>
                                                    <span
                                                        title={item.surah || '-'}
                                                        className="text-[11px] font-bold text-gray-600 bg-white border border-emerald-100 px-2 py-0.5 rounded-md max-w-[110px] truncate shrink-0"
                                                    >
                                                        {item.surah || '-'}
                                                    </span>
                                                    <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md shrink-0">
                                                        {item.grade || '-'}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {performanceDetail.notTestedStudents.length > 0 && (
                                    <div>
                                        <p className="text-[11px] font-black text-red-500 mb-2 px-1">لم يختبروا ({performanceDetail.notTestedStudents.length})</p>
                                        <div className="space-y-2">
                                            {performanceDetail.notTestedStudents.map((student) => (
                                                <button
                                                    key={student.id}
                                                    onClick={() => { setSelectedStudentForDetails(student); setPerformanceDetailTarget(null); }}
                                                    className="w-full flex items-center justify-between gap-2 bg-red-50/50 border border-red-100 rounded-2xl px-4 py-3 text-right hover:bg-red-50 transition-colors"
                                                >
                                                    <p className="text-sm font-bold text-gray-800">{student.fullName}</p>
                                                    <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg shrink-0 font-sans">
                                                        حضر {presentCountByStudent.get(student.id) || 0} حصة
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {performanceDetail.testedStudents.length === 0 && performanceDetail.notTestedStudents.length === 0 && (
                                    <p className="text-center py-10 text-gray-400 text-sm">
                                        {performanceDetail.type === 'none'
                                            ? 'ممتاز! جميع طلاب المجموعة اختبروا في هذه الفترة'
                                            : 'لا يوجد طلاب في هذه المجموعة'}
                                    </p>
                                )}
                            </div>
                        </div>
                    </SlideIn>
                </>
            )}
        </div>
    );
}