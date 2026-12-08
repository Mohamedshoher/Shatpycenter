import { normalize } from '@/lib/utils';

// ==========================================================
// دالة واحدة موحّدة لحساب راتب المعلم
// تُستخدم في صفحة المعلم (تبويب الراتب) وصفحة المالية (حالة صرف الرواتب)
// لضمان تطابق النتائج بدقة متناهية بين الصفحتين.
// ==========================================================

interface SalaryTeacher {
    id: string;
    fullName: string;
    phone?: string;
    accountingType?: string;
    dailyHours?: number;
    weeklyWorkingDays?: number;
    partnershipPercentage?: number;
    salary?: number;
    newExamBonus?: number;
    nearExamBonus?: number;
    farExamBonus?: number;
    activationDate?: string; // تاريخ آخر تنشيط فعلي (YYYY-MM-DD) - لحساب غياب تلقائي عن الأيام السابقة له
}

interface SalaryExam {
    studentId: string;
    type?: string | null;
    grade?: string | null;
    date?: string | null;
}

interface SalaryStudent {
    id: string;
    groupId: string | null;
    status: string;
    archivedDate?: string;
    enrollmentDate: string;
    monthlyAmount?: number;
}

interface SalaryGroup {
    id: string;
    teacherId: string | null;
}

interface SalaryFee {
    studentId: string;
    amount: string | number;
    createdBy?: string;
    collectedById?: string;
    collected_by_id?: string;
    // المجموعة المستحقة فعلياً لهذه الدفعة (لو حُدِّدت صراحة وقت التحصيل)، بديلاً عن
    // مجموعة الطالب الحالية التي قد تكون تغيّرت بعد تحصيل دفعة متأخرة لشهر سابق
    creditedGroupId?: string | null;
}

interface SalaryAmountRecord {
    amount: string | number;
}

interface SalaryDeduction {
    teacherId: string;
    appliedDate: string | Date;
    reason: string;
    appliedBy?: string;
    amount: string | number;
}

export interface TeacherSalaryInput {
    teacher: SalaryTeacher;
    students: SalaryStudent[];
    groups: SalaryGroup[];
    allFees: SalaryFee[];
    handovers: SalaryAmountRecord[];
    exemptions: unknown[];
    attendanceData: Record<string, string>;
    deductions: SalaryDeduction[];
    paymentsHistory: SalaryAmountRecord[];
    selectedMonthRaw: string;
    allTeachers: SalaryTeacher[];
    exams?: SalaryExam[];
}

export interface ExamIncentiveItem {
    count: number;
    percentage: number;
    maxBonus: number;
    earned: number;
}

export interface ExamProductionBreakdown {
    totalStudents: number;
    new: ExamIncentiveItem;
    near: ExamIncentiveItem;
    far: ExamIncentiveItem;
    totalEarned: number;
}

export interface TeacherSalaryStats {
    expectedExpenses: number;
    totalCollected: number;
    totalCollectedByManager: number;
    totalHandedOver: number;
    directorReceivedTotal: number;
    totalCollectedForGroup: number;
    basicSalary: number;
    attendanceBasedSalary: number;
    autoRewards: number;
    manualRewardsTotal: number;
    autoDeductions: number;
    manualDeductionsTotal: number;
    totalPaid: number;
    totalEntitlement: number;
    remainingToPay: number;
    dailyRate: number;
    hourlyRate: number;
    dailyHours: number;
    weeklyWorkingDays: number;
    isPartnership: boolean;
    isHybrid: boolean;
    partnershipPercentage: number;
    expectedPartnershipSalary: number;
    totalWorkingDays: number;
    attendedDays: number;
    absentDays: number;
    totalAbsentDays: number;
    examProduction: ExamProductionBreakdown;
}

/**
 * دالة مساعدة لتحويل المبلغ إلى رقم بأمان حتى لو جاء كنص أو رقم
 */
export const parseAmount = (val: string | number | null | undefined): number => {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    return Number(String(val).replace(/[^0-9.]/g, '')) || 0;
};

/**
 * استخراج مفتاح الشهر YYYY-MM من السلسلة دون التأثر بالمنطقة الزمنية
 */
