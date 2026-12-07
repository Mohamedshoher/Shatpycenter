import { describe, it, expect } from 'vitest';
import { computeTeacherSalaryStats, parseAmount, getMonthKeyFromDate } from '../salaryCalculation';

describe('salaryCalculation utils', () => {
    it('parseAmount handles numbers, strings, null, and formatted currencies', () => {
        expect(parseAmount(1000)).toBe(1000);
        expect(parseAmount('1000')).toBe(1000);
        expect(parseAmount('1,500.50')).toBe(1500.5);
        expect(parseAmount('EGP 2,000')).toBe(2000);
        expect(parseAmount(null)).toBe(0);
        expect(parseAmount(undefined)).toBe(0);
        expect(parseAmount('invalid')).toBe(0);
    });

    it('getMonthKeyFromDate extracts YYYY-MM safely', () => {
        expect(getMonthKeyFromDate('2026-05-15')).toBe('2026-05');
        expect(getMonthKeyFromDate('2026-05-15T12:00:00Z')).toBe('2026-05');
        expect(getMonthKeyFromDate(null)).toBe('');
    });
});

describe('computeTeacherSalaryStats', () => {
    const baseTeacher = {
        id: 't-1',
        fullName: 'أحمد علي',
        accountingType: 'fixed',
        salary: 2000,
        dailyHours: 4,
        weeklyWorkingDays: 5,
        partnershipPercentage: 0
    };

    const baseInput = {
        teacher: baseTeacher,
        students: [
            { id: 's-1', groupId: 'g-1', monthlyAmount: 200, enrollmentDate: '2026-01-01', status: 'active' },
            { id: 's-2', groupId: 'g-1', monthlyAmount: 300, enrollmentDate: '2026-01-01', status: 'active' }
        ],
        groups: [{ id: 'g-1', teacherId: 't-1' }],
        allFees: [
            { studentId: 's-1', amount: '200', createdBy: 'أحمد علي' },
            { studentId: 's-2', amount: 300, createdBy: 'أحمد علي' }
        ],
        handovers: [],
        exemptions: [],
        attendanceData: {},
        deductions: [],
        paymentsHistory: [],
        selectedMonthRaw: '2026-05',
        allTeachers: [baseTeacher]
    };

    it('calculates fixed salary correctly without absence', () => {
        const stats = computeTeacherSalaryStats(baseInput);
        expect(stats.expectedExpenses).toBe(500);
        expect(stats.totalCollected).toBe(500);
        expect(stats.basicSalary).toBe(2000);
        expect(stats.attendanceBasedSalary).toBe(2000);
        expect(stats.totalEntitlement).toBe(2000);
    });

    it('handles absence fractions (half, quarter, three_quarters) without phantom activationDate absences', () => {
        const inputWithAbsence = {
            ...baseInput,
            teacher: { ...baseTeacher, activationDate: '2026-05-10' },
            attendanceData: {
                '12': 'half',
                '13': 'quarter',
                '14': 'absent',
                '15': 'three_quarters'
            }
        };
        const stats = computeTeacherSalaryStats(inputWithAbsence);
        expect(stats.absentDays).toBe(2.5);
        expect(stats.attendedDays).toBe(stats.totalWorkingDays - 2.5);
    });

    it('handles zero base salary without crashing or defaulting to 1000', () => {
        const teacherZero = { ...baseTeacher, salary: 0 };
        const stats = computeTeacherSalaryStats({ ...baseInput, teacher: teacherZero });
        expect(stats.basicSalary).toBe(0);
        expect(stats.dailyRate).toBe(0);
        expect(stats.totalEntitlement).toBe(0);
    });

    it('calculates partnership accounting correctly', () => {
        const partnershipTeacher = {
            ...baseTeacher,
            accountingType: 'partnership',
            partnershipPercentage: 50,
            salary: 0
        };
        const stats = computeTeacherSalaryStats({ ...baseInput, teacher: partnershipTeacher });
        expect(stats.isPartnership).toBe(true);
        expect(stats.expectedPartnershipSalary).toBe(250); // 50% of 500
    });

    it('calculates monthly exam production incentives for fixed salary and deducts absence/deductions from base salary only', () => {
        const teacherWithBonuses = {
            ...baseTeacher,
            salary: 1000,
            newExamBonus: 400,
            nearExamBonus: 200,
            farExamBonus: 100,
        };
        const stats = computeTeacherSalaryStats({
            ...baseInput,
            teacher: teacherWithBonuses,
            exams: [
                // s-1 got ممتاز in جديد & جيد جداً in قريب (1 of 2 = 50%)
                { studentId: 's-1', type: 'جديد', grade: 'ممتاز', date: '2026-05-10' },
                { studentId: 's-1', type: 'ماضي قريب', grade: 'جيد جداً', date: '2026-05-20' },
                // s-2 got جيد in جديد (not counted in ممتاز/جيد جداً) and ممتاز in بعيد (50%)
                { studentId: 's-2', type: 'جديد', grade: 'جيد', date: '2026-05-12' },
                { studentId: 's-2', type: 'ماضي بعيد', grade: 'ممتاز', date: '2026-05-25' },
                // Exam in another month should be ignored
                { studentId: 's-2', type: 'جديد', grade: 'ممتاز', date: '2026-04-28' },
            ],
            // Large manual deduction exceeding base salary (1000) should NOT reduce exam bonuses
            deductions: [
                { teacherId: 't-1', appliedDate: '2026-05-15', reason: 'خصم إداري', amount: 1500 },
            ],
        });

        expect(stats.examProduction.totalStudents).toBe(2);
        expect(stats.examProduction.new.earned).toBe(200); // 50% of 400
        expect(stats.examProduction.near.earned).toBe(100); // 50% of 200
        expect(stats.examProduction.far.earned).toBe(50); // 50% of 100
        expect(stats.examProduction.totalEarned).toBe(350);
        // Base salary (1000) minus deduction (1500) clamps to 0, leaving exam bonuses intact (350)
        expect(stats.totalEntitlement).toBe(350);
    });

    it('calculates hybrid accounting (65% base, 35% split 50/25/25 across exam incentives) with deductions from base only', () => {
        const hybridTeacher = {
            ...baseTeacher,
            accountingType: 'hybrid',
            partnershipPercentage: 40, // 40% of 500 collected = 200 share
            salary: 0,
        };
        const stats = computeTeacherSalaryStats({
            ...baseInput,
            teacher: hybridTeacher,
            allFees: [],
            handovers: [{ amount: 500 }],
            exams: [
                // 1 of 2 (50%) in جديد, 2 of 2 (100%) in قريب, 0 of 2 (0%) in بعيد
                { studentId: 's-1', type: 'جديد', grade: 'ممتاز', date: '2026-05-10' },
                { studentId: 's-1', type: 'ماضي قريب', grade: 'ممتاز', date: '2026-05-11' },
                { studentId: 's-2', type: 'ماضي قريب', grade: 'جيد جداً', date: '2026-05-12' },
            ],
            deductions: [
                // Deduction larger than 65% base (130) must NOT reduce the 35% incentives
                { teacherId: 't-1', appliedDate: '2026-05-15', reason: 'خصم إداري', amount: 200 },
            ],
        });

        expect(stats.isHybrid).toBe(true);
        expect(stats.basicSalary).toBe(130); // 65% of 200
        // Remaining 35% of 200 = 70 -> 50% new (35), 25% near (17.5), 25% far (17.5)
        expect(stats.examProduction.new.maxBonus).toBe(35);
        expect(stats.examProduction.near.maxBonus).toBe(17.5);
        expect(stats.examProduction.far.maxBonus).toBe(17.5);
        expect(stats.examProduction.new.earned).toBe(17.5); // 50% of 35
        expect(stats.examProduction.near.earned).toBe(17.5); // 100% of 17.5
        expect(stats.examProduction.far.earned).toBe(0); // 0% of 17.5
        expect(stats.examProduction.totalEarned).toBe(35);
        expect(stats.totalEntitlement).toBe(35); // Base 130 - 200 clamped to 0, incentives preserved
    });
});
