import { getErrorMessage } from '@/lib/error-message';

// ==========================================================
// 1. التعريفات والأنواع (Types)
// ==========================================================
export type TeacherAttendanceStatus = 'present' | 'absent' | 'quarter' | 'half' | 'three_quarters' | 'double_absent' | 'quarter_reward' | 'half_reward' | 'full_reward';

export interface TeacherAttendanceRecord {
    id: string;
    teacherId: string;
    date: string;
    status: TeacherAttendanceStatus;
    notes?: string;
}

// ==========================================================
// 2. دوال جلب البيانات (Fetch Functions)
// ==========================================================

/**
 * جلب سجل حضور معلم محدد خلال شهر معين
 */
export const getTeacherAttendance = async (teacherId: string, monthKey: string): Promise<Record<string, TeacherAttendanceStatus>> => {
    try {
        const res = await fetch(`/api/attendance/teacher?monthKey=${encodeURIComponent(monthKey)}&teacherId=${encodeURIComponent(teacherId)}`);
        if (!res.ok) return {};
        const data = await res.json();

        const attendanceMap: Record<string, TeacherAttendanceStatus> = {};
        (data || []).forEach((row: { date: string; status: string }) => {
            const dateParts = row.date.split('-');
            const day = parseInt(dateParts[2], 10);
            attendanceMap[day] = row.status as TeacherAttendanceStatus;
        });

        return attendanceMap;
    } catch (error) {
        console.error("Unexpected error fetching teacher attendance:", error);
        return {};
    }
};

/**
 * جلب اسم من طبّق كل حالة حضور/خصم/مكافأة لمعلم محدد خلال شهر معين
 * (يُستخدم لعرض "بواسطة: ..." في سجل الانضباط داخل تبويب الحضور)
 */
export const getTeacherAttendanceAppliedBy = async (teacherId: string, monthKey: string): Promise<Record<number, string>> => {
    try {
        const res = await fetch(`/api/attendance/teacher?monthKey=${encodeURIComponent(monthKey)}&teacherId=${encodeURIComponent(teacherId)}`);
        if (!res.ok) return {};
        const data = await res.json();

        const appliedByMap: Record<number, string> = {};
        (data || []).forEach((row: { date: string; applied_by?: string | null }) => {
            if (!row.applied_by) return;
            const day = parseInt(row.date.split('-')[2], 10);
            appliedByMap[day] = row.applied_by;
        });

        return appliedByMap;
    } catch (error) {
        console.error("Unexpected error fetching teacher attendance applied-by:", error);
        return {};
    }
};

/**
 * جلب السبب/الملاحظة المخزَّنة لكل يوم حضور/خصم لمعلم محدد خلال شهر معين
 * (تُستخدم لتمييز خصم الأتمتة - تقرير يومي أو اختبارات - عن الخصم اليدوي في تقويم الحضور)
 */
export const getTeacherAttendanceNotes = async (teacherId: string, monthKey: string): Promise<Record<number, string>> => {
    try {
        const res = await fetch(`/api/attendance/teacher?monthKey=${encodeURIComponent(monthKey)}&teacherId=${encodeURIComponent(teacherId)}`);
        if (!res.ok) return {};
        const data = await res.json();

        const notesMap: Record<number, string> = {};
        (data || []).forEach((row: { date: string; notes?: string | null }) => {
            if (!row.notes) return;
            const day = parseInt(row.date.split('-')[2], 10);
            notesMap[day] = row.notes;
        });

        return notesMap;
    } catch (error) {
        console.error("Unexpected error fetching teacher attendance notes:", error);
        return {};
    }
};

/**
 * جلب سجل حضور جميع المعلمين خلال شهر معين
 */
export const getAllTeachersAttendance = async (monthKey: string): Promise<Record<string, Record<string, TeacherAttendanceStatus>>> => {
    try {
        if (!monthKey || !monthKey.includes('-')) return {};
        const res = await fetch(`/api/attendance/teacher?monthKey=${encodeURIComponent(monthKey)}`);
        if (!res.ok) return {};
        const data = await res.json();

        const fullMap: Record<string, Record<string, TeacherAttendanceStatus>> = {};
        (data || []).forEach((row: { teacher_id: string; date: string; status: string }) => {
            if (!fullMap[row.teacher_id]) fullMap[row.teacher_id] = {};
            const dateParts = row.date.split('-');
            const day = parseInt(dateParts[2], 10);
            fullMap[row.teacher_id][day] = row.status as TeacherAttendanceStatus;
        });

        return fullMap;
    } catch (error) {
        console.error("Error fetching all teachers attendance:", error);
        return {};
    }
}

// ==========================================================
// 3. دالة تعديل البيانات (Mutation Function)
// ==========================================================

/**
 * تحديث حالة حضور معلم ليوم معين (تتم عبر حذف السجل القديم ثم إدراج الجديد)
 */
export const updateTeacherAttendance = async (teacherId: string, date: string, status: TeacherAttendanceStatus, notes?: string): Promise<void> => {
    try {
        const res = await fetch('/api/attendance/teacher', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ teacherId, date, status, notes }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error || 'تعذر تحديث حضور المعلم');
        }
    } catch (error) {
        console.error("Error updating teacher attendance:", getErrorMessage(error));
        throw error;
    }
};