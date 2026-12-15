"use client"; // توجيه لاستخدام المكون في جانب العميل (Client-side)

// ==========================================
// 1. استيراد المكتبات والأدوات الأساسية
// ==========================================
import { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { FadeIn, SlideIn } from '@/components/ui/transition';
import { cn, getWhatsAppUrl } from '@/lib/utils';
import { useQuery, useQueryClient, useMutation, keepPreviousData } from '@tanstack/react-query';

// ==========================================
// 2. استيراد الأيقونات
// ==========================================
import X from 'lucide-react/dist/esm/icons/x'
import Calendar from 'lucide-react/dist/esm/icons/calendar'
import CreditCard from 'lucide-react/dist/esm/icons/credit-card'
import Phone from 'lucide-react/dist/esm/icons/phone'
import FileText from 'lucide-react/dist/esm/icons/file-text'
import Trash2 from 'lucide-react/dist/esm/icons/trash-2'
import Edit3 from 'lucide-react/dist/esm/icons/edit-3'
import CircleDollarSign from 'lucide-react/dist/esm/icons/circle-dollar-sign'
import Loader from 'lucide-react/dist/esm/icons/loader'
import StickyNote from 'lucide-react/dist/esm/icons/sticky-note';
import ChevronRight from 'lucide-react/dist/esm/icons/chevron-right';
import ChevronLeft from 'lucide-react/dist/esm/icons/chevron-left';

// ==========================================
// 3. استيراد الأنواع (Types) والخطافات (Hooks) والخدمات (Services)
// ==========================================
import { Teacher } from '@/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useStudents } from '@/features/students/hooks/useStudents';
import { useGroups } from '@/features/groups/hooks/useGroups';
import { useTeachers } from '@/features/teachers/hooks/useTeachers';
import { useTeacherDeductions } from '@/features/teachers/hooks/useTeacherDeductions';
import { useTeacherAttendance } from '@/features/teachers/hooks/useTeacherAttendance';
import { getTeacherAttendance, TeacherAttendanceStatus } from '@/features/teachers/services/attendanceService';
import { getFeesByMonth, deleteFeeRecord, getAllExams } from '@/features/students/services/recordsService';
import { getTeacherHandovers, getTeacherSalaryPayments, deleteTransaction, addTransaction } from '@/features/finance/services/financeService';
import { createNotification } from '@/features/notifications/services/notificationService';
import { useTeacherDashboard } from '@/features/teachers/hooks/useTeacherDashboard';
import { TeacherDeficitModal, DeficitTab } from './TeacherDeficitModal';
import { TeacherAgreementTab } from './TeacherAgreementTab';
import { TeacherNotesTab } from './TeacherNotesTab';
import { getErrorMessage } from '@/lib/error-message';

// ==========================================
// 4. التحميل البطيء للمكونات الثقيلة
// ==========================================
const TeacherCollectionTab = lazy(() => import('./TeacherCollectionTab').then(m => ({ default: m.TeacherCollectionTab })));
const TeacherAttendanceTab = lazy(() => import('./TeacherAttendanceTab').then(m => ({ default: m.TeacherAttendanceTab })));
const TeacherPayrollTab = lazy(() => import('./TeacherPayrollTab').then(m => ({ default: m.TeacherPayrollTab })));
const TeacherCollectedPaymentsModal = lazy(() => import('./TeacherCollectedPaymentsModal').then(m => ({ default: m.TeacherCollectedPaymentsModal })));

// ==========================================
// 4. الدوال المساعدة (Helper Functions) - خارج المكون لتحسين الأداء
// ==========================================
// دالة لجلب اسم الشهر والسنة بشكل ديناميكي
const getMonthLabel = (offset: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + offset);
    return new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(d);
};

// ==========================================
// 4. تعريف خصائص المكون (Props)
// ==========================================
interface TeacherDetailModalProps {
    teacher: Teacher | null; // بيانات المعلم المختار
    isOpen: boolean; // حالة فتح النافذة
    onClose: () => void; // وظيفة الإغلاق
    onEdit?: (teacher: Teacher) => void; // وظيفة التعديل
    onDelete?: (teacher: Teacher) => void; // وظيفة الحذف
}

