import { useMemo } from 'react';
import { normalize } from '@/lib/utils';
import { computeTeacherSalaryStats, TeacherSalaryStats } from '@/features/teachers/services/salaryCalculation';
import { Teacher, Student, Group, FinancialTransaction } from '@/types';
import type { FeeRecord, ExamRecord } from '@/features/students/services/recordsService';
import type { TeacherDeduction } from '@/features/teachers/services/deductionService';

interface DashboardExemption {
    student_id: string;
    amount?: number;
}

export const useTeacherDashboard = (
    teacher: Teacher | null | undefined,
    students: Student[] = [],
    groups: Group[] = [],
    allFees: FeeRecord[] = [],
    handovers: FinancialTransaction[] = [],
    exemptions: DashboardExemption[] = [],
    attendanceData: Record<string, string> = {},
    deductions: TeacherDeduction[] = [],
    paymentsHistory: FinancialTransaction[] = [],
    selectedMonthRaw: string,
    allTeachers: Teacher[] = [], // إضافة قائمة المعلمين هنا
    monthExams: ExamRecord[] = []
) => {
    return useMemo(() => {
        if (!teacher) return null;

        const teacherGroupIds = groups.filter(g => g.teacherId === teacher.id).map(g => g.id);

        // المجموعة الفعلية المستحقة لدفعة ما: المحدَّدة صراحة عليها وقت التحصيل، وإلا مجموعة الطالب الحالية
        const getFeeEffectiveGroupId = (fee: FeeRecord, student: Student | undefined): string | null =>
            fee.creditedGroupId || student?.groupId || null;

        // وظيفة للتحقق إذا كان المنشئ معلماً آخر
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

        // 1. حساب ما حصله المعلم (قائمة تفاصيل)
        const collectedPayments = allFees
            .filter(f => {
                const student = students.find(s => s.id === f.studentId);
                const effectiveGroupId = getFeeEffectiveGroupId(f, student);
                const isTeacherStudent = !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
                const isCollectedByTeacher = f.createdBy === teacher.fullName ||
                    f.createdBy === teacher.phone ||
                    (f.createdBy && normalize(f.createdBy) === normalize(teacher.fullName));

                // يتم تضمينها إذا حصلها المعلم (حتى لو انتقل الطالب)
                // أو إذا كان طالب المعلم والمنشئ غير معروف (باعتبار المعلم حصله)
                return isCollectedByTeacher || (isTeacherStudent && (!f.createdBy || f.createdBy === 'غير معروف'));
            })
            .map(f => {
                const student = students.find(s => s.id === f.studentId);
                // وسم "منقول": الطالب لم يعد حالياً في مجموعات هذا المعلم، بصرف النظر عن المجموعة المستحقة للدفعة
                const isCurrentlyWithTeacher = !!student?.groupId && teacherGroupIds.includes(student.groupId);
                return {
                    id: f.receipt,
                    feeId: f.id,
                    studentName: student?.fullName || 'غير معروف',
                    amount: Number(f.amount.replace(/[^0-9.]/g, '')) || 0,
                    date: f.date,
                    groupName: groups.find(g => g.id === student?.groupId)?.name || '-',
                    isTransferred: !!student && !isCurrentlyWithTeacher // وسم "منقول" إذا لم يعد في مجموعات هذا المعلم
                };
            });

        // 2. حساب ما حصله المدير (قائمة تفاصيل)
        const managerCollectedPayments = allFees
            .filter(f => {
                const student = students.find(s => s.id === f.studentId);
                const effectiveGroupId = getFeeEffectiveGroupId(f, student);
                const isTeacherStudent = !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
                const isCollectedByThisTeacher = f.createdBy === teacher.fullName || (f.createdBy && normalize(f.createdBy) === normalize(teacher.fullName));
                
                // يظهر في "تحصيل المدير" فقط إذا كان الطالب حالياً في مجموعات المعلم
                // والتحصيل لم يتم بواسطة هذا المعلم، وأيضاً لم يتم بواسطة أي معلم آخر (أي بواسطة المدير/المشرف)
                return isTeacherStudent && !isCollectedByThisTeacher && !isOtherTeacher(f.createdBy) && f.createdBy && f.createdBy !== 'غير معروف';
            })
            .map(f => {
                const student = students.find(s => s.id === f.studentId);
                return {
                    id: f.receipt,
                    feeId: f.id,
                    studentName: student?.fullName || 'غير معروف',
                    amount: Number(f.amount.replace(/[^0-9.]/g, '')) || 0,
                    date: f.date,
                    groupName: groups.find(g => g.id === student?.groupId)?.name || '-'
                };
            });

        // 2ب. حساب ما حصّله مدرّسون/موظفون آخرون لطلاب هذه المجموعة (قائمة تفاصيل)
        // مبالغ محصّلة فعلاً من طلاب المجموعة لكن بواسطة شخص غير هذا المعلم وغير المدير -
        // كانت تختفي تماماً من "ما حصله المدرس" و"المحصل من المدير" معاً، فبقت بطاقة منفصلة
        const otherTeacherCollectedPayments = allFees
            .filter(f => {
                const student = students.find(s => s.id === f.studentId);
                const effectiveGroupId = getFeeEffectiveGroupId(f, student);
                const isTeacherStudent = !!effectiveGroupId && teacherGroupIds.includes(effectiveGroupId);
                return isTeacherStudent && isOtherTeacher(f.createdBy);
            })
            .map(f => {
                const student = students.find(s => s.id === f.studentId);
                return {
                    id: f.receipt,
                    feeId: f.id,
                    studentName: student?.fullName || 'غير معروف',
                    amount: Number(f.amount.replace(/[^0-9.]/g, '')) || 0,
                    date: f.date,
                    groupName: groups.find(g => g.id === student?.groupId)?.name || '-',
                    collectedBy: f.createdBy || '-'
                };
            });

        const totalCollectedByOtherTeacher = otherTeacherCollectedPayments.reduce((sum, p) => sum + p.amount, 0);

        // 3. حساب الراتب والإحصائيات المالية (دالة موحّدة مع صفحة المالية لضمان التطابق)
        const salaryStats: TeacherSalaryStats = computeTeacherSalaryStats({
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
            allTeachers,
            exams: monthExams,
        });

        const {
            expectedExpenses,
            totalCollected,
            totalCollectedByManager,
            totalHandedOver,
        } = salaryStats;

        // 4. كل الطلاب المتوقع منهم الدفع هذا الشهر (مدفوع + غير مدفوع + معفى)
        const exemptedStudentIds = exemptions.map((e) => e.student_id);
        const allExpectedStudents = students
            .filter(s => {
                const isMember = s.groupId && teacherGroupIds.includes(s.groupId) && s.status !== 'archived';
                if (!isMember) return false;
                return s.enrollmentDate && s.enrollmentDate.length >= 7 && s.enrollmentDate.substring(0, 7) <= selectedMonthRaw;
            })
            .map(student => {
                const studentFees = allFees.filter(f => f.studentId === student.id);
                const totalPaidByStudent = studentFees.reduce((sum, f) => sum + (Number(f.amount.replace(/[^0-9.]/g, '')) || 0), 0);
                const expectedAmount = Number(student.monthlyAmount) || 0;
                const remaining = expectedAmount - totalPaidByStudent;
                const isExempted = exemptedStudentIds.includes(student.id);
                return {
                    id: student.id,
                    name: student.fullName,
                    groupName: groups.find(g => g.id === student.groupId)?.name || '-',
                    expectedAmount,
                    paidAmount: totalPaidByStudent,
                    remaining: Math.max(0, remaining),
                    isExempted,
                    enrollmentDate: student.enrollmentDate,
                    archivedDate: student.archivedDate,
                    parentPhone: student.parentPhone
                };
            });

        // الطلاب الذين لم يدفعوا بعد (أو معفيون) - تستخدم في بطاقة عجز المجموعة
        const unpaidStudents = allExpectedStudents.filter(s => s.remaining > 0 || s.isExempted);

        const realDeficit = unpaidStudents
            .filter(s => !s.isExempted)
            .reduce((sum, s) => sum + s.remaining, 0);

        // 5. تاريخ التسليمات
        const collectionHistoryMapped = handovers.map(h => ({
            id: h.id,
            date: h.date,
            timestamp: h.timestamp, // إضافة التوقيت الفعلي هنا
            monthRaw: selectedMonthRaw,
            amount: String(h.amount),
            notes: h.description || '-',
            type: 'تحصيل نقدي'
        }));

        // 6. فارق الأخذ - المبلغ الزائد الذي استلمه المدير فوق ما حصله المدرس
        const collectionOverage = Math.max(0, totalHandedOver - totalCollected);

        // 7. مستحقات من طلاب سابقين: دفعات مُحتسبة لهذا المعلم (محددة صراحة على إحدى مجموعاته)
        // لكن الطالب لم يعد حالياً في أي من مجموعاته - أي طلاب انتقلوا بعد أن استُحقّت لهذا المعلم دفعة عنهم
        const externalCreditedFees = allFees.filter(f => {
            if (!f.creditedGroupId || !teacherGroupIds.includes(f.creditedGroupId)) return false;
            const student = students.find(s => s.id === f.studentId);
            const isCurrentlyWithTeacher = !!student?.groupId && teacherGroupIds.includes(student.groupId);
            return !isCurrentlyWithTeacher;
        });
        const externalCreditedStudentsMap = new Map<string, { studentId: string; studentName: string; currentGroupName: string; totalAmount: number; months: string[] }>();
        externalCreditedFees.forEach(f => {
            const student = students.find(s => s.id === f.studentId);
            const entry = externalCreditedStudentsMap.get(f.studentId) || {
                studentId: f.studentId,
                studentName: student?.fullName || 'غير معروف',
                currentGroupName: groups.find(g => g.id === student?.groupId)?.name || 'غير محدد',
                totalAmount: 0,
                months: []
            };
            entry.totalAmount += Number(f.amount.replace(/[^0-9.]/g, '')) || 0;
            if (!entry.months.includes(f.month)) entry.months.push(f.month);
            externalCreditedStudentsMap.set(f.studentId, entry);
        });
        const externalCreditedStudents = Array.from(externalCreditedStudentsMap.values()).sort((a, b) => b.totalAmount - a.totalAmount);

        return {
            expectedExpenses,
            collectedPayments,
            totalCollected,
            managerCollectedPayments,
            totalCollectedByManager,
            otherTeacherCollectedPayments,
            totalCollectedByOtherTeacher,
            unpaidStudents,
            allExpectedStudents,
            realDeficit,
            collectionHistoryMapped,
            totalHandedOver,
            collectionOverage,
            externalCreditedStudents,
            salaryStats
        };
    }, [teacher, students, groups, allFees, selectedMonthRaw, attendanceData, handovers, exemptions, deductions, paymentsHistory, allTeachers, monthExams]);
};
