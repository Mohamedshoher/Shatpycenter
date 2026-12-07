"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useAuthStore } from '@/store/useAuthStore';
import { usePathname, useRouter } from 'next/navigation';
import { verifyCurrentSession } from '@/features/auth/services/authService';
import { clearPersistedQueryCache } from '@/components/providers/QueryProvider';

// شاشة بداية خفيفة تظهر فوراً بدل شاشة بيضاء فارغة أثناء التحقق من الجلسة عبر الشبكة
const SplashScreen = () => (
    <div className="min-h-screen flex items-center justify-center bg-gray-50/50">
        <div className="flex flex-col items-center gap-3">
            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-gray-50 p-2 animate-pulse">
                <Image src="/icon-192.png" alt="مركز الشاطبي" width={64} height={64} className="w-full h-full object-contain" priority />
            </div>
            <div className="w-6 h-6 border-[3px] border-gray-200 border-t-blue-500 rounded-full animate-spin" />
        </div>
    </div>
);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
    const { user, setUser } = useAuthStore();
    const router = useRouter();
    const pathname = usePathname();
    const [isChecked, setIsChecked] = useState(false);
    const lastCheckAtRef = useRef(0);
    const isCheckingRef = useRef(false);

    const forceLogout = useCallback(async (withNotice: boolean) => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } catch {
            // قد تكون الكوكيز ممسوحة بالفعل من الخادم
        }
        await clearPersistedQueryCache();
        setUser(null);
        router.replace(withNotice ? '/login?reason=session_changed' : '/login');
    }, [router, setUser]);

    useEffect(() => {
        // الحماية الفعلية تجري في proxy.ts (middleware) عبر الكوكيز الآمن httpOnly.
        // هنا نتحقق من مزامنة الجلسة الحقيقية على الخادم فور الفتح.
        let cancelled = false;
        (async () => {
            const result = await verifyCurrentSession();
            if (cancelled) return;
            if (result.status === 'valid') {
                setUser(result.user);
            } else if (result.status === 'invalid') {
                await clearPersistedQueryCache();
                setUser(null);
            } else if (typeof navigator !== 'undefined' && navigator.onLine) {
                setUser(null);
            }
            lastCheckAtRef.current = Date.now();
            setIsChecked(true);
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!isChecked || !user || pathname === '/login') return;

        const recheckSession = async (force: boolean) => {
            if (typeof navigator !== 'undefined' && !navigator.onLine) return;
            const now = Date.now();
            if (!force && now - lastCheckAtRef.current < 5000) return;
            if (isCheckingRef.current) return;

            isCheckingRef.current = true;
            lastCheckAtRef.current = now;
            try {
                const result = await verifyCurrentSession();
                if (
                    result.status === 'invalid' ||
                    (result.status === 'valid' &&
                        (result.user.role !== user.role || result.user.teacherId !== user.teacherId))
                ) {
                    await forceLogout(true);
                }
            } finally {
                isCheckingRef.current = false;
            }
        };

        const handleOnline = () => { void recheckSession(true); };
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                void recheckSession(false);
            }
        };
        const handleFocus = () => { void recheckSession(false); };

        window.addEventListener('online', handleOnline);
        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibility);
        const intervalId = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                void recheckSession(false);
            }
        }, 30000);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibility);
            window.clearInterval(intervalId);
        };
    }, [isChecked, user, pathname, forceLogout]);

    useEffect(() => {
        if (!isChecked) return;

        const isLoginPage = pathname === '/login';

        if (!user && !isLoginPage) {
            router.replace('/login');
        } else if (user && isLoginPage) {
            if (user.role === 'teacher') {
                router.replace('/students');
            } else if (user.role === 'parent') {
                router.replace('/parent');
            } else {
                router.replace('/');
            }
        }
    }, [user, pathname, router, isChecked]);

    // شاشة بداية بدل الفراغ الأبيض أثناء التحقق من صحة الجلسة عبر الشبكة
    if (!isChecked) return <SplashScreen />;

    if (!user && pathname !== '/login') {
        return null;
    }

    if (user && pathname === '/login') {
        return null;
    }

    return <>{children}</>;
}
