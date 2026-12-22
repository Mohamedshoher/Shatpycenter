"use client";

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { useThemeStore } from '@/store/useThemeStore';
import { cn } from '@/lib/utils';
import LayoutDashboard from 'lucide-react/dist/esm/icons/layout-dashboard'
import LayoutGrid from 'lucide-react/dist/esm/icons/layout-grid'
import Users from 'lucide-react/dist/esm/icons/users'
import GraduationCap from 'lucide-react/dist/esm/icons/graduation-cap'
import Wallet from 'lucide-react/dist/esm/icons/wallet'
import LogOut from 'lucide-react/dist/esm/icons/log-out'
import X from 'lucide-react/dist/esm/icons/x'
import CalendarCheck from 'lucide-react/dist/esm/icons/calendar-check'
import FileText from 'lucide-react/dist/esm/icons/file-text'
import Archive from 'lucide-react/dist/esm/icons/archive'
import Zap from 'lucide-react/dist/esm/icons/zap'
import UserCheck from 'lucide-react/dist/esm/icons/user-check'
import CalendarClock from 'lucide-react/dist/esm/icons/calendar-clock';
import BarChart3 from 'lucide-react/dist/esm/icons/bar-chart-3';
import MessageCircle from 'lucide-react/dist/esm/icons/message-circle';
import MessageSquare from 'lucide-react/dist/esm/icons/message-square';
import Moon from 'lucide-react/dist/esm/icons/moon';
import Sun from 'lucide-react/dist/esm/icons/sun';
import { FadeIn } from '@/components/ui/transition';
import { logout } from '@/features/auth/services/authService';
import { useMessagingStore } from '@/features/messaging/store/useMessagingStore';
import { useRouter } from 'next/navigation';
import { getNotesPage } from '@/features/students/services/recordsService';