// ==========================================
// 5. المكون الرئيسي
// ==========================================
export default function TeacherDetailModal({
    teacher,
    isOpen,
    onClose,
    onEdit,
    onDelete
}: TeacherDetailModalProps) {

    // --- تهيئة الأدوات الأساسية ---
    const queryClient = useQueryClient();
    const { user } = useAuthStore();

    // --- تحديد صلاحيات المستخدم الحالي ---
    const isTeacher = user?.role === 'teacher' || user?.role === 'schedule_secretary';
    const isDirector = user?.role === 'director' || user?.role === 'supervisor';

    // --- جلب البيانات العامة ---
    const { data: students } = useStudents();
    const { data: groups } = useGroups();
    const { data: teachers } = useTeachers();

    const currentMonthLabel = getMonthLabel(0); // الشهر الحالي

    // ==========================================
    // إدارة حالة الشهر والتواريخ
    // ==========================================
    const currentDate = new Date();
    const currentMonthRaw = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
    const [selectedMonth, setSelectedMonth] = useState(currentMonthLabel); // الشهر المعروض للمستخدم
    const [selectedMonthRaw, setSelectedMonthRaw] = useState(currentMonthRaw); // القيمة التقنية للشهر (YYYY-MM)

    // وظيفة لتحديث الشهر (للأمام/للخلف أو باختيار مباشر)
    const updateMonth = (offsetOrValue: number | string) => {
        let newDate: Date;
        if (typeof offsetOrValue === 'number') {
            const [year, month] = selectedMonthRaw.split('-');
            newDate = new Date(parseInt(year), parseInt(month) - 1 + offsetOrValue, 1);
        } else {
            const [year, month] = offsetOrValue.split('-');
            newDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        }

        const yearStr = newDate.getFullYear();
        const monthStr = String(newDate.getMonth() + 1).padStart(2, '0');
        const rawValue = `${yearStr}-${monthStr}`;

        setSelectedMonthRaw(rawValue);
        setSelectedMonth(new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(newDate));
        setActiveDayMenu(null); // إغلاق قائمة التعديل عند تغيير الشهر
    };

    // ==========================================
    // جلب البيانات الخاصة بالمعلم (Queries)
    // ==========================================

    // 1. جلب الخصومات
    const { deductions, loadDeductions } = useTeacherDeductions(teacher?.id);

    // 2. جلب الحضور
    const { attendance: attendanceData, appliedBy: attendanceAppliedBy, notes: attendanceNotes, updateAttendanceAsync } = useTeacherAttendance(teacher?.id, selectedMonthRaw);

    // 3. جلب المصروفات/الرسوم للشهر المختار
    const { data: allFees = [] } = useQuery({
        queryKey: ['fees', 'month', selectedMonthRaw],
        queryFn: async () => {
            const feesByKey = await getFeesByMonth(selectedMonthRaw);
            const feesByLabel = await getFeesByMonth(selectedMonth);
            // دمج البيانات ومنع التكرار
            const seen = new Set();
            return [...feesByKey, ...feesByLabel].filter(f => {
                if (seen.has(f.id)) return false;
                seen.add(f.id);
                return true;
            });
        },
        enabled: !!selectedMonthRaw && isOpen,
        placeholderData: keepPreviousData
    });

    // 4. جلب عمليات تسليم النقدية (ما سلمه المعلم للمدير)
    const { data: handovers = [] } = useQuery({
        queryKey: ['handovers', teacher?.id, selectedMonthRaw],
        queryFn: () => getTeacherHandovers(teacher!.id, selectedMonthRaw),
        enabled: !!teacher?.id && !!selectedMonthRaw && isOpen,
        placeholderData: keepPreviousData
    });

    // 5. جلب الإعفاءات
    const { data: exemptions = [] } = useQuery({
        queryKey: ['free_exemptions', selectedMonthRaw],
        queryFn: async () => {
            const res = await fetch(`/api/records/exemptions?month=${encodeURIComponent(selectedMonthRaw)}`);
            if (!res.ok) {
                console.warn('تعذر جلب الإعفاءات:', await res.text());
                return [];
            }
            return (await res.json()) || [];
        },
        enabled: isOpen,
        placeholderData: keepPreviousData
    });

    // 6. جلب سجل الرواتب
    const { data: paymentsHistory = [] } = useQuery({
        queryKey: ['salaryPayments', teacher?.id, selectedMonthRaw],
        queryFn: async () => {
            if (!teacher?.id) return [];
            try {
                const [year, month] = selectedMonthRaw.split('-').map(Number);
                const result = await getTeacherSalaryPayments(teacher.id, year, month);
                return result || [];
            } catch (err) {
                console.error('Error fetching salary payments:', err);
                return [];
            }
        },
        enabled: !!teacher?.id,
        staleTime: 5 * 60 * 1000, // 5 دقائق
        placeholderData: keepPreviousData
    });

    // 6ب. جلب اختبارات الشهر كاملاً لطلاب المعلم (لحساب حوافز الإنتاج للراتب الثابت)
    const teacherGroupIdSet = new Set((groups || []).filter(g => g.teacherId === teacher?.id).map(g => g.id));
    const teacherStudentIds = (students || [])
        .filter(s => s.groupId && teacherGroupIdSet.has(s.groupId))
        .map(s => s.id);
    const { data: monthExams = [] } = useQuery({
        queryKey: ['teacher-month-exams', teacher?.id, selectedMonthRaw, teacherStudentIds.length],
        queryFn: () => getAllExams(selectedMonthRaw, undefined, teacherStudentIds),
        enabled: isOpen && !!teacher?.id && !!selectedMonthRaw && teacher.accountingType !== 'partnership' && teacherStudentIds.length > 0,
        placeholderData: keepPreviousData
    });

    // 7. ميوتيشن حذف سجل صرف الراتب
    const deleteSalaryMutation = useMutation({
        mutationFn: (paymentId: string) => deleteTransaction(paymentId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['salaryPayments', teacher?.id, selectedMonthRaw] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
        },
        onError: (error) => {
            console.error('خطأ في حذف الراتب:', error);
        }
    });

    // ====================================================================================
    // الحسابات المالية والإحصائيات (Business Logic)
    // ====================================================================================
    const dashboard = useTeacherDashboard(
        teacher,
        students,
        groups,
        allFees,
        handovers,
        exemptions,
        attendanceData,
        deductions,
        paymentsHistory,
        selectedMonthRaw,
        teachers,
        monthExams
    );

    // استخراج النتائج من الخطاف (Dashboard Hook)
    // نستخدم قيم افتراضية في حالة كان الـ dashboard غير موجود حالياً
    const {
        expectedExpenses = 0,
        collectedPayments = [],
        totalCollected = 0,
        managerCollectedPayments = [],
        totalCollectedByManager = 0,
        otherTeacherCollectedPayments = [],
        totalCollectedByOtherTeacher = 0,
        unpaidStudents = [],
        allExpectedStudents = [],
        realDeficit = 0,
        collectionHistoryMapped = [],
        totalHandedOver = 0,
        collectionOverage = 0,
        salaryStats = {
            basicSalary: 0,
            attendanceBasedSalary: 0,
            autoRewards: 0,
            manualRewardsTotal: 0,
            autoDeductions: 0,
            manualDeductionsTotal: 0,
            totalPaid: 0,
            totalEntitlement: 0,
            remainingToPay: 0,
            dailyRate: 0,
            isPartnership: false,
            isHybrid: false,
            partnershipPercentage: 0,
            totalCollectedForGroup: 0,
            directorReceivedTotal: 0,
            expectedPartnershipSalary: 0,
            totalWorkingDays: 22,
            attendedDays: 0,
            absentDays: 0,
            totalAbsentDays: 0,
            hourlyRate: 0,
            dailyHours: 4,
            weeklyWorkingDays: 5,
            examProduction: {
                totalStudents: 0,
                new: { count: 0, percentage: 0, maxBonus: 0, earned: 0 },
                near: { count: 0, percentage: 0, maxBonus: 0, earned: 0 },
                far: { count: 0, percentage: 0, maxBonus: 0, earned: 0 },
                totalEarned: 0,
            }
        }
    } = dashboard || {};

    const {
        basicSalary,
        attendanceBasedSalary,
        autoRewards,
        manualRewardsTotal,
        autoDeductions,
        manualDeductionsTotal,
        totalPaid,
        totalEntitlement,
        remainingToPay,
        dailyRate,
        isPartnership,
        isHybrid,
        partnershipPercentage,
        directorReceivedTotal,
        totalCollectedForGroup,
        totalWorkingDays,
        attendedDays,
        absentDays,
        totalAbsentDays,
        hourlyRate,
        dailyHours,
        weeklyWorkingDays,
        examProduction
    } = salaryStats;

    // ==========================================
    // الحالات الخاصة بالنماذج (States)
    // ==========================================
    const [showCollectedDetails, setShowCollectedDetails] = useState(false);
    const [showManagerCollectedDetails, setShowManagerCollectedDetails] = useState(false);
    const [showOtherTeacherCollectedDetails, setShowOtherTeacherCollectedDetails] = useState(false);
    const [showDeficitDetails, setShowDeficitDetails] = useState(false);
    // تبويب "التحصيل" غير متاح للمشرف، فنفتح على "الحضور" بدلاً منه كتبويب افتراضي
    const [activeTab, setActiveTab] = useState(user?.role === 'supervisor' ? 'attendance' : 'collection'); // التبويب النشط
    const [amount, setAmount] = useState(''); // مبلغ التحصيل
    const [notes, setNotes] = useState(''); // ملاحظات التحصيل

    // حالات عجز المجموعة
    const [deficitTab, setDeficitTab] = useState<DeficitTab>('unpaid');

    // حالات تقويم الحضور
    const [activeDayMenu, setActiveDayMenu] = useState<number | null>(null);
    const [tempStatus, setTempStatus] = useState<'present' | 'absent' | 'discipline' | 'reward'>('present');
    const [tempAmount, setTempAmount] = useState<'day' | 'half' | 'quarter' | 'three_quarters' | 'double'>('day');
    const [tempReason, setTempReason] = useState('');
    const [dayDetails, setDayDetails] = useState<Record<number, { reason: string, type: string }>>({});

    // ==========================================
    // معالجات الأحداث (Event Handlers)
    // ==========================================

    // 1. العفو عن طالب
    const handleExemptStudent = async (studentId: string, studentName: string, amount: number) => {
        if (!teacher) return;

        try {
            const res = await fetch('/api/records/exemptions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: studentId,
                    student_name: studentName,
                    teacher_id: teacher.id,
                    month: selectedMonthRaw,
                    amount: amount,
                    exempted_by: user?.displayName || 'المدير',
                }),
            });

            if (!res.ok) return;

            queryClient.invalidateQueries({ queryKey: ['free_exemptions', selectedMonthRaw] });
        } catch {
            // Silently ignore
        }
    };

    // 2. إلغاء العفو
    const handleRemoveExemption = async (studentId: string) => {
        try {
            const res = await fetch(`/api/records/exemptions?studentId=${encodeURIComponent(studentId)}&month=${encodeURIComponent(selectedMonthRaw)}`, { method: 'DELETE' });
            if (!res.ok) return;
            queryClient.invalidateQueries({ queryKey: ['free_exemptions', selectedMonthRaw] });
        } catch {
            // Silently ignore
        }
    };

    // 3. حذف عملية تحصيل خاطئة
    const handleDeleteFee = async (feeId: string, studentName: string) => {
        if (!isDirector) return alert('عذراً، هذه الصلاحية للمدير فقط.');
        if (!confirm(`هل أنت متأكد من حذف عملية التحصيل الخاصة بالطالب ${studentName}؟\nتنبيه: هذا الإجراء لا يمكن التراجع عنه وسيقوم بحذف العملية والمبلغ من الإجماليات.`)) return;

        try {
            await deleteFeeRecord(feeId);
            queryClient.invalidateQueries({ queryKey: ['fees'] });
            queryClient.invalidateQueries({ queryKey: ['fees', 'month', selectedMonthRaw] });
            alert('تم حذف عملية التحصيل بنجاح.');
        } catch (error) {
            console.error('Error deleting fee:', error);
            alert('حدث خطأ أثناء حذف عملية التحصيل');
        }
    };

    // 4. صرف جزء أو كامل الراتب
    const handlePaySalary = async (amount: number, type: string) => {
        if (amount <= 0 || !teacher) return alert('لا يمكن صرف مبلغ صفر أو سالب');

        try {
            const now = new Date();
            const transactionDate = selectedMonthRaw === currentMonthRaw ? now.toISOString().split('T')[0] : `${selectedMonthRaw}-01`;

            const res = await fetch('/api/finance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: Number(amount),
                    type: 'expense',
                    category: 'salary',
                    date: transactionDate,
                    description: `راتب ${teacher.fullName} - ${type}`,
                    relatedUserId: String(teacher.id),
                    performedBy: user?.uid || 'unknown'
                }),
            });
            const body = await res.json().catch(() => ({}));

            if (!res.ok) return alert('❌ فشل حفظ الراتب:\n' + (body.error || 'خطأ غير معروف'));

            alert('✅ تم صرف الراتب بنجاح');
            setTimeout(() => {
                queryClient.invalidateQueries({ queryKey: ['salaryPayments', teacher.id, selectedMonthRaw] });
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
            }, 500);
        } catch (error) {
            console.error('خطأ في حفظ الراتب:', error);
            alert('❌ حدث خطأ: ' + (error instanceof Error ? error.message : 'خطأ غير معروف'));
        }
    };

    // 6. إرسال تقرير الراتب عبر الواتساب
    const handleSendReport = () => {
        if (!teacher) return;
        const incentiveLines = !isPartnership && examProduction.totalEarned > 0
            ? `\nحوافز إنتاج الاختبارات: ${examProduction.totalEarned} ج.م (جديد: ${examProduction.new.earned} | قريب: ${examProduction.near.earned} | بعيد: ${examProduction.far.earned})`
            : '';
        const report = `
تقرير مستحقات المعلم: ${teacher.fullName}
الشهر: ${selectedMonth}
---------------------------
الراتب الأساسي: ${basicSalary} ج.م${incentiveLines}
المكافآت والحوافز: ${autoRewards + manualRewardsTotal + examProduction.totalEarned} ج.م
الخصومات والاستقطاعات (من الأساسي فقط): ${autoDeductions + manualDeductionsTotal} ج.م
صافي المستحق: ${totalEntitlement} ج.م
---------------------------
تم صرفه: ${totalPaid} ج.م
المتبقي للصرف: ${remainingToPay} ج.م
---------------------------
مركز الشاطبي
        `.trim();

        const whatsappUrl = getWhatsAppUrl(teacher.phone, report);
        window.open(whatsappUrl, '_blank');
    };

    // 9. إرسال مبلغ تحصيل (تسليم النقدية)
    const handleCollectionSubmit = async () => {
        if (!amount || !teacher || !user) return;

        try {
            const now = new Date();
            const todayStr = now.toISOString().split('T')[0];
            
            // تاريخ المعاملة لأغراض المحاسبة (Accounting Date)
            // إذا كان الشهر المختار هو الشهر الحالي، نستخدم تاريخ اليوم
            // أما إذا كان شهراً مختلفاً، نستخدم اليوم الأول من ذلك الشهر ليظهر في إحصائياته
            const transactionDate = selectedMonthRaw === currentMonthRaw ? todayStr : `${selectedMonthRaw}-01`;

            // تجهيز الوصف: إضافة التاريخ الفعلي للاستلام إذا كان مختلفاً عن شهر الإحصائية
            let finalDescription = notes || `تحصيل من المدرس ${teacher.fullName}`;
            if (selectedMonthRaw !== todayStr.substring(0, 7)) {
                const formattedToday = new Intl.DateTimeFormat('ar-EG', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                }).format(now);
                finalDescription += ` (استلم فعلياً بتاريخ: ${formattedToday})`;
            }

            await addTransaction({
                amount: Number(amount),
                type: 'income',
                category: 'تحصيل من مدرس',
                date: transactionDate,
                description: finalDescription,
                relatedUserId: teacher.id,
                performedBy: user?.uid || user?.displayName || 'غير معروف'
            });

            setAmount('');
            setNotes('');
            queryClient.invalidateQueries({ queryKey: ['handovers', teacher.id, selectedMonthRaw] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            alert('تم تسجيل عملية التحصيل بنجاح');
        } catch (error) {
            console.error("Error submitting collection:", error);
            alert('حدث خطأ أثناء تسجيل العملية');
        }
    };

    // 9ب. تسجيل استلام عجز التسليم بضغطة واحدة من بطاقة "عجز التسليم (معه)" مباشرة
    const handleQuickReceiveDeficit = async (deficitAmount: number) => {
        if (!deficitAmount || !teacher || !user) return;
        if (!confirm(`هل أنت متأكد من تسجيل استلام ${deficitAmount.toLocaleString()} ج.م من ${teacher.fullName}؟`)) return;

        try {
            const now = new Date();
            const todayStr = now.toISOString().split('T')[0];
            const transactionDate = selectedMonthRaw === currentMonthRaw ? todayStr : `${selectedMonthRaw}-01`;

            let finalDescription = `تسليم عجز التحصيل - ${teacher.fullName}`;
            if (selectedMonthRaw !== todayStr.substring(0, 7)) {
                const formattedToday = new Intl.DateTimeFormat('ar-EG', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                }).format(now);
                finalDescription += ` (استلم فعلياً بتاريخ: ${formattedToday})`;
            }

            await addTransaction({
                amount: deficitAmount,
                type: 'income',
                category: 'تحصيل من مدرس',
                date: transactionDate,
                description: finalDescription,
                relatedUserId: teacher.id,
                performedBy: user?.uid || user?.displayName || 'غير معروف'
            });

            queryClient.invalidateQueries({ queryKey: ['handovers', teacher.id, selectedMonthRaw] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            alert('تم تسجيل استلام المبلغ بنجاح');
        } catch (error) {
            console.error("Error quick-receiving deficit:", error);
            alert('حدث خطأ أثناء تسجيل العملية');
        }
    };

    // 10. حفظ تعديلات الانضباط/المكافأة من التقويم
    const handleAddDiscipline = async () => {
        if (!activeDayMenu || !teacher) return;

        try {
            const [year, month] = selectedMonthRaw.split('-').map(Number);
            const daysInMonth = new Date(year, month, 0).getDate();

            if (activeDayMenu > daysInMonth) {
                alert(`اليوم ${activeDayMenu} غير موجود في الشهر المختار.`);
                setActiveDayMenu(null);
                return;
            }

            let finalStatus: TeacherAttendanceStatus = 'present';
            if (tempStatus === 'present') finalStatus = 'present';
            else if (tempStatus === 'absent') finalStatus = 'absent';
            else if (tempStatus === 'discipline') finalStatus = tempAmount === 'day' ? 'absent' : tempAmount === 'three_quarters' ? 'three_quarters' : tempAmount === 'half' ? 'half' : tempAmount === 'double' ? 'double_absent' : 'quarter';
            else if (tempStatus === 'reward') finalStatus = tempAmount === 'day' ? 'full_reward' : tempAmount === 'half' ? 'half_reward' : 'quarter_reward';

            const date = `${selectedMonthRaw}-${String(activeDayMenu).padStart(2, '0')}`;
            // نسجّل السبب كملاحظة دائمة على سجل الحضور نفسه (وليس فقط في إشعار عابر)، حتى يبقى
            // واضحاً بعد إعادة التحميل أن هذا خصم/غياب يدوي من المدير - يختلف عن خصومات الأتمتة
            // التي تبدأ دائماً بنص "مخالفة أتمتة: " (راجع automationService.ts)
            let manualNotes: string | undefined;
            if (tempStatus === 'absent') manualNotes = 'غياب يدوي';
            else if (tempStatus === 'discipline') manualNotes = tempReason || 'خصم يدوي';
            else if (tempStatus === 'reward') manualNotes = tempReason || 'مكافأة يدوية';
            await updateAttendanceAsync({ date, status: finalStatus, notes: manualNotes });

            if (tempStatus === 'discipline' || tempStatus === 'reward') {
                const numericAmount = tempAmount === 'day' ? 1 : tempAmount === 'double' ? 2 : tempAmount === 'three_quarters' ? 0.75 : tempAmount === 'half' ? 0.5 : 0.25;
                const specificDate = `${selectedMonthRaw}-${String(activeDayMenu).padStart(2, '0')}`;
                const note = tempReason ? `${tempReason} (بتاريخ ${specificDate})` : `إجراء إداري لليوم الموافق ${specificDate}`;
                const isReward = tempStatus === 'reward';

                await createNotification({
                    teacherId: isReward ? null : teacher.id,
                    type: isReward ? 'reward' : 'deduction',
                    title: isReward ? 'مكافأة' : 'خصم',
                    message: `${isReward ? 'مكافأة' : 'خصم'}: ${teacher.fullName} - ${numericAmount} يوم`,
                    reason: note,
                    amount: numericAmount,
                    relatedDate: specificDate,
                });
            }

            if (tempReason) setDayDetails(prev => ({ ...prev, [activeDayMenu]: { reason: tempReason, type: tempStatus } }));

            setActiveDayMenu(null);
            setTempReason('');
        } catch (error) {
            console.error("Error in handleAddDiscipline:", error);
            alert(`حدث خطأ أثناء حفظ التعديلات:\n${getErrorMessage(error)}`);
        }
    };

    // ==========================================
    // تأثيرات جانبية (Effects)
    // ==========================================
    useEffect(() => {
        if (teacher && isOpen) {
            loadDeductions();
        }
    }, [teacher, isOpen, loadDeductions]);

    // معالجة الضغط على زر الرجوع في المتصفح لإغلاق النافذة
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const handlePopState = () => {
            onCloseRef.current();
        };

        if (isOpen) {
            window.history.pushState({ isTeacherModalOpen: true }, '');
            window.addEventListener('popstate', handlePopState);
            
            return () => {
                window.removeEventListener('popstate', handlePopState);
                if (window.history.state?.isTeacherModalOpen) {
                    window.history.back();
                }
            };
        }
    }, [isOpen]);

    // ==========================================
    // التحميل المُسبق (Prefetch) للشهور المجاورة لسرعة التصفح
    // ==========================================
    useEffect(() => {
        if (!teacher?.id || !isOpen || !selectedMonthRaw) return;

        const [year, month] = selectedMonthRaw.split('-').map(Number);

        // جلب الشهر السابق والتالي في الخلفية
        [-1, 1].forEach(offset => {
            const adj = new Date(year, month - 1 + offset, 1);
            const adjRaw = `${adj.getFullYear()}-${String(adj.getMonth() + 1).padStart(2, '0')}`;

            queryClient.prefetchQuery({
                queryKey: ['salaryPayments', teacher.id, adjRaw],
                queryFn: async () => {
                    const [y, m] = adjRaw.split('-').map(Number);
                    return await getTeacherSalaryPayments(teacher.id, y, m);
                },
                staleTime: 5 * 60 * 1000,
            });

            queryClient.prefetchQuery({
                queryKey: ['fees', 'month', adjRaw],
                queryFn: async () => {
                    const feesByKey = await getFeesByMonth(adjRaw);
                    const feesByLabel = await getFeesByMonth(adjRaw);
                    const seen = new Set();
                    return [...feesByKey, ...feesByLabel].filter(f => {
                        if (seen.has(f.id)) return false;
                        seen.add(f.id);
                        return true;
                    });
                },
                staleTime: 5 * 60 * 1000,
            });

            queryClient.prefetchQuery({
                queryKey: ['handovers', teacher.id, adjRaw],
                queryFn: () => getTeacherHandovers(teacher.id, adjRaw),
                staleTime: 5 * 60 * 1000,
            });

            queryClient.prefetchQuery({
                queryKey: ['teacher-attendance', teacher.id, adjRaw],
                queryFn: () => getTeacherAttendance(teacher.id, adjRaw),
                staleTime: 5 * 60 * 1000,
            });
        });
    }, [teacher?.id, selectedMonthRaw, isOpen, queryClient]);

    // ==========================================
    // واجهة المستخدم: تعريف التبويبات
    // ==========================================
    const tabs = [
        { id: 'collection', label: 'التحصيل', icon: CircleDollarSign },
        { id: 'attendance', label: 'الحضور', icon: Calendar },
        { id: 'payroll', label: 'الراتب', icon: CreditCard },
        { id: 'agreement', label: 'الاتفاق', icon: FileText },
        { id: 'notes', label: 'ملحوظات', icon: StickyNote },
    ].filter(tab => {
        // المشرف ممنوع من رؤية التحصيل/الراتب الخاصين بمعلم آخر، لكنه يقدر
        // يشوف تحصيله وراتبه هو في ملفه الشخصي (لما يفتح سجله هو نفسه)
        const isOwnProfile = user?.role === 'supervisor' && teacher?.id === user?.teacherId;
        if (user?.role === 'supervisor' && !isOwnProfile) return tab.id !== 'payroll' && tab.id !== 'collection';
        return true;
    });

    // ==========================================
    // واجهة المستخدم: محتوى التبويبات (Render)
    // ==========================================
    const renderTabContent = () => {
        switch (activeTab) {
            // ----------------------------------------
            // تبويب التحصيل (Collection)
            // ----------------------------------------
            case 'collection':  
                return (
                    <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader size={24} className="animate-spin text-blue-600" /></div>}>
                        <TeacherCollectionTab
                            teacher={teacher}
                            isTeacher={isTeacher}
                            updateMonth={updateMonth}
                            selectedMonthRaw={selectedMonthRaw}
                            amount={amount}
                            setAmount={setAmount}
                            notes={notes}
                            setNotes={setNotes}
                            handleCollectionSubmit={handleCollectionSubmit}
                            expectedExpenses={expectedExpenses}
                            totalCollected={totalCollected}
                            totalCollectedByManager={totalCollectedByManager}
                            totalHandedOver={totalHandedOver}
                            collectionHistoryMapped={collectionHistoryMapped}
                            setShowCollectedDetails={setShowCollectedDetails}
                            setShowManagerCollectedDetails={setShowManagerCollectedDetails}
                            setShowOtherTeacherCollectedDetails={setShowOtherTeacherCollectedDetails}
                            totalCollectedByOtherTeacher={totalCollectedByOtherTeacher}
                            setShowDeficitDetails={(val) => { setDeficitTab('unpaid'); setShowDeficitDetails(val); }}
                            onShowExpectedDetails={() => { setDeficitTab('paid'); setShowDeficitDetails(true); }}
                            realDeficit={realDeficit}
                            unpaidStudents={unpaidStudents}
                            handleDeleteFee={handleDeleteFee}
                            collectionOverage={collectionOverage}
                            onQuickReceiveDeficit={handleQuickReceiveDeficit}
                            isDirector={user?.role === 'director'}
                            totalCollectedForGroup={totalCollectedForGroup}
                            totalPaid={totalPaid}
                        />
                    </Suspense>
                );
            // --------------------------------------------------------------------------------
            // تبويب الحضور والانصراف (Attendance)
            // ----------------------------------------
            case 'attendance':
                return (
                    <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader size={24} className="animate-spin text-blue-600" /></div>}>
                        <TeacherAttendanceTab
                            updateMonth={updateMonth}
                            selectedMonthRaw={selectedMonthRaw}
                            selectedMonth={selectedMonth}
                            attendanceData={attendanceData}
                            appliedByData={attendanceAppliedBy}
                            notesData={attendanceNotes}
                            isTeacher={isTeacher}
                            activeDayMenu={activeDayMenu}
                            setActiveDayMenu={setActiveDayMenu}
                            setTempStatus={setTempStatus}
                            tempStatus={tempStatus}
                            handleAddDiscipline={handleAddDiscipline}
                            tempAmount={tempAmount}
                            setTempAmount={setTempAmount}
                            tempReason={tempReason}
                            setTempReason={setTempReason}
                            dayDetails={dayDetails}
                            setDayDetails={setDayDetails}
                            updateAttendanceAsync={updateAttendanceAsync}
                            dailyRate={dailyRate}
                            deductions={deductions}
                        />
                    </Suspense>
                );
            // --------------------------------------------------------------------------------
            // تبويب الراتب والمحاسبة المالية (Payroll)
            // ----------------------------------------
            case 'payroll':
                return (
                    <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader size={24} className="animate-spin text-blue-600" /></div>}>
                        <TeacherPayrollTab
                            selectedMonth={selectedMonth}
                            selectedMonthRaw={selectedMonthRaw}
                            updateMonth={updateMonth}
                            basicSalary={attendanceBasedSalary}
                            autoRewards={autoRewards}
                            manualRewardsTotal={manualRewardsTotal}
                            autoDeductions={autoDeductions}
                            manualDeductionsTotal={manualDeductionsTotal}
                            totalPaid={totalPaid}
                            totalEntitlement={totalEntitlement}
                            remainingToPay={remainingToPay}
                            totalWorkingDays={totalWorkingDays}
                            attendedDays={attendedDays}
                            absentDays={absentDays}
                            totalAbsentDays={totalAbsentDays}
                            dailyRate={dailyRate}
                            hourlyRate={hourlyRate}
                            dailyHours={dailyHours}
                            weeklyWorkingDays={weeklyWorkingDays}
                            isTeacher={isTeacher}
                            isDirector={user?.role === 'director'}
                            paymentsHistory={paymentsHistory}
                            handlePaySalary={handlePaySalary}
                            handleSendReport={handleSendReport}
                            deleteSalaryMutation={deleteSalaryMutation}
                            isPartnership={isPartnership}
                            isHybrid={isHybrid}
                            partnershipPercentage={partnershipPercentage}
                            directorReceivedTotal={directorReceivedTotal}
                            totalCollected={totalCollected}
                            totalCollectedByManager={totalCollectedByManager}
                            totalCollectedForGroup={totalCollectedForGroup}
                            expectedPartnershipSalary={salaryStats.expectedPartnershipSalary}
                            examProduction={examProduction}
                        />
                    </Suspense>
                );
            // ----------------------------------------
            // تبويب بنود الاتفاق (Agreement)
            // ----------------------------------------
            case 'agreement':
                return (
                    <TeacherAgreementTab teacher={teacher} />
                );
            // ----------------------------------------
            // تبويب الملحوظات (Notes)
            // ----------------------------------------
            case 'notes':
                return (
                    <TeacherNotesTab teacher={teacher} isDirector={user?.role === 'director'} />
                );
        }
    };

    // ==========================================
    // واجهة المستخدم: الهيكل الرئيسي (Main Return JSX)
    // ==========================================
    if (!teacher) return null;
    return (
        <>
            <FadeIn show={isOpen} className="fixed inset-0 z-[200]">
                <div onClick={onClose} className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" />
            </FadeIn>
            <SlideIn show={isOpen}
                className="fixed inset-0 z-[200] flex items-center justify-center p-2 md:p-4"
            >
                <div className="bg-white rounded-[40px] md:rounded-[56px] shadow-2xl overflow-hidden flex flex-col border border-white/20 w-full max-w-full md:max-w-7xl h-[90vh] md:h-[90vh]">
                    {/* رأس النافذة (Header) */}
                    <div className="p-3.5 md:p-5 relative bg-white border-b border-gray-50 shrink-0 space-y-2.5">
                        {/* الصف الأول: الاسم وزر الإغلاق */}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <h2 className="text-base md:text-2xl font-black text-slate-900 truncate leading-tight">{teacher!.fullName}</h2>
                                {!isDirector && (
                                    <span className="text-blue-500 font-bold text-[10px] md:text-xs whitespace-nowrap bg-blue-50 px-2.5 py-0.5 rounded-full">الملف الشخصي</span>
                                )}
                            </div>
                            <button onClick={onClose} className="w-8 h-8 md:w-10 md:h-10 bg-slate-100/80 rounded-xl md:rounded-2xl flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-all shrink-0" title="إغلاق">
                                <X size={18} className="md:w-5 md:h-5" />
                            </button>
                        </div>

                        {/* الصف الثاني تحت الاسم: مقسوم بين اختيار الشهر الموحد (يمين) وأيقونات المسح والتعديل والاتصال (يسار) */}
                        <div className={cn("grid gap-1.5 md:gap-4 items-center", isDirector ? "grid-cols-[1.45fr_1fr] md:grid-cols-2" : "grid-cols-1")}>
                            <div className="flex flex-row-reverse items-center justify-between bg-slate-50 px-1 py-1 md:px-3 md:py-1.5 rounded-2xl border border-slate-100 gap-0.5 md:gap-1.5 min-w-0 h-10 md:h-12">
                                <button
                                    type="button"
                                    onClick={() => updateMonth(-1)}
                                    className="w-6 h-7 md:w-9 md:h-9 flex items-center justify-center rounded-xl bg-white border border-slate-100 text-slate-500 hover:bg-slate-100 transition-all shrink-0"
                                    title="الشهر السابق"
                                >
                                    <ChevronRight size={14} className="md:w-4 md:h-4" />
                                </button>

                                <div className="flex-1 min-w-0 flex justify-center">
                                    <div className="bg-white px-1.5 md:px-4 py-1 md:py-1.5 rounded-xl border border-slate-100 text-[11px] md:text-sm font-black flex items-center justify-center gap-1 md:gap-1.5 text-slate-700 relative w-full max-w-[170px] md:max-w-[240px] shadow-2xs">
                                        <span className="whitespace-nowrap shrink-0" dir="ltr">{selectedMonthRaw}</span>
                                        <Calendar size={12} className="text-teal-500 shrink-0 md:w-3.5 md:h-3.5" />
                                        <input
                                            type="month"
                                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                            value={selectedMonthRaw}
                                            onChange={(e) => updateMonth(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => updateMonth(currentMonthRaw)}
                                    className="w-6 h-7 md:w-9 md:h-9 flex items-center justify-center rounded-xl bg-white border border-slate-100 text-slate-500 hover:bg-slate-100 transition-all shrink-0"
                                    title="الشهر الحالي"
                                >
                                    <ChevronLeft size={14} className="md:w-4 md:h-4" />
                                </button>
                            </div>

                            {isDirector && (
                                <div className="flex items-center justify-evenly bg-slate-50 px-2 rounded-2xl border border-slate-100 h-10 md:h-12">
                                    {user?.role === 'director' && (
                                        <>
                                            <button onClick={() => onDelete?.(teacher!)} className="flex-1 h-8 md:h-9 flex items-center justify-center text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all" title="حذف"><Trash2 size={16} className="md:w-[18px] md:h-[18px]" /></button>
                                            <button onClick={() => onEdit?.(teacher!)} className="flex-1 h-8 md:h-9 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all" title="تعديل"><Edit3 size={16} className="md:w-[18px] md:h-[18px]" /></button>
                                        </>
                                    )}
                                    <a href={`tel:${teacher!.phone}`} className="flex-1 h-8 md:h-9 flex items-center justify-center text-slate-500 hover:text-blue-500 hover:bg-blue-50 rounded-xl transition-all" title="اتصال"><Phone size={16} className="md:w-[18px] md:h-[18px]" /></a>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* شريط التبويبات (Navigation Tabs) */}
                    <div className="flex flex-row border-b border-gray-50 px-2 md:px-8 bg-white sticky top-0 z-10 overflow-x-auto no-scrollbar scroll-smooth whitespace-nowrap md:justify-start justify-around">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={cn(
                                        "flex flex-row items-center gap-1 md:gap-2 px-4 md:px-6 py-4 md:py-6 text-[11px] md:text-[13px] font-black transition-all relative shrink-0",
                                        isActive ? "text-blue-600 scale-105" : "text-slate-400 hover:text-slate-600"
                                    )}
                                >
                                    <Icon size={18} className={cn(isActive ? "text-blue-600" : "text-slate-300")} />
                                    <span className="hidden md:inline">{tab.label}</span>
                                    {isActive && (
                                        <div className="absolute bottom-0 left-0 right-0 h-[4px] bg-blue-600 rounded-t-full" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* مساحة عرض المحتوى (Main Content Area) */}
                    <div className="flex-1 overflow-y-auto bg-[#FBFDFF] p-4 md:p-10 no-scrollbar">
                        <div className="max-w-5xl mx-auto">
                            {renderTabContent()}
                        </div>
                    </div>
                </div>
            </SlideIn>

                    {/* ========================================== */}
                    {/* النوافذ الفرعية (Sub-modals for details) */}
                    {/* ========================================== */}

                    {/* نافذة تفاصيل تحصيل المدرس */}
                    <Suspense fallback={null}>
                        <TeacherCollectedPaymentsModal
                            isOpen={showCollectedDetails}
                            onClose={() => setShowCollectedDetails(false)}
                            title="تفاصيل ما حصله المدرس"
                            totalAmount={totalCollected}
                            payments={collectedPayments}
                            isDirector={isDirector}
                            onDeleteFee={handleDeleteFee}
                            accentColor="blue"
                        />
                    </Suspense>

                    {/* نافذة تفاصيل تحصيل المدير */}
                    <Suspense fallback={null}>
                        <TeacherCollectedPaymentsModal
                            isOpen={showManagerCollectedDetails}
                            onClose={() => setShowManagerCollectedDetails(false)}
                            title="ما حصله المدير من المجموعة"
                            totalAmount={totalCollectedByManager}
                            payments={managerCollectedPayments}
                            isDirector={isDirector}
                            onDeleteFee={handleDeleteFee}
                            accentColor="indigo"
                        />
                    </Suspense>

                    {/* نافذة تفاصيل ما حصّله مدرّسون آخرون لطلاب هذه المجموعة */}
                    <Suspense fallback={null}>
                        <TeacherCollectedPaymentsModal
                            isOpen={showOtherTeacherCollectedDetails}
                            onClose={() => setShowOtherTeacherCollectedDetails(false)}
                            title="تحصيل مدرس آخر"
                            totalAmount={totalCollectedByOtherTeacher}
                            payments={otherTeacherCollectedPayments}
                            isDirector={isDirector}
                            onDeleteFee={handleDeleteFee}
                            accentColor="violet"
                        />
                    </Suspense>

                    {/* نافذة تفاصيل عجز المجموعة الحقيقي - الطلاب المدينين */}
                    <TeacherDeficitModal
                        isOpen={showDeficitDetails}
                        onClose={() => setShowDeficitDetails(false)}
                        realDeficit={realDeficit}
                        allStudents={allExpectedStudents}
                        deficitTab={deficitTab}
                        setDeficitTab={(tab) => setDeficitTab(tab)}
                        isDirector={isDirector}
                        handleExemptStudent={handleExemptStudent}
                        handleRemoveExemption={handleRemoveExemption}
                        monthName={selectedMonth}
                        senderName={isDirector ? (user?.displayName || 'إدارة المركز') : teacher?.fullName}
                        selectedMonthRaw={selectedMonthRaw}
                    />
        </>
    );
}