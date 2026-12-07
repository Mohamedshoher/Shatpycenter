import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage } from '@/lib/error-message';
import { createServerSupabase } from '@/lib/supabase-server';
import { requireSession } from '@/lib/auth-server';
import { fetchAllRows } from '@/lib/fetch-all-rows';

export async function GET(request: NextRequest) {
    const session = await requireSession(request);
    if (session instanceof NextResponse) return session;

    try {
        const { searchParams } = new URL(request.url);
        const monthKey = searchParams.get('monthKey');
        const periodHalf = searchParams.get('periodHalf');
        const studentIds = searchParams.get('studentIds');

        const supabase = createServerSupabase();

        type ExamRow = {
            id: string;
            student_id: string | null;
            surah: string | null;
            exam_type: string | null;
            grade: string | null;
            date: string | null;
            created_at: string;
            created_by?: string | null;
            goal_id: string | null;
            pages_count: number | null;
            lines_count: number | null;
        };

        const buildQuery = (includeCreatedBy: boolean, from: number, to: number) => {
            let query = (
                includeCreatedBy
                    ? supabase
                        .from('exams')
                        .select('id, student_id, surah, exam_type, grade, date, created_at, created_by, goal_id, pages_count, lines_count')
                    : supabase
                        .from('exams')
                        .select('id, student_id, surah, exam_type, grade, date, created_at, goal_id, pages_count, lines_count')
            ).range(from, to);

            if (monthKey) {
                if (periodHalf === '1') {
                    query = query.gte('date', `${monthKey}-01`).lte('date', `${monthKey}-15`);
                } else if (periodHalf === '2') {
                    const [y, m] = monthKey.split('-').map(Number);
                    const lastDay = new Date(y, m, 0).getDate();
                    query = query.gte('date', `${monthKey}-16`).lte('date', `${monthKey}-${lastDay}`);
                } else {
                    const [y, m] = monthKey.split('-').map(Number);
                    const lastDay = new Date(y, m, 0).getDate();
                    query = query.gte('date', `${monthKey}-01`).lte('date', `${monthKey}-${lastDay}`);
                }
            }

            if (studentIds) {
                const ids = studentIds.split(',');
                query = query.in('student_id', ids);
            }

            return query;
        };

        let data: ExamRow[];
        try {
            data = await fetchAllRows<ExamRow>((from, to) => buildQuery(true, from, to));
        } catch {
            try {
                // إذا كان عمود created_by غير مضاف بعد في قاعدة البيانات، نعيد الاستعلام بدونه
                data = await fetchAllRows<ExamRow>((from, to) => buildQuery(false, from, to));
            } catch (error) {
                return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
            }
        }

        const exams = (data || []).map((row) => ({
            id: row.id,
            studentId: row.student_id,
            surah: row.surah,
            type: row.exam_type,
            grade: row.grade,
            date: row.date,
            goalId: row.goal_id ?? null,
            pagesCount: row.pages_count ?? null,
            linesCount: row.lines_count ?? null,
            notes: '',
            recordedBy: row.created_by ?? undefined,
            timestamp: new Date(row.created_at).getTime()
        }));

        return NextResponse.json(exams);
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    const session = await requireSession(request);
    if (session instanceof NextResponse) return session;

    try {
        const record = await request.json();
        const supabase = createServerSupabase();
        const recordedBy =
            session.role === 'director' && typeof record.recordedBy === 'string' && record.recordedBy.trim()
                ? record.recordedBy.trim()
                : (session.displayName || null);

        const basePayload = {
            student_id: record.studentId,
            surah: record.surah,
            exam_type: record.type,
            grade: record.grade,
            date: record.date,
            goal_id: record.goalId ?? null,
            pages_count: record.pagesCount ?? null,
            lines_count: record.linesCount ?? null,
        };

        let { data, error } = await supabase
            .from('exams')
            .insert([{ ...basePayload, created_by: recordedBy }])
            .select('id, created_at, created_by')
            .single();

        // تراجع مرن إذا لم يُنفَّذ migration عمود created_by في قاعدة البيانات بعد
        if (error && error.message?.includes('created_by')) {
            const fallback = await supabase
                .from('exams')
                .insert([basePayload])
                .select('id, created_at')
                .single();
            data = fallback.data ? { ...fallback.data, created_by: recordedBy } : null;
            error = fallback.error;
        }

        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json(data);
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    const session = await requireSession(request, ['director', 'supervisor']);
    if (session instanceof NextResponse) return session;

    try {
        const { id, ...data } = await request.json();
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

        const updates: Record<string, unknown> = {};
        if (typeof data.surah === 'string' && data.surah.trim()) updates.surah = data.surah.trim();
        if (typeof data.grade === 'string' && data.grade.trim()) updates.grade = data.grade.trim();
        if (typeof data.type === 'string' && data.type.trim()) updates.exam_type = data.type.trim();
        if (typeof data.date === 'string' && data.date.trim()) updates.date = data.date.trim();
        if ('pagesCount' in data) {
            const parsed = data.pagesCount === null || data.pagesCount === '' ? null : Number(data.pagesCount);
            updates.pages_count = parsed !== null && Number.isFinite(parsed) ? parsed : null;
        }
        if ('linesCount' in data) {
            const parsed = data.linesCount === null || data.linesCount === '' ? null : Number(data.linesCount);
            updates.lines_count = parsed !== null && Number.isFinite(parsed) ? parsed : null;
        }
        if (session.role === 'director' && 'recordedBy' in data) {
            updates.created_by = typeof data.recordedBy === 'string' && data.recordedBy.trim() ? data.recordedBy.trim() : null;
        }

        if (Object.keys(updates).length === 0) {
            return NextResponse.json({ error: 'لا توجد بيانات للتحديث' }, { status: 400 });
        }

        const supabase = createServerSupabase();
        let { error } = await supabase.from('exams').update(updates).eq('id', id);

        if (error && error.message?.includes('created_by') && 'created_by' in updates) {
            const { created_by: _omit, ...withoutCreatedBy } = updates;
            if (Object.keys(withoutCreatedBy).length > 0) {
                const fallback = await supabase.from('exams').update(withoutCreatedBy).eq('id', id);
                error = fallback.error;
            } else {
                error = null;
            }
        }

        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    const session = await requireSession(request, ['director', 'teacher', 'supervisor']);
    if (session instanceof NextResponse) return session;

    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

        const supabase = createServerSupabase();

        // المدرس يقدر يحذف اختباراً سجّله هو فقط في نفس يوم تسجيله (بتوقيت created_at الفعلي)،
        // أما المدير والمشرف فبلا قيود.
        if (session.role === 'teacher') {
            const { data: exam, error: fetchError } = await supabase.from('exams').select('created_at').eq('id', id).single();
            if (fetchError || !exam) return NextResponse.json({ error: 'الاختبار غير موجود' }, { status: 404 });
            const today = new Date().toISOString().split('T')[0];
            const examDay = (exam.created_at || '').slice(0, 10);
            if (examDay !== today) {
                return NextResponse.json({ error: 'لا يمكن حذف اختبار بعد يوم تسجيله' }, { status: 403 });
            }
        }

        const { error } = await supabase.from('exams').delete().eq('id', id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }
}
