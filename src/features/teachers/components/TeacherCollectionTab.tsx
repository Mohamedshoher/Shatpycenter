"use client";// تبويب التحصيل

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import CircleDollarSign from 'lucide-react/dist/esm/icons/circle-dollar-sign'
import Coins from 'lucide-react/dist/esm/icons/coins'
import Trash2 from 'lucide-react/dist/esm/icons/trash-2'
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle'
import ChevronLeft from 'lucide-react/dist/esm/icons/chevron-left'
import Plus from 'lucide-react/dist/esm/icons/plus'
import X from 'lucide-react/dist/esm/icons/x';
import { useQueryClient } from '@tanstack/react-query';
import { Teacher } from '@/types';
import { cn } from '@/lib/utils';

// ==========================================================
// مكون تبويب التحصيل المالي (TeacherCollectionTab)
// ==========================================================
export interface UnpaidStudent {
    id: string;
    name: string;
    groupName: string;
    expectedAmount: number;
    paidAmount: number;
    remaining: number;
    isExempted: boolean;
    enrollmentDate?: string;
    archivedDate?: string;
    parentPhone?: string;
}

interface TeacherCollectionTabProps {
    teacher: Teacher | null | undefined;
    isTeacher: boolean;
    updateMonth: (val: number | string) => void;
    selectedMonthRaw: string;
    amount: string;
    setAmount: (val: string) => void;
    notes: string;
    setNotes: (val: string) => void;
    handleCollectionSubmit: () => void;
    expectedExpenses: number;
    totalCollected: number;
    totalCollectedByManager: number;
    totalHandedOver: number;
    collectionHistoryMapped: { id: string, amount: string, date: string, timestamp?: number, type: string, notes: string }[];
    setShowCollectedDetails: (val: boolean) => void;
    setShowManagerCollectedDetails: (val: boolean) => void;
    setShowOtherTeacherCollectedDetails: (val: boolean) => void;
    totalCollectedByOtherTeacher: number;
    setShowDeficitDetails: (val: boolean) => void;
    onShowExpectedDetails?: () => void;
    realDeficit: number;
    unpaidStudents: UnpaidStudent[];
    handleDeleteFee: (feeId: string, studentName: string) => void;
    collectionOverage: number;
    onQuickReceiveDeficit?: (amount: number) => void;
    isDirector: boolean;
    totalCollectedForGroup: number;
    totalPaid: number;
}