export default function Sidebar() {
    const { user, setUser } = useAuthStore();
    const { isSidebarOpen, setSidebarOpen } = useUIStore();
    const { theme, toggleTheme } = useThemeStore();
    const pathname = usePathname();
    const router = useRouter();

    // عدد ملحوظات الطلاب غير المقروءة (يظهر كبادج على بند "ملحوظات الطلاب")
    const teacherId = user?.role === 'teacher' ? user.teacherId : undefined;
    const canSeeNotes = !!user && ['director', 'supervisor', 'teacher', 'schedule_secretary'].includes(user.role);
    const { data: unreadNotes = [] } = useQuery({
        queryKey: ['student-notes-unread-count', teacherId ?? 'all'],
        queryFn: () => getNotesPage({ teacherId, isRead: false }),
        enabled: canSeeNotes,
        staleTime: 1000 * 30,
        refetchInterval: 1000 * 60,
    });
    const unreadNotesCount = Array.isArray(unreadNotes) ? unreadNotes.length : 0;

    const handleLogout = async () => {
        await logout();
        setUser(null);
        useMessagingStore.getState().clearSession();
        router.replace('/login');
    };

    const navItems = [
        {
            label: 'الرئيسية',
            href: '/',
            icon: LayoutDashboard,
            roles: ['director', 'supervisor', 'parent']
        },
        {
            label: 'الطلاب',
            href: '/students',
            icon: GraduationCap,
            roles: ['director', 'supervisor', 'teacher']
        },
        {
            label: 'الطلاب الجدد',
            href: '/teacher/new-students',
            icon: UserCheck,
            roles: ['teacher']
        },
        {
            label: 'طلاب جدد (إدارة)',
            href: '/students/pending',
            icon: UserCheck,
            roles: ['director']
        },
        {
            label: 'أرشيف الطلاب',
            href: '/students/archive',
            icon: Archive,
            roles: ['director']
        },
        {
            label: (user?.role === 'teacher' || user?.role === 'schedule_secretary') ? 'صفحتي' : 'المعلمين',
            href: '/teachers',
            icon: Users,
            roles: ['director', 'supervisor', 'teacher', 'schedule_secretary']
        },
        {
            label: 'المجموعات',
            href: '/groups',
            icon: LayoutGrid,
            roles: ['director', 'supervisor', 'teacher']
        },
        {
            label: 'المالية',
            href: '/finance',
            icon: Wallet,
            roles: ['director']
        },
        {
            label: 'المواعيد',
            href: '/schedules',
            icon: CalendarClock,
            roles: ['director', 'supervisor', 'teacher', 'schedule_secretary']
        },
        {
            label: 'تقارير الحضور',
            href: '/attendance-report',
            icon: CalendarCheck,
            roles: ['director', 'supervisor', 'teacher', 'schedule_secretary']
        },
        {
            label: 'تقارير الاختبارات',
            href: '/exams-report',
            icon: FileText,
            roles: ['director', 'supervisor', 'teacher']
        },
        {
            label: 'التحليلات الشاملة',
            href: '/analytics',
            icon: BarChart3,
            roles: ['director', 'supervisor', 'teacher']
        },
        {
            label: 'الرسائل',
            href: '/messages',
            icon: MessageCircle,
            roles: ['director', 'supervisor', 'teacher', 'schedule_secretary']
        },
        {
            label: 'ملحوظات الطلاب',
            href: '/notes',
            icon: MessageSquare,
            roles: ['director', 'supervisor', 'teacher', 'schedule_secretary']
        },
        {
            label: 'الأتمتة',
            href: '/automation',
            icon: Zap,
            roles: ['director']
        },
    ];


    const filteredNavItems = navItems.filter(item =>
        user && item.roles.includes(user.role)
    );

    // الصفحات الموجودة أصلاً في الشريط السفلي (BottomNavigation) على الموبايل،
    // نخفيها من السيدبار في عرض الموبايل فقط حتى لا تتكرر (تبقى ظاهرة في عرض الديسكتوب حيث لا يوجد شريط سفلي).
    const hasBottomNav = !(pathname.startsWith('/parent') || user?.role === 'parent' || pathname === '/login');
    const bottomNavHrefs = ['/', '/students', '/attendance-report', '/groups', '/exams-report'];
    const isInBottomNav = (href: string) => {
        if (!hasBottomNav) return false;
        if (href === '/' && user?.role === 'teacher') return false;
        return bottomNavHrefs.includes(href);
    };

    return (
        <>
            {/* Mobile Overlay */}
            <FadeIn show={isSidebarOpen} className="fixed inset-0 z-40 md:hidden">
                <div onClick={() => setSidebarOpen(false)} className="absolute inset-0 bg-black/50" />
            </FadeIn>

            {/* Swipe Area - منطقة السحب من اليمين لفتح السيدبار */}
            {!isSidebarOpen && (
                <div
                    className="fixed top-0 right-0 h-screen w-12 z-30 md:hidden"
                    style={{
                        touchAction: 'pan-y',
                        background: 'linear-gradient(to left, rgba(59, 130, 246, 0.05), transparent)'
                    }}
                >
                    {/* مؤشر بصري خفيف */}
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-16 bg-blue-400/20 rounded-l-full" />
                </div>
            )}

            {/* Sidebar Container */}
            <aside
                className={cn(
                    "fixed top-0 right-0 z-[120] h-screen w-64 bg-white border-l border-gray-100 shadow-xl transition-transform duration-300 md:translate-x-0",
                    !isSidebarOpen && "translate-x-full"
                )}
            >
                <div className="h-full flex flex-col">
                    {/* Header */}
                    <div className="h-16 flex items-center justify-between px-4 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm p-1.5 border border-gray-50">
                                <Image src="/icon-192.png" alt="Logo" width={40} height={40} className="w-full h-full object-contain" />
                            </div>
                            <span className="text-lg font-black text-gray-900 tracking-tighter">مركز الشاطبي</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={toggleTheme}
                                className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                                title={theme === 'dark' ? 'تفعيل الوضع العادي' : 'تفعيل الوضع الليلي'}
                            >
                                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                            </button>
                            <button
                                onClick={() => setSidebarOpen(false)}
                                className="md:hidden p-1 rounded-md hover:bg-gray-100"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1.5 custom-scrollbar">
                        {filteredNavItems.map((item) => {
                            const Icon = item.icon;
                            // التأكد من أن التحديد دقيق ولا يتداخل مع الروابط الفرعية التي لها خيار منفصل في القائمة
                            const isExactMatch = pathname === item.href;
                            const isSubMatch = item.href !== '/' && pathname.startsWith(`${item.href}/`);
                            const hasMoreSpecificMatch = filteredNavItems.some(
                                other => other.href !== item.href && other.href.startsWith(item.href) && pathname.startsWith(other.href)
                            );

                            const isActive = isExactMatch || (isSubMatch && !hasMoreSpecificMatch);

                            const noteBadge = item.href === '/notes' && unreadNotesCount > 0 ? unreadNotesCount : 0;
                            const href = noteBadge > 0 ? '/notes?status=unread' : item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={href}
                                    onClick={() => setSidebarOpen(false)} // Close on mobile navigation
                                    className={cn(
                                        "items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200",
                                        isInBottomNav(item.href) ? "hidden md:flex" : "flex",
                                        isActive
                                            ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                                            : "text-gray-600 hover:bg-blue-50 hover:text-blue-700"
                                    )}
                                >
                                    <div className="relative shrink-0">
                                        <Icon size={18} className={cn(isActive ? "text-white" : "text-gray-400")} />
                                        {noteBadge > 0 && (
                                            <span className="absolute -top-1.5 -left-1.5 min-w-[16px] h-[16px] px-0.5 rounded-full bg-red-500 text-white text-[9px] font-black leading-none flex items-center justify-center border-2 border-white">
                                                {noteBadge > 99 ? '99+' : noteBadge}
                                            </span>
                                        )}
                                    </div>
                                    <span className="flex-1">{item.label}</span>
                                    {noteBadge > 0 && (
                                        <span className={cn(
                                            "shrink-0 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center",
                                            isActive ? "bg-white/20 text-white" : "bg-red-100 text-red-600"
                                        )}>
                                            {noteBadge > 99 ? '+99' : noteBadge}
                                        </span>
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Footer / User Profile & Logout */}
                    <div className="mt-auto p-3 pb-12 md:pb-6 border-t border-gray-100 bg-gray-50/50 space-y-2">
                        {/* User Profile Card */}
                        <div className="flex items-center gap-3 bg-white p-2 rounded-[20px] border border-gray-100 shadow-sm overflow-hidden">
                            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-sm font-black shrink-0 shadow-sm shadow-blue-200">
                                {user?.displayName?.[0] || 'U'}
                            </div>
                            <div className="flex-1 overflow-hidden">
                                <p className={cn(
                                    "truncate text-gray-900 leading-tight mb-0.5",
                                    user?.role === 'teacher' ? "text-[10px] font-bold" : "text-sm font-black"
                                )}>
                                    {user?.displayName || 'مستخدم'}
                                </p>
                                <p className="text-[10px] text-blue-500 font-bold uppercase tracking-wider truncate">
                                    {user?.role === 'director' ? 'المدير العام' : user?.role === 'teacher' ? 'مدرس' : user?.role === 'schedule_secretary' ? 'سكرتارية المواعيد' : 'مراقب'}
                                </p>
                            </div>
                        </div>

                        {/* Full Logout Button with Text */}
                        <button
                            onClick={handleLogout}
                            className="flex items-center justify-center gap-2 w-full px-4 py-3 text-sm font-black text-red-600 bg-red-50 hover:bg-red-600 hover:text-white rounded-[20px] border border-red-100 transition-all active:scale-95 shadow-sm"
                        >
                            <LogOut size={18} />
                            <span>تسجيل الخروج</span>
                        </button>
                    </div>
                </div>
            </aside>
        </>
    );
}
