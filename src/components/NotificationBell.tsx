"use client";

import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import Bell from 'lucide-react/dist/esm/icons/bell'
import X from 'lucide-react/dist/esm/icons/x'
import Check from 'lucide-react/dist/esm/icons/check'
import CheckCheck from 'lucide-react/dist/esm/icons/check-check'
import Trash2 from 'lucide-react/dist/esm/icons/trash-2'
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead, useDeleteNotification, useClearAllNotifications } from '@/features/notifications/hooks/useNotifications';
import { AppNotification } from '@/types';

const NotificationItem = memo(function NotificationItem({
    notif,
    onMarkAsRead,
    onDelete
}: {
    notif: AppNotification;
    onMarkAsRead: (id: string) => void;
    onDelete: (id: string) => void;
}) {
    const getTypeStyles = (type: string) => {
        switch (type) {
            case 'deduction': return { dot: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', label: 'خصم' };
            case 'reward': return { dot: 'bg-emerald-500', bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'مكافأة' };
            case 'salary_change': return { dot: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', label: 'تغيير الراتب' };
            case 'student_transferred_out': return { dot: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', label: 'نقل طالب' };
            case 'student_transferred_in': return { dot: 'bg-emerald-500', bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'طالب جديد' };
            case 'student_archived': return { dot: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700', label: 'أرشفة طالب' };
            default: return { dot: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700', label: 'النظام' };
        }
    };

    const styles = getTypeStyles(notif.type);
    const formattedDate = new Date(notif.createdAt).toLocaleDateString('ar-EG', {
        day: 'numeric', month: 'short',
        hour: '2-digit', minute: '2-digit'
    });

    return (
        <div className={cn(
            "px-5 py-3 border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors relative group",
            !notif.isRead && (notif.type === 'salary_change' ? "bg-red-50/50" : "bg-blue-50/20")
        )}>
            <div className="flex items-start gap-3">
                <div className={cn("w-2 h-2 rounded-full mt-1.5 shrink-0", styles.dot)} />

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className={cn("text-[9px] font-black px-1.5 py-0.5 rounded-full", styles.bg, styles.text)}>
                            {styles.label}
                        </span>
                        {!notif.isRead && (
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        )}
                    </div>

                    <p className={cn(
                        "text-xs leading-relaxed",
                        notif.type === 'salary_change'
                            ? "text-red-700 font-bold"
                            : notif.isRead ? "text-gray-500" : "text-gray-800 font-medium"
                    )}>
                        {notif.message}
                    </p>

                    {notif.reason && (
                        <p className="text-[10px] text-gray-400 mt-0.5 line-clamp-1">
                            {notif.reason}
                        </p>
                    )}

                    <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[9px] text-gray-400">
                            {formattedDate}
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => onDelete(notif.id)}
                                className="opacity-60 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100 text-[10px] text-red-400 hover:text-red-600 font-bold flex items-center gap-0.5 transition-opacity"
                            >
                                <Trash2 size={12} />
                            </button>
                            {!notif.isRead && (
                                <button
                                    onClick={() => onMarkAsRead(notif.id)}
                                    className="opacity-60 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100 text-[10px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-0.5 transition-opacity"
                                >
                                    <Check size={12} />
                                    تم القراءة
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
});

export default function NotificationBell() {
    const { user } = useAuthStore();
    const teacherId = user?.teacherId;
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const [panelPosition, setPanelPosition] = useState({ top: 64, left: 16 });

    const { data: notifications = [] } = useNotifications(teacherId);
    const unreadCount = useUnreadCount(teacherId);
    const markAsReadMutation = useMarkAsRead();
    const markAllAsReadMutation = useMarkAllAsRead();
    const deleteNotificationMutation = useDeleteNotification();
    const clearAllMutation = useClearAllNotifications();

    // نحسب موضع النافذة من الزر نفسه، ونلصق حافتها اليمنى بمحتوى الصفحة حتى لا تذهب تحت القائمة الجانبية
    const updatePanelPosition = useCallback(() => {
        const rect = buttonRef.current?.getBoundingClientRect();
        if (!rect) return;
        const width = Math.min(380, window.innerWidth * 0.95);
        const isDesktop = window.innerWidth >= 768;
        const rawLeft = isDesktop
            ? rect.right - width
            : rect.left + rect.width / 2 - width / 2;
        const left = Math.max(8, Math.min(rawLeft, window.innerWidth - width - 8));
        const top = isDesktop ? rect.bottom + 8 : 64;
        setPanelPosition({ top, left });
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (dropdownRef.current?.contains(target)) return;
            if (panelRef.current?.contains(target)) return;
            setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        window.addEventListener('resize', updatePanelPosition);
        window.addEventListener('scroll', updatePanelPosition, true);
        return () => {
            window.removeEventListener('resize', updatePanelPosition);
            window.removeEventListener('scroll', updatePanelPosition, true);
        };
    }, [isOpen, updatePanelPosition]);

    const handleMarkAsRead = (id: string) => {
        markAsReadMutation.mutate(id);
    };

    const handleMarkAllAsRead = () => {
        markAllAsReadMutation.mutate(teacherId);
    };

    const handleDeleteNotification = (id: string) => {
        deleteNotificationMutation.mutate(id);
    };

    const handleClearAll = () => {
        if (confirm('هل أنت متأكد من حذف جميع الإشعارات؟')) {
            clearAllMutation.mutate(teacherId);
        }
    };

    return (
        <div ref={dropdownRef} className="relative">
            <button
                ref={buttonRef}
                onClick={() => {
                    if (!isOpen) updatePanelPosition();
                    setIsOpen(!isOpen);
                }}
                className="p-2 relative hover:bg-gray-100 rounded-full transition-colors text-gray-600"
            >
                <Bell size={20} />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center px-1 border-2 border-white shadow-sm">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && createPortal(
                <div
                    ref={panelRef}
                    style={{ top: panelPosition.top, left: panelPosition.left }}
                    className="fixed w-[380px] max-w-[95vw] bg-white border border-gray-100 rounded-3xl shadow-2xl z-[999] overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top"
                >
                    <div className="flex items-center justify-between px-5 py-3 border-b border-gray-50">
                        <h3 className="text-sm font-black text-gray-900">الإشعارات</h3>
                        <div className="flex items-center gap-2">
                            {notifications.length > 0 && (
                                <button
                                    onClick={handleClearAll}
                                    className="text-[10px] font-bold text-red-500 hover:text-red-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
                                >
                                    <Trash2 size={14} />
                                    حذف الكل
                                </button>
                            )}
                            {unreadCount > 0 && (
                                <button
                                    onClick={handleMarkAllAsRead}
                                    className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors"
                                >
                                    <CheckCheck size={14} />
                                    تحديد الكل مقروء
                                </button>
                            )}
                            <button
                                onClick={() => setIsOpen(false)}
                                className="p-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto custom-scrollbar">
                        {notifications.length === 0 ? (
                            <div className="py-12 text-center">
                                <Bell size={32} className="mx-auto text-gray-200 mb-3" />
                                <p className="text-sm text-gray-400 font-medium">لا توجد إشعارات</p>
                            </div>
                        ) : (
                            notifications.map((notif: AppNotification) => (
                                <NotificationItem
                                    key={notif.id}
                                    notif={notif}
                                    onMarkAsRead={handleMarkAsRead}
                                    onDelete={handleDeleteNotification}
                                />
                            ))
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