export const TeacherCollectionTab = ({
    teacher,
    isTeacher,
    updateMonth,
    selectedMonthRaw,
    amount,
    setAmount,
    notes,
    setNotes,
    handleCollectionSubmit,
    expectedExpenses,
    totalCollected,
    totalCollectedByManager,
    totalHandedOver,
    collectionHistoryMapped,
    setShowCollectedDetails,
    setShowManagerCollectedDetails,
    setShowOtherTeacherCollectedDetails,
    totalCollectedByOtherTeacher,
    setShowDeficitDetails,
    onShowExpectedDetails,
    realDeficit,
    unpaidStudents,
    collectionOverage,
    onQuickReceiveDeficit,
    isDirector,
    totalCollectedForGroup,
    totalPaid
}: TeacherCollectionTabProps) => {
    const deficitAmount = Math.max(0, totalCollected - totalHandedOver);

    // أداة لإعادة تحديث البيانات عند الحاجة
    const queryClient = useQueryClient();
    const [showCollectionForm, setShowCollectionForm] = useState(false);

    const onSubmitCollection = () => {
        if (!amount || !String(amount).trim()) return;
        handleCollectionSubmit();
        setShowCollectionForm(false);
    };

    return (
        <div className="space-y-6">
            {/* 1. بطاقات الإحصائيات المالية (كل بطاقتين في سطر مع عناوين مختصرة) */}
            <div className="grid grid-cols-2 gap-2 md:gap-3">
                {/* المتوقع */}
                <div
                    onClick={() => onShowExpectedDetails?.()}
                    title="إجمالي المصروفات المتوقعة"
                    className="bg-gradient-to-l from-indigo-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-indigo-100 shadow-2xs flex items-center justify-between gap-1 cursor-pointer hover:border-indigo-300 transition-all group min-w-0"
                >
                    <span className="text-[11px] sm:text-sm font-black text-indigo-700 truncate">المتوقع</span>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs sm:text-base font-black text-indigo-700 font-sans whitespace-nowrap">{expectedExpenses.toLocaleString()} ج.م</span>
                        <ChevronLeft size={13} className="text-indigo-400 group-hover:text-indigo-600 shrink-0" />
                    </div>
                </div>

                {/* المدرس */}
                <div
                    onClick={() => setShowCollectedDetails(true)}
                    title="ما حصله المدرس"
                    className="bg-gradient-to-l from-blue-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-blue-100 shadow-2xs flex items-center justify-between gap-1 cursor-pointer hover:border-blue-300 transition-all group min-w-0"
                >
                    <span className="text-[11px] sm:text-sm font-black text-blue-700 truncate">المدرس</span>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs sm:text-base font-black text-blue-700 font-sans whitespace-nowrap">{totalCollected.toLocaleString()} ج.م</span>
                        <ChevronLeft size={13} className="text-blue-400 group-hover:text-blue-600 shrink-0" />
                    </div>
                </div>

                {/* المدير */}
                <div
                    onClick={() => setShowManagerCollectedDetails(true)}
                    title="المحصل من المدير"
                    className="bg-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-slate-100 shadow-2xs flex items-center justify-between gap-1 cursor-pointer hover:border-slate-300 transition-all group min-w-0"
                >
                    <span className="text-[11px] sm:text-sm font-black text-slate-600 truncate">المدير</span>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs sm:text-base font-black text-slate-800 font-sans whitespace-nowrap">{totalCollectedByManager.toLocaleString()} ج.م</span>
                        <ChevronLeft size={13} className="text-slate-400 group-hover:text-slate-600 shrink-0" />
                    </div>
                </div>

                {/* مدرس آخر */}
                {totalCollectedByOtherTeacher > 0 && (
                    <div
                        onClick={() => setShowOtherTeacherCollectedDetails(true)}
                        title="تحصيل مدرس آخر"
                        className="bg-gradient-to-l from-violet-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-violet-100 shadow-2xs flex items-center justify-between gap-1 cursor-pointer hover:border-violet-300 transition-all group min-w-0"
                    >
                        <span className="text-[11px] sm:text-sm font-black text-violet-700 truncate">مدرس آخر</span>
                        <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs sm:text-base font-black text-violet-700 font-sans whitespace-nowrap">{totalCollectedByOtherTeacher.toLocaleString()} ج.م</span>
                            <ChevronLeft size={13} className="text-violet-400 group-hover:text-violet-600 shrink-0" />
                        </div>
                    </div>
                )}

                {/* المسلّم */}
                <div
                    title="المسلم للمدير"
                    className="bg-gradient-to-l from-emerald-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-emerald-100 shadow-2xs flex items-center justify-between gap-1 min-w-0"
                >
                    <span className="text-[11px] sm:text-sm font-black text-emerald-700 truncate">المسلّم</span>
                    <span className="text-xs sm:text-base font-black text-emerald-700 font-sans whitespace-nowrap shrink-0">{totalHandedOver.toLocaleString()} ج.م</span>
                </div>

                {/* معه (عجز التسليم) */}
                <div
                    onClick={() => !isTeacher && deficitAmount > 0 && onQuickReceiveDeficit?.(deficitAmount)}
                    className={cn(
                        "bg-gradient-to-l from-rose-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-rose-100 shadow-2xs flex items-center justify-between gap-1 transition-all min-w-0",
                        !isTeacher && deficitAmount > 0 ? "cursor-pointer hover:border-rose-300 group" : ""
                    )}
                    title={!isTeacher && deficitAmount > 0 ? "عجز التسليم (معه) - اضغط لتسجيل الاستلام" : "عجز التسليم (معه)"}
                >
                    <div className="flex items-center gap-1 min-w-0">
                        <AlertCircle size={12} className="text-rose-400 shrink-0" />
                        <span className="text-[11px] sm:text-sm font-black text-rose-700 truncate">معه</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs sm:text-base font-black text-rose-600 font-sans whitespace-nowrap">{deficitAmount.toLocaleString()} ج.م</span>
                        {!isTeacher && deficitAmount > 0 && (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded-md text-[9px] font-black group-hover:bg-rose-600 group-hover:text-white transition-colors">استلام</span>
                        )}
                    </div>
                </div>

                {/* العجز (عجز المجموعة الحقيقي) */}
                <div
                    onClick={() => setShowDeficitDetails(true)}
                    title="عجز المجموعة الحقيقي"
                    className="bg-gradient-to-l from-amber-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-amber-100 shadow-2xs flex items-center justify-between gap-1 cursor-pointer hover:border-amber-300 transition-all group min-w-0"
                >
                    <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[11px] sm:text-sm font-black text-amber-700 truncate">العجز</span>
                        <span className="text-[9px] font-black text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded-full shrink-0">
                            {unpaidStudents.filter((s: UnpaidStudent) => !s.isExempted).length}
                        </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs sm:text-base font-black text-amber-700 font-sans whitespace-nowrap">{realDeficit.toLocaleString()} ج.م</span>
                        <ChevronLeft size={13} className="text-amber-400 group-hover:text-amber-600 shrink-0" />
                    </div>
                </div>

                {/* الزيادة */}
                {!isTeacher && collectionOverage > 0 && (
                    <div
                        title="فارق الأخذ (زيادة)"
                        className="bg-gradient-to-l from-violet-50/70 to-white px-2.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-violet-100 shadow-2xs flex items-center justify-between gap-1 min-w-0"
                    >
                        <span className="text-[11px] sm:text-sm font-black text-violet-700 truncate">الزيادة</span>
                        <span className="text-xs sm:text-base font-black text-violet-700 font-sans whitespace-nowrap shrink-0">{collectionOverage.toLocaleString()} ج.م</span>
                    </div>
                )}
            </div>

            {/* 2. تاريخ عمليات التسليم + أيقونة (+) لتسجيل تحصيل */}
            <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                    <h4 className="font-bold text-slate-800 text-base md:text-lg">تاريخ عمليات التسليم</h4>
                    {!isTeacher && (
                        <button
                            type="button"
                            onClick={() => setShowCollectionForm((prev) => !prev)}
                            title="تسجيل تحصيل من المدرس"
                            aria-label="تسجيل تحصيل من المدرس"
                            className={cn(
                                "w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm active:scale-95",
                                showCollectionForm
                                    ? "bg-teal-700 text-white shadow-teal-700/20"
                                    : "bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20"
                            )}
                        >
                            <Plus size={18} />
                        </button>
                    )}
                </div>

                {!isTeacher && showCollectionForm && (
                    <div className="bg-white p-4 md:p-5 rounded-[24px] border-2 border-teal-500/15 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex flex-row items-center gap-2 text-teal-600">
                                <CircleDollarSign size={18} />
                                <h4 className="font-bold text-sm md:text-base">تسجيل مبلغ محصل من المدرس</h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCollectionForm(false)}
                                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors"
                            >
                                <X size={15} />
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5 text-right">
                                <label className="text-xs font-bold text-gray-500 mr-1">المبلغ (ج.م)</label>
                                <input
                                    type="number"
                                    autoFocus
                                    placeholder="مثلاً: 500"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="w-full h-11 bg-gray-50 border border-gray-100 rounded-2xl px-4 text-right focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all font-bold"
                                />
                            </div>
                            <div className="space-y-1.5 text-right">
                                <label className="text-xs font-bold text-gray-500 mr-1">ملاحظات (اختياري)</label>
                                <input
                                    type="text"
                                    placeholder="عن أي مجموعة أو طالب..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="w-full h-11 bg-gray-50 border border-gray-100 rounded-2xl px-4 text-right focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all"
                                />
                            </div>
                        </div>
                        <Button
                            onClick={onSubmitCollection}
                            className="w-full h-11 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl font-bold shadow-lg shadow-teal-600/20"
                        >
                            حفظ التحصيل
                        </Button>
                    </div>
                )}
                {collectionHistoryMapped.length === 0 ? (
                    <div className="bg-white/40 rounded-[32px] border-2 border-dashed border-slate-100 py-12 text-center text-slate-400 text-sm font-bold">
                        لا توجد عمليات مسجلة لقسم التحصيل.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {collectionHistoryMapped.map((record: { id: string, amount: string, date: string, timestamp?: number, type: string, notes: string }) => (
                            <div key={record.id} className="bg-white p-5 rounded-[28px] border border-slate-50 shadow-sm hover:border-teal-100 transition-all group">
                                <div className="flex flex-row-reverse items-start justify-between">
                                    <div className="flex flex-row-reverse items-center gap-3">
                                        <div className="w-10 h-10 bg-teal-50 rounded-2xl flex items-center justify-center text-teal-600">
                                            <Coins size={20} />
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-black text-slate-900 font-sans">{Number(record.amount).toLocaleString()} ج.م</p>
                                            <p className="text-[10px] font-bold text-slate-400 mt-0.5" dir="ltr">
                                                {record.timestamp 
                                                    ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: '2-digit', year: 'numeric' }).format(record.timestamp)
                                                    : record.date
                                                }
                                            </p>
                                        </div>
                                    </div>
                                    {!isTeacher && (
                                        <button
                                            onClick={async () => {
                                                if (confirm('هل أنت متأكد من حذف هذه العملية؟')) {
                                                    const { deleteTransaction } = await import('@/features/finance/services/financeService');
                                                    await deleteTransaction(record.id);
                                                    queryClient.invalidateQueries({ queryKey: ['handovers', teacher?.id, selectedMonthRaw] });
                                                }
                                            }}
                                            className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    )}
                                </div>
                                <div className="mt-4 pt-3 border-t border-slate-50 flex flex-row-reverse items-center justify-between">
                                    <div className="bg-slate-50 px-3 py-1 rounded-full text-[9px] font-bold text-slate-500">{record.type}</div>
                                    <p className="text-[10px] font-bold text-slate-400 truncate max-w-[150px]">{record.notes}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};