export const getMonthKeyFromDate = (dateVal: string | Date | null | undefined): string => {
    if (!dateVal) return '';
    if (typeof dateVal === 'string' && dateVal.length >= 7) {
        return dateVal.slice(0, 7);
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const computeTeacherSalaryStats = (input: TeacherSalaryInput): TeacherSalaryStats => {
    const {
        teacher,
        students,
        groups,
        allFees,
        handovers,
        attendanceData,
        deductions,
        paymentsHistory,
        selectedMonthRaw,
        allTeachers,
        exams = [],
    } = input;

    const teacherGroupIds = groups.filter(g => g.teacherId === teacher.id).map(g => g.id);

    // Map لتحسين سرعة البحث عن الطالب في O(1) بدلاً من O(n)
    const studentMap = new Map<string, SalaryStudent>(students.map(s => [s.id, s]));

    // المجموعة الفعلية المستحقة لهذه الدفعة: المحدَّدة صراحة عليها، وإلا مجموعة الطالب الحالية
    // (مهم حتى لا تنتقل دفعة متأخرة لشهر قديم إلى المدرس الحالي بعد انتقال الطالب)
    const getFeeEffectiveGroupId = (fee: SalaryFee, student: SalaryStudent | undefined): string | null =>
        fee.creditedGroupId || student?.groupId || null;

    // دالة للتحقق إذا كان المنشئ معلماً آخر
    const isOtherTeacher = (createdBy: string | undefined) => {
        if (!createdBy || createdBy === 'غير معروف') return false;
        const normalizedCreator = normalize(createdBy);
        return allTeachers.some(t =>
            t.id !== teacher.id && (
                normalize(t.fullName) === normalizedCreator ||
                t.phone === createdBy
            )
        );
    };

    // 1. Expected expenses (المصروفات المتوقعة)
    // تشمل الطلاب غير المؤرشفين أو الذين تم أرشفهم بعد الشهر المحدد
    const expectedExpenses = students
        .filter(s => {
            const isArchivedAfterSelectedMonth = s.status === 'archived' &&
                s.archivedDate && s.archivedDate.length >= 7 &&
                s.archivedDate.substring(0, 7) > selectedMonthRaw;
            const isMember = s.groupId && teacherGroupIds.includes(s.groupId) && (s.status !== 'archived' || isArchivedAfterSelectedMonth);
            if (!isMember) return false;
            return s.enrollmentDate && s.enrollmentDate.length >= 7 && s.enrollmentDate.substring(0, 7) <= selectedMonthRaw;
        })
        .reduce((sum, s) => sum + (Number(s.monthlyAmount) || 0), 0);

    // 2. ما حصله المعلم
    const totalCollected = allFees
        .filter(f => {
            const student = studentMap.get(f.studentId);
            const effectiveGroupId = getFeeEffectiveGroupId(f, student);
            const isTeacherStudent = !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
            const isCollectedByTeacher = (f.collectedById && f.collectedById === teacher.id) ||
                (f.collected_by_id && f.collected_by_id === teacher.id) ||
                f.createdBy === teacher.fullName ||
                f.createdBy === teacher.phone ||
                (f.createdBy && normalize(f.createdBy) === normalize(teacher.fullName));
            return isCollectedByTeacher || (isTeacherStudent && (!f.createdBy || f.createdBy === 'غير معروف'));
        })
        .reduce((sum, f) => sum + parseAmount(f.amount), 0);

    // 3. ما حصله المدير مباشرة
    const totalCollectedByManager = allFees
        .filter(f => {
            const student = studentMap.get(f.studentId);
            const effectiveGroupId = getFeeEffectiveGroupId(f, student);
            const isTeacherStudent = !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
            const isCollectedByThisTeacher = (f.collectedById && f.collectedById === teacher.id) ||
                (f.collected_by_id && f.collected_by_id === teacher.id) ||
                f.createdBy === teacher.fullName ||
                (f.createdBy && normalize(f.createdBy) === normalize(teacher.fullName));
            return isTeacherStudent && !isCollectedByThisTeacher && !isOtherTeacher(f.createdBy) && f.createdBy && f.createdBy !== 'غير معروف';
        })
        .reduce((sum, f) => sum + parseAmount(f.amount), 0);

    // 4. المبالغ المسلّمة للمدير
    const totalHandedOver = handovers.reduce((sum, h) => sum + parseAmount(h.amount), 0);

    // 5. إجمالي تحصيل المجموعة + إجمالي ما استلمه المدير (أساس حساب الشراكة)
    const totalCollectedForGroup = allFees
        .filter(f => {
            const student = studentMap.get(f.studentId);
            const effectiveGroupId = getFeeEffectiveGroupId(f, student);
            return !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
        })
        .reduce((sum, f) => sum + parseAmount(f.amount), 0);

    const directorReceivedTotal = totalCollectedByManager + totalHandedOver;

    // 6. الراتب الأساسي
    const isPartnership = teacher.accountingType === 'partnership';
    const isHybrid = teacher.accountingType === 'hybrid';
    const usesPercentagePool = isPartnership || isHybrid;
    const dailyHours = Number(teacher.dailyHours) || 4;
    const weeklyWorkingDays = Number(teacher.weeklyWorkingDays) || 5;
    const standardWorkingDays = Math.max(1, Math.round(weeklyWorkingDays * 4.33));

    const percentage = Number(teacher.partnershipPercentage) || 0;
    const fullPercentageShare = usesPercentagePool ? (directorReceivedTotal * percentage) / 100 : 0;

    let basicSalary = 0;
    if (isPartnership) {
        basicSalary = fullPercentageShare;
    } else if (isHybrid) {
        // النظام المزدوج: 65% من نصيب المعلم راتب أساسي
        basicSalary = Math.round((fullPercentageShare * 0.65) * 100) / 100;
    } else {
        basicSalary = Number(teacher.salary) || 0;
    }

    const expectedPartnershipSalary = usesPercentagePool ? (expectedExpenses * percentage) / 100 : 0;

    // القيمة اليومية: للمرتب الثابت من راتبه، وللشراكة من المتوقع جمعه، وللمزدوج من 65% من المتوقع جمعه
    const dailyRate = isPartnership
        ? expectedPartnershipSalary / standardWorkingDays
        : isHybrid
            ? (expectedPartnershipSalary * 0.65) / standardWorkingDays
            : (Number(teacher.salary) || 0) / standardWorkingDays;

    // أجر الساعة الواحدة
    const hourlyRate = dailyHours > 0 ? dailyRate / dailyHours : 0;

    // 7. أيام الغياب من سجل الحضور الفعلي فقط (مطابق تماماً لتقويم الحضور بدون غياب تلقائي وهمي)
    let absentDays = 0;
    Object.values(attendanceData || {}).forEach((status) => {
        if (status === 'absent') absentDays += 1;
        else if (status === 'double_absent') absentDays += 2;
        else if (status === 'three_quarters') absentDays += 0.75;
        else if (status === 'half') absentDays += 0.5;
        else if (status === 'quarter') absentDays += 0.25;
    });

    const totalWorkingDays = standardWorkingDays;
    const totalAbsentDays = absentDays;
    const attendedDays = Math.max(0, totalWorkingDays - totalAbsentDays);

    // الراتب الأساسي على أساس أيام الحضور فقط (للمرتب الثابت؛ وفي الشراكة والمزدوج يُخصم الغياب في بند الخصومات)
    const attendanceBasedSalary = usesPercentagePool
        ? basicSalary
        : Math.round((dailyRate * attendedDays) * 100) / 100;

    // خصومات تلقائية (حسب الحضور)
    const autoDeductions = Math.round((absentDays * dailyRate) * 100) / 100;

    // مكافآت تلقائية (حسب الحضور)
    const autoRewards = Object.values(attendanceData || {}).reduce((acc: number, status) => {
        if (status === 'full_reward') return acc + dailyRate;
        if (status === 'half_reward') return acc + (dailyRate * 0.5);
        if (status === 'quarter_reward') return acc + (dailyRate * 0.25);
        return acc;
    }, 0);

    // مكافآت يدوية لهذا المعلم
    const manualRewardsTotal = deductions
        .filter(d => {
            const dMonthRaw = getMonthKeyFromDate(d.appliedDate);
            return d.teacherId === teacher.id && dMonthRaw === selectedMonthRaw && d.reason && d.reason.startsWith('مكافأة:');
        })
        .reduce((acc: number, curr) => acc + Math.abs(parseAmount(curr.amount)), 0);

    // خصومات يدوية لهذا المعلم
    const manualDeductionsTotal = deductions
        .filter(d => {
            const dMonthRaw = getMonthKeyFromDate(d.appliedDate);
            return d.teacherId === teacher.id && dMonthRaw === selectedMonthRaw && (!d.reason || !d.reason.startsWith('مكافأة:')) && d.appliedBy !== 'system-automation';
        })
        .reduce((acc: number, curr) => acc + parseAmount(curr.amount), 0);

    const totalPaid = paymentsHistory.reduce((acc, curr) => acc + parseAmount(curr.amount), 0);

    // 8. حوافز الإنتاج الشهرية بالاختبارات (للمعلمين ذوي الراتب الثابت فقط)
    // تُحسب على مدار الشهر كاملاً بنسبة الطلاب الحاصلين على "ممتاز" أو "جيد جداً" من إجمالي طلاب المعلم
    const activeTeacherStudents = students.filter(s => {
        const isArchivedAfterSelectedMonth = s.status === 'archived' &&
            s.archivedDate && s.archivedDate.length >= 7 &&
            s.archivedDate.substring(0, 7) > selectedMonthRaw;
        const isMember = s.groupId && teacherGroupIds.includes(s.groupId) && (s.status !== 'archived' || isArchivedAfterSelectedMonth);
        if (!isMember) return false;
        return !s.enrollmentDate || s.enrollmentDate.length < 7 || s.enrollmentDate.substring(0, 7) <= selectedMonthRaw;
    });
    const teacherStudentIds = new Set(activeTeacherStudents.map(s => s.id));
    const lastExamByType: Record<'new' | 'near' | 'far', Map<string, { grade: string; date: string }>> = {
        new: new Map(),
        near: new Map(),
        far: new Map(),
    };

    for (const exam of exams) {
        if (!teacherStudentIds.has(exam.studentId)) continue;
        if (getMonthKeyFromDate(exam.date) !== selectedMonthRaw) continue;
        const t = exam.type?.trim();
        const key = t === 'جديد' ? 'new' : t === 'ماضي قريب' ? 'near' : t === 'ماضي بعيد' ? 'far' : null;
        if (!key) continue;
        const examDate = exam.date || '';
        const existing = lastExamByType[key].get(exam.studentId);
        if (!existing || examDate >= existing.date) {
            lastExamByType[key].set(exam.studentId, { grade: exam.grade || '', date: examDate });
        }
    }

    const isHighGrade = (grade?: string | null) => {
        const g = grade?.trim();
        return g === 'ممتاز' || g === 'جيد جداً' || g === 'جيد جدا';
    };

    const buildIncentive = (key: 'new' | 'near' | 'far', rawMaxBonus?: number): ExamIncentiveItem => {
        const maxBonus = !isPartnership ? Math.max(0, Number(rawMaxBonus) || 0) : 0;
        const count = activeTeacherStudents.filter(s => isHighGrade(lastExamByType[key].get(s.id)?.grade)).length;
        const total = activeTeacherStudents.length;
        const ratio = total > 0 ? count / total : 0;
        return {
            count,
            percentage: Math.round(ratio * 100),
            maxBonus,
            earned: Math.round(maxBonus * ratio * 100) / 100,
        };
    };

    const hybridBonusPool = isHybrid ? fullPercentageShare * 0.35 : 0;
    const newIncentive = buildIncentive('new', isHybrid ? hybridBonusPool * 0.50 : teacher.newExamBonus);
    const nearIncentive = buildIncentive('near', isHybrid ? hybridBonusPool * 0.25 : teacher.nearExamBonus);
    const farIncentive = buildIncentive('far', isHybrid ? hybridBonusPool * 0.25 : teacher.farExamBonus);
    const examProduction: ExamProductionBreakdown = {
        totalStudents: activeTeacherStudents.length,
        new: newIncentive,
        near: nearIncentive,
        far: farIncentive,
        totalEarned: Math.round((newIncentive.earned + nearIncentive.earned + farIncentive.earned) * 100) / 100,
    };

    // الخصومات اليدوية تطبق دائماً:
    // - في الراتب الثابت والمزدوج: الغياب والخصومات اليدوية تُخصم من الراتب الأساسي فقط ولا تمس حوافز الإنتاج.
    // - في الشراكة: تُخصم تلقائياً مع خصومات الغياب.
    const totalDeductionsToApply = isPartnership ? autoDeductions : 0;
    const netBaseSalary = isHybrid
        ? Math.max(0, Math.round((basicSalary - autoDeductions - manualDeductionsTotal) * 100) / 100)
        : !isPartnership
            ? Math.max(0, Math.round((attendanceBasedSalary - manualDeductionsTotal) * 100) / 100)
            : attendanceBasedSalary;
    const totalEntitlement = !isPartnership
        ? Math.round((netBaseSalary + autoRewards + manualRewardsTotal + examProduction.totalEarned) * 100) / 100
        : Math.round((attendanceBasedSalary + autoRewards + manualRewardsTotal - manualDeductionsTotal - totalDeductionsToApply) * 100) / 100;
    const remainingToPay = Math.max(0, Math.round((totalEntitlement - totalPaid) * 100) / 100);

    return {
        expectedExpenses,
        totalCollected,
        totalCollectedByManager,
        totalHandedOver,
        directorReceivedTotal,
        totalCollectedForGroup,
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
        hourlyRate,
        dailyHours,
        weeklyWorkingDays,
        isPartnership,
        isHybrid,
        partnershipPercentage: teacher.partnershipPercentage || 0,
        expectedPartnershipSalary,
        totalWorkingDays,
        attendedDays,
        absentDays,
        totalAbsentDays,
        examProduction,
    };
};

