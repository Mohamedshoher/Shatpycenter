import { User } from "@/types";// نوع المستخدم
import { clearPersistedQueryCache } from "@/components/providers/QueryProvider";

/**
 * الدالة الرئيسية لتسجيل الدخول بناءً على الدور (Role)
 * تُرسل بيانات الدخول إلى نقطة نهاية على الخادم (/api/auth/login) التي تتحقق منها
 * وتُصدر جلسة موقّعة (Cookie آمن httpOnly). لا يجري أي تحقق من كلمات المرور
 * داخل المتصفح حتى لا تصل كلمات المرور أو منطق التحقق إلى حزمة جافاسكريبت للعميل.
 */
export const loginWithRole = async (identifier: string, password: string): Promise<{ user: User; messagingToken?: string }> => {
    const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
    });

    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new Error(body.error || 'حدث خطأ في تسجيل الدخول.');
    }

    return { user: body.user as User, messagingToken: body.messagingToken as string | undefined };
};

/**
 * دالة تسجيل الخروج: تُنهي الجلسة على الخادم (تمسح الكوكيز الآمن)
 */
export const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    await clearPersistedQueryCache();
};

export type SessionCheckResult =
    | { status: 'valid'; user: User }
    | { status: 'invalid' }
    | { status: 'unreachable' };

/**
 * فحص حالة الجلسة على الخادم مع التمييز بين انتهاء/إبطال الجلسة (401/403) وانقطاع الشبكة
 */
export const verifyCurrentSession = async (): Promise<SessionCheckResult> => {
    try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.status === 401 || res.status === 403) {
            return { status: 'invalid' };
        }
        if (!res.ok) return { status: 'unreachable' };
        const body = await res.json();
        if (!body?.user) return { status: 'invalid' };
        return { status: 'valid', user: body.user as User };
    } catch {
        return { status: 'unreachable' };
    }
};

/**
 * جلب بيانات المستخدم الحالي من الجلسة الفعلية على الخادم (Cookie آمن)
 * يُستخدم للتحقق من صحة الجلسة بدل الثقة العمياء بما هو مخزَّن في localStorage
 */
export const getCurrentSession = async (): Promise<User | null> => {
    const result = await verifyCurrentSession();
    return result.status === 'valid' ? result.user : null;
};
