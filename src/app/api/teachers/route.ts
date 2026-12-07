import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage } from '@/lib/error-message';
import { createServerSupabase } from '@/lib/supabase-server';
import { requireSession } from '@/lib/auth-server';
import { Teacher } from '@/types';

export async function GET(request: NextRequest) {
    const session = await requireSession(request);
    if (session instanceof NextResponse) return session;

    try {
        const supabase = createServerSupabase();
        const isDirector = session.role === 'director';
        type TeacherSelectRow = {
            id: string;
            full_name: string;
            phone: string | null;
            role: string | null;
            accounting_type: string | null;
            salary: number | null;
            new_exam_bonus?: number | null;
            near_exam_bonus?: number | null;
            far_exam_bonus?: number | null;
            partnership_percentage: number | null;
            daily_hours: number | null;
            weekly_working_days: number | null;
            responsible_sections: string[] | null;
            status: string | null;
            created_at: string;
            activation_date: string | null;
            password?: string | null;
        };

        const initialResult = isDirector
            ? await supabase
                .from('teachers')
                .select('id, full_name, phone, role, accounting_type, salary, new_exam_bonus, near_exam_bonus, far_exam_bonus, partnership_percentage, daily_hours, weekly_working_days, responsible_sections, status, created_at, activation_date, password')
            : await supabase
                .from('teachers')
                .select('id, full_name, phone, role, accounting_type, salary, new_exam_bonus, near_exam_bonus, far_exam_bonus, partnership_percentage, daily_hours, weekly_working_days, responsible_sections, status, created_at, activation_date');

        let rows: TeacherSelectRow[] | null = (initialResult.data as unknown as TeacherSelectRow[]) || null;
        let error = initialResult.error;

        // تراجع مرن إذا لم يُنفَّذ migration أعمدة حوافز الاختبارات بعد
        if (error && /_exam_bonus/.test(error.message || '')) {
            const fallback = isDirector
                ? await supabase
                    .from('teachers')
                    .select('id, full_name, phone, role, accounting_type, salary, partnership_percentage, daily_hours, weekly_working_days, responsible_sections, status, created_at, activation_date, password')
                : await supabase
                    .from('teachers')
                    .select('id, full_name, phone, role, accounting_type, salary, partnership_percentage, daily_hours, weekly_working_days, responsible_sections, status, created_at, activation_date');
            rows = (fallback.data as unknown as TeacherSelectRow[]) || null;
            error = fallback.error;
        }

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        // ملاحظة أمنية: عمود password لا يُعاد لغير المدير العام إطلاقاً.
        const teachers: Teacher[] = (rows || []).map((row) => ({
            id: row.id,
            fullName: row.full_name,
            phone: row.phone,
            email: '',
            role: row.role || 'teacher',
            accountingType: row.accounting_type || 'fixed',
            salary: row.salary || 0,
            newExamBonus: Number(row.new_exam_bonus) || 0,
            nearExamBonus: Number(row.near_exam_bonus) || 0,
            farExamBonus: Number(row.far_exam_bonus) || 0,
            partnershipPercentage: row.partnership_percentage || 0,
            dailyHours: Number(row.daily_hours) || 4,
            weeklyWorkingDays: Number(row.weekly_working_days) || 5,
            ...(isDirector ? { password: row.password || '' } : {}),
            responsibleSections: row.responsible_sections || [],
            status: row.status,
            joinDate: row.created_at,
            activationDate: row.activation_date || row.created_at,
            assignedGroups: []
        })) as Teacher[];

        return NextResponse.json(teachers);
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    const session = await requireSession(request, ['director']);
    if (session instanceof NextResponse) return session;

    try {
        const body = await request.json();
        const supabase = createServerSupabase();
        const baseInsert = {
            full_name: body.fullName,
            phone: body.phone,
            role: body.role || 'teacher',
            accounting_type: body.accountingType || 'fixed',
            salary: body.salary || 0,
            partnership_percentage: body.partnershipPercentage || 0,
            daily_hours: body.dailyHours || 4,
            weekly_working_days: body.weeklyWorkingDays || 5,
            password: body.password,
            responsible_sections: body.responsibleSections || [],
            status: body.status || 'active'
        };

        let { data, error } = await supabase
            .from('teachers')
            .insert([{
                ...baseInsert,
                new_exam_bonus: Number(body.newExamBonus) || 0,
                near_exam_bonus: Number(body.nearExamBonus) || 0,
                far_exam_bonus: Number(body.farExamBonus) || 0,
            }])
            .select('id')
            .single();

        if (error && /_exam_bonus/.test(error.message || '')) {
            const fallback = await supabase
                .from('teachers')
                .insert([baseInsert])
                .select('id')
                .single();
            data = fallback.data;
            error = fallback.error;
        }

        if (error || !data) return NextResponse.json({ error: error?.message || 'تعذر إضافة المعلم' }, { status: 500 });
        return NextResponse.json({ id: data.id });
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    const session = await requireSession(request, ['director']);
    if (session instanceof NextResponse) return session;

    try {
        const { id, ...body } = await request.json();
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

        const supabase = createServerSupabase();

        // نجلب القيم الحالية للراتب/النسبة/الحالة قبل التعديل، لإرسال إشعار للمدرس لو اتغيّرت الراتب
        // ولمعرفة إن كانت الحالة تنتقل فعلاً من "غير نشط" إلى "نشط" (إعادة تنشيط)
        const { data: existing } = await supabase.from('teachers').select('salary, partnership_percentage, status').eq('id', id).single();

        const updates: Record<string, unknown> = {};
        if (body.fullName !== undefined) updates.full_name = body.fullName;
        if (body.phone !== undefined) updates.phone = body.phone;
        if (body.role !== undefined) updates.role = body.role;
        if (body.accountingType !== undefined) updates.accounting_type = body.accountingType;
        if (body.salary !== undefined) updates.salary = body.salary;
        if (body.newExamBonus !== undefined) updates.new_exam_bonus = Number(body.newExamBonus) || 0;
        if (body.nearExamBonus !== undefined) updates.near_exam_bonus = Number(body.nearExamBonus) || 0;
        if (body.farExamBonus !== undefined) updates.far_exam_bonus = Number(body.farExamBonus) || 0;
        if (body.partnershipPercentage !== undefined) updates.partnership_percentage = body.partnershipPercentage;
        if (body.dailyHours !== undefined) updates.daily_hours = body.dailyHours;
        if (body.weeklyWorkingDays !== undefined) updates.weekly_working_days = body.weeklyWorkingDays;
        // كلمة المرور تُحدَّث فقط إن أُرسلت فعلياً (لا نفرغها بقيمة فارغة)
        if (body.password) updates.password = body.password;
        if (body.responsibleSections !== undefined) updates.responsible_sections = body.responsibleSections;
        if (body.status !== undefined) updates.status = body.status;
        // إعادة التنشيط الفعلية فقط (من "غير نشط" إلى "نشط") تُسجَّل كتاريخ بداية عمل جديد
        // هذا الشهر، حتى تُحسب الأيام السابقة لها غياباً تلقائياً في الراتب
        if (body.status === 'active' && existing?.status === 'inactive') {
            updates.activation_date = new Date().toISOString().split('T')[0];
        }

        let { error } = await supabase.from('teachers').update(updates).eq('id', id);
        if (error && /_exam_bonus/.test(error.message || '')) {
            delete updates.new_exam_bonus;
            delete updates.near_exam_bonus;
            delete updates.far_exam_bonus;
            const fallback = await supabase.from('teachers').update(updates).eq('id', id);
            error = fallback.error;
        }
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });

        // إشعار واضح للمدرس عند تغيير راتبه الثابت أو نسبة شراكته
        if (existing) {
            const oldSalary = Number(existing.salary) || 0;
            const newSalary = body.salary !== undefined ? Number(body.salary) || 0 : oldSalary;
            const oldPercentage = Number(existing.partnership_percentage) || 0;
            const newPercentage = body.partnershipPercentage !== undefined ? Number(body.partnershipPercentage) || 0 : oldPercentage;

            if (newSalary !== oldSalary || newPercentage !== oldPercentage) {
                const message = newSalary !== oldSalary
                    ? `تم تغيير راتبك من ${oldSalary} إلى ${newSalary} جنيه`
                    : `تم تغيير نسبة شراكتك من ${oldPercentage}% إلى ${newPercentage}%`;
                const { error: notifyError } = await supabase.from('notifications').insert([{
                    teacher_id: id,
                    type: 'salary_change',
                    title: 'تغيير الراتب',
                    message,
                    amount: newSalary - oldSalary,
                    related_date: new Date().toISOString().split('T')[0],
                }]);
                if (notifyError) console.error('teachers PUT salary notification error:', notifyError.message);
            }
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    const session = await requireSession(request, ['director']);
    if (session instanceof NextResponse) return session;

    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

        const supabase = createServerSupabase();
        const { error } = await supabase.from('teachers').delete().eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}
