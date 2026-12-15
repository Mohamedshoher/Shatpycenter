"use client";

import { useState } from 'react';
import CircleDollarSign from 'lucide-react/dist/esm/icons/circle-dollar-sign'
import MessageCircle from 'lucide-react/dist/esm/icons/message-circle'
import Trash2 from 'lucide-react/dist/esm/icons/trash-2'
import Loader from 'lucide-react/dist/esm/icons/loader'
import X from 'lucide-react/dist/esm/icons/x'
import Wallet from 'lucide-react/dist/esm/icons/wallet'
import Plus from 'lucide-react/dist/esm/icons/plus'
import Banknote from 'lucide-react/dist/esm/icons/banknote'
import { cn } from '@/lib/utils';
import { FinancialTransaction } from '@/types';
import type { ExamProductionBreakdown } from '@/features/teachers/services/salaryCalculation';

interface TeacherPayrollTabProps {
    selectedMonth: string;
    selectedMonthRaw: string;
    updateMonth: (val: number | string) => void;
    basicSalary: number;
    autoRewards: number;
    manualRewardsTotal: number;
    autoDeductions: number;
    manualDeductionsTotal: number;
    totalPaid: number;
    totalEntitlement: number;
    remainingToPay: number;
    isTeacher: boolean;
    isDirector?: boolean;
    paymentsHistory: FinancialTransaction[];
    handlePaySalary: (amount: number, description: string) => void;
    handleSendReport: () => void;
    deleteSalaryMutation: { mutate: (id: string) => void; isPending: boolean };
    isPartnership?: boolean;
    isHybrid?: boolean;
    partnershipPercentage?: number;
    directorReceivedTotal?: number;
    totalCollected?: number;
    totalCollectedByManager?: number;
    totalCollectedForGroup?: number;
    expectedPartnershipSalary?: number;
    totalWorkingDays?: number;
    attendedDays?: number;
    absentDays?: number;
    totalAbsentDays?: number;
    dailyRate?: number;
    hourlyRate?: number;
    dailyHours?: number;
    weeklyWorkingDays?: number;
    examProduction?: ExamProductionBreakdown;
}

export const TeacherPayrollTab = ({
    selectedMonth,
    selectedMonthRaw,
    updateMonth,
    basicSalary,
    autoRewards,
    manualRewardsTotal,
    autoDeductions,
    manualDeductionsTotal,
    totalPaid,
    totalEntitlement,
    remainingToPay,
    isTeacher,
    isDirector = false,
    paymentsHistory,
    handlePaySalary,
    handleSendReport,
    deleteSalaryMutation,
    isPartnership,
    isHybrid = false,
    partnershipPercentage,
    directorReceivedTotal = 0,
    totalCollected = 0,
    totalCollectedByManager = 0,
    totalCollectedForGroup = 0,
    expectedPartnershipSalary = 0,
    totalWorkingDays = 22,
    attendedDays = 0,
    absentDays = 0,
    dailyRate = 0,
    hourlyRate = 0,
    dailyHours = 4,
    weeklyWorkingDays = 5,
    examProduction
}: TeacherPayrollTabProps) => {

    const [showPayModal, setShowPayModal] = useState(false);
    const [payAmount, setPayAmount] = useState('');
    const [payNote, setPayNote] = useState('');

    const handleManualPay = () => {
        const amount = parseFloat(payAmount);
        if (isNaN(amount) || amount <= 0) return;
        handlePaySalary(amount, payNote || 'مصروف راتب (يدوي)');
        setShowPayModal(false);
        setPayAmount('');
        setPayNote('');
    };

    const examIncentivesTotal = !isPartnership ? (examProduction?.totalEarned || 0) : 0;
    const totalRewards = autoRewards + manualRewardsTotal + examIncentivesTotal;
    const totalDeductions = autoDeductions + manualDeductionsTotal;
    const overpaidBeyondEntitlement = totalPaid > 0
        ? Math.max(0, Math.round((totalPaid - totalEntitlement) * 100) / 100)
        : 0;
    const actualAppliedDeduction = totalPaid > 0
        ? Math.max(0, Math.round((totalDeductions - overpaidBeyondEntitlement) * 100) / 100)
        : 0;
    const waivedDeduction = totalPaid > 0
        ? Math.max(0, Math.round((totalDeductions - actualAppliedDeduction) * 100) / 100)
        : 0;

    const teacherPct = partnershipPercentage || 0;
    const managerPct = Math.max(0, 100 - teacherPct);
    const groupCollectedTotal = totalCollected + totalCollectedByManager;
    const teacherExpectedAmount = Math.round(((groupCollectedTotal * teacherPct) / 100) * 100) / 100;
    const managerExpectedAmount = Math.round(((groupCollectedTotal * managerPct) / 100) * 100) / 100;
    const managerActualReceived = Math.round((directorReceivedTotal - totalPaid) * 100) / 100;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">

            {/* بطاقة الراتب الرئيسية */}
            <div className="bg-white rounded-[28px] md:rounded-[40px] border border-gray-100 p-3.5 md:p-7 shadow-sm space-y-3.5 md:space-y-5 overflow-hidden relative">

                {/* رأس البطاقة */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                        <h3 className="text-base md:text-xl font-black text-gray-900 shrink-0">الراتب</h3>
                        <span className="text-[11px] md:text-xs font-bold text-gray-400 truncate">· {selectedMonth}</span>
                    </div>
                    <span className={cn(
                        "px-2.5 py-1 rounded-full text-[10px] md:text-xs font-black border shrink-0",
                        (isPartnership || isHybrid)
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-100 text-slate-700 border-slate-200"
                    )}>
                        {isHybrid ? `نظام مزدوج ${teacherPct}%` : isPartnership ? `شراكة ${teacherPct}%` : 'راتب ثابت'}
                    </span>
                </div>

                {(isPartnership || isHybrid) ? (
                    <div className="space-y-2.5 md:space-y-3">
                        {/* 1. إجمالي المجموعة */}
                        <div className="rounded-2xl bg-gradient-to-l from-slate-900 to-slate-800 text-white p-3.5 md:p-4 shadow-sm flex items-center justify-between gap-3">
                            <div className="min-w-0 text-right">
                                <p className="text-xs md:text-sm font-black text-white">إجمالي المجموعة</p>
                                <p className="text-[10px] md:text-xs font-bold text-slate-300 mt-0.5">
                                    المدرس: {totalCollected.toLocaleString()} ج.م + المدير: {totalCollectedByManager.toLocaleString()} ج.م
                                    {directorReceivedTotal !== groupCollectedTotal && (
                                        <span className="text-amber-300 mr-1.5">· استلم المدير: {directorReceivedTotal.toLocaleString()} ج.م</span>
                                    )}
                                </p>
                            </div>
                            <span className="text-lg md:text-2xl font-black text-amber-300 font-sans whitespace-nowrap shrink-0">
                                {groupCollectedTotal.toLocaleString()} ج.م
                            </span>
                        </div>

                        {/* 2. المدير (للمدير فقط)  |  3. المدرس (كل منهما بحقلين: النسبة المتوقعة + ما تم قبضه فعلياً) */}
                        <div className={cn(
                            "grid gap-2.5 md:gap-3 items-stretch",
                            isDirector ? "grid-cols-2" : "grid-cols-1"
                        )}>
                            {isDirector && (
                                <div className="bg-slate-50 border border-slate-200/80 p-3 md:p-4 rounded-2xl flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs md:text-sm font-black text-slate-800">المدير</span>
                                        <span className="text-[10px] font-black bg-white border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded-md">{managerPct}%</span>
                                    </div>
                                    <div className="space-y-1.5 pt-1 border-t border-slate-200/70">
                                        <div className="flex items-center justify-between gap-1 text-[10px] md:text-xs">
                                            <span className="font-bold text-slate-500">النسبة المتوقعة ({managerPct}%)</span>
                                            <span className="font-black font-sans text-slate-800 whitespace-nowrap">{managerExpectedAmount.toLocaleString()} ج.م</span>
                                        </div>
                                        <div className="flex items-center justify-between gap-1 text-[10px] md:text-xs">
                                            <span className="font-bold text-slate-500">ما تم قبضه فعلياً</span>
                                            <span className={cn(
                                                "font-black font-sans whitespace-nowrap",
                                                managerActualReceived < 0 ? "text-rose-600" : "text-emerald-700"
                                            )}>
                                                {managerActualReceived.toLocaleString()} ج.م
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="bg-blue-50/70 border border-blue-100 p-3 md:p-4 rounded-2xl flex flex-col justify-between gap-2">
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs md:text-sm font-black text-blue-800">المدرس</span>
                                    <span className="text-[10px] font-black bg-white border border-blue-200 text-blue-700 px-1.5 py-0.5 rounded-md">{teacherPct}%</span>
                                </div>
                                <div className="space-y-1.5 pt-1 border-t border-blue-200/60">
                                    <div className="flex items-center justify-between gap-1 text-[10px] md:text-xs">
                                        <span className="font-bold text-blue-600">النسبة المتوقعة ({teacherPct}%)</span>
                                        <span className="font-black font-sans text-blue-900 whitespace-nowrap">{teacherExpectedAmount.toLocaleString()} ج.م</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-1 text-[10px] md:text-xs">
                                        <span className="font-bold text-blue-600">
                                            ما تم قبضه فعلياً
                                            {paymentsHistory.length > 0 && <span className="text-[9px] text-blue-400 mr-1">({paymentsHistory.length})</span>}
                                        </span>
                                        <span className="font-black font-sans text-purple-700 whitespace-nowrap">{totalPaid.toLocaleString()} ج.م</span>
                                    </div>
                                    {isHybrid && (
                                        <p className="text-[9px] font-bold text-blue-500">
                                            أساسي 65%: {basicSalary.toLocaleString()} + حوافز 35%: {examProduction?.totalEarned.toLocaleString() || 0}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* الراتب الأساسي للراتب الثابت + ما تم قبضه فعلياً */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3">
                        <div className="bg-slate-900 text-white p-3.5 md:p-4 rounded-2xl flex items-center justify-between gap-2">
                            <div>
                                <p className="text-xs md:text-sm font-black">الراتب الأساسي</p>
                                <p className="text-[10px] md:text-xs font-bold text-slate-300 mt-0.5">
                                    {attendedDays} من {totalWorkingDays} يوم عمل · {dailyRate.toLocaleString()} ج.م/يوم
                                </p>
                            </div>
                            <span className="text-lg md:text-2xl font-black text-amber-300 font-sans whitespace-nowrap">{basicSalary.toLocaleString()} ج.م</span>
                        </div>
                        <div className="bg-purple-50/70 border border-purple-100 p-3.5 md:p-4 rounded-2xl flex items-center justify-between gap-2">
                            <div>
                                <p className="text-xs md:text-sm font-black text-purple-800">ما تم قبضه فعلياً</p>
                                <p className="text-[10px] md:text-xs font-bold text-purple-500 mt-0.5">{paymentsHistory.length} دفعة مسجلة</p>
                            </div>
                            <span className="text-lg md:text-2xl font-black text-purple-700 font-sans whitespace-nowrap">{totalPaid.toLocaleString()} ج.م</span>
                        </div>
                    </div>
                )}

                {/* 4. الخصومات (الأساسية + الخصم الفعلي + ما تم التجاوز عنه) */}
                <div className="bg-rose-50/70 border border-rose-100 p-3 md:p-4 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                            <span className="text-xs md:text-sm font-black text-rose-800">الخصومات</span>
                            {!isPartnership && (
                                <span className="text-[9px] font-bold text-rose-400">من الأساسي فقط</span>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-rose-200/60">
                        <div className="bg-white/80 border border-rose-100 rounded-xl p-2 text-center">
                            <span className="text-[9px] md:text-[10px] font-bold text-rose-600 block">الخصومات الأساسية</span>
                            <span className="text-xs md:text-sm font-black font-sans text-rose-700">-{totalDeductions.toLocaleString()} ج.م</span>
                        </div>
                        <div className="bg-white/80 border border-rose-100 rounded-xl p-2 text-center">
                            <span className="text-[9px] md:text-[10px] font-bold text-rose-800 block">الخصم الفعلي</span>
                            <span className="text-xs md:text-sm font-black font-sans text-rose-900">-{actualAppliedDeduction.toLocaleString()} ج.م</span>
                        </div>
                        <div className="bg-white/80 border border-emerald-100 rounded-xl p-2 text-center">
                            <span className="text-[9px] md:text-[10px] font-bold text-emerald-700 block">تم التجاوز عنه</span>
                            <span className="text-xs md:text-sm font-black font-sans text-emerald-700">{waivedDeduction.toLocaleString()} ج.م</span>
                        </div>
                    </div>
                </div>

                {/* 5. المكافآت  |  6. المتبقي */}
                <div className="grid grid-cols-2 gap-2.5 md:gap-3 items-stretch">
                    <div className="bg-emerald-50/70 border border-emerald-100 p-3 md:p-4 rounded-2xl flex flex-col justify-between gap-1">
                        <span className="text-[11px] md:text-xs font-black text-emerald-700">المكافآت</span>
                        <span className="text-base md:text-2xl font-black font-sans text-emerald-600">+{totalRewards.toLocaleString()} ج.م</span>
                    </div>

                    <div className="bg-gradient-to-br from-teal-500 to-emerald-600 text-white p-3 md:p-4 rounded-2xl shadow-md shadow-teal-500/20 flex flex-col justify-between gap-1">
                        <span className="text-[11px] md:text-xs font-black text-teal-50">المتبقي</span>
                        <span className="text-base md:text-2xl font-black font-sans">{remainingToPay.toLocaleString()} ج.م</span>
                        <span className="text-[9px] md:text-[10px] font-bold text-teal-100/80">
                            صافي الاستحقاق: {totalEntitlement.toLocaleString()} ج.م
                        </span>
                    </div>
                </div>

                {/* شريط تفاصيل الحضور والأجر (للمعلم الثابت والمزدوج) */}
                {!isPartnership && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 md:gap-2 text-[10px] font-bold relative z-10">
                        <span className="bg-green-50 text-green-700 px-2.5 py-1 rounded-full border border-green-100">{attendedDays} حضور</span>
                        {absentDays > 0 && <span className="bg-red-50 text-red-600 px-2.5 py-1 rounded-full border border-red-100">{absentDays} غياب</span>}
                        <span className="bg-gray-50 text-gray-600 px-2.5 py-1 rounded-full border border-gray-100">{(Math.round(dailyRate * 100) / 100).toLocaleString()} ج.م/يوم</span>
                        <span className="bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-full border border-indigo-100">{(Math.round(hourlyRate * 100) / 100).toLocaleString()} ج.م/ساعة</span>
                        <span className="bg-indigo-50 text-indigo-500 px-2.5 py-1 rounded-full border border-indigo-100">{dailyHours}س × {weeklyWorkingDays} أيام</span>
                    </div>
                )}

                {/* حوافز الإنتاج الشهرية بالاختبارات (للراتب الثابت فقط) */}
                {!isPartnership && examProduction && (
                    <div className="bg-emerald-50/40 border border-emerald-100 rounded-3xl p-4 md:p-5 space-y-3 relative z-10">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="text-right">
                                <h4 className="text-xs md:text-sm font-black text-emerald-800">
                                    حوافز الإنتاج بالاختبارات (الشهر كاملاً)
                                    {isHybrid && <span className="text-[10px] text-indigo-600 mr-1.5">(35% من النسبة: 50% جديد · 25% قريب · 25% بعيد)</span>}
                                </h4>
                                <p className="text-[10px] font-bold text-emerald-600/80">
                                    تُحسب بنسبة الحاصلين على ممتاز أو جيد جداً من إجمالي طلاب المعلم ({examProduction.totalStudents} طالب) ولا تتأثر بالغياب أو الخصم
                                </p>
                            </div>
                            <span className="text-sm font-black text-emerald-700 bg-white border border-emerald-200 px-3 py-1 rounded-xl font-sans">
                                +{examProduction.totalEarned.toLocaleString()} ج.م
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {[
                                { label: 'حافز الجديد', data: examProduction.new, color: 'text-emerald-700 bg-white border-emerald-100' },
                                { label: 'حافز الماضي القريب', data: examProduction.near, color: 'text-amber-700 bg-white border-amber-100' },
                                { label: 'حافز الماضي البعيد', data: examProduction.far, color: 'text-purple-700 bg-white border-purple-100' },
                            ].map((item) => (
                                <div key={item.label} className={`rounded-2xl border p-3 flex flex-col gap-1 ${item.color}`}>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black">{item.label}</span>
                                        <span className="text-sm font-black font-sans">+{item.data.earned.toLocaleString()} ج.م</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px] font-bold text-gray-500">
                                        <span>إنتاج: {item.data.percentage}% ({item.data.count}/{examProduction.totalStudents})</span>
                                        <span>الحد الأقصى: {item.data.maxBonus.toLocaleString()} ج.م</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* سجل الدفعات وأزرار الإجراءات */}
                <div className="space-y-3 pt-2 relative z-10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm md:text-base font-black text-gray-800 flex items-center gap-2">
                            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <Wallet size={16} />
                            </span>
                            <span>سجل صرف الراتب</span>
                            {paymentsHistory.length > 0 && (
                                <span className="text-[10px] font-black text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                    {paymentsHistory.length}
                                </span>
                            )}
                        </h4>
                        {!isTeacher && (
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                {remainingToPay > 0 && (
                                    <button
                                        onClick={() => handlePaySalary(remainingToPay, 'صرف نهائي')}
                                        className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-l from-blue-600 to-blue-700 text-white rounded-xl text-[11px] sm:text-xs font-black shadow-sm shadow-blue-600/20 hover:opacity-95 active:scale-95 transition-all whitespace-nowrap"
                                    >
                                        <CircleDollarSign size={14} />
                                        <span>صرف المتبقي ({remainingToPay.toLocaleString()} ج.م)</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => setShowPayModal(true)}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-l from-teal-500 to-teal-600 text-white rounded-xl text-[11px] sm:text-xs font-black shadow-sm shadow-teal-500/20 hover:opacity-95 active:scale-95 transition-all whitespace-nowrap"
                                >
                                    <Plus size={14} />
                                    <span>صرف يدوي</span>
                                </button>
                                <button
                                    onClick={handleSendReport}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-l from-emerald-500 to-emerald-600 text-white rounded-xl text-[11px] sm:text-xs font-black shadow-sm shadow-emerald-500/20 hover:opacity-95 active:scale-95 transition-all whitespace-nowrap"
                                >
                                    <MessageCircle size={14} />
                                    <span>تقرير</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {paymentsHistory.length === 0 ? (
                        <div className="bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200 py-10 text-center">
                            <Banknote size={36} className="mx-auto text-gray-300 mb-2" />
                            <p className="text-gray-400 text-xs sm:text-sm font-bold">لا توجد دفعات مسجلة لهذا الشهر.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {paymentsHistory.map((p) => (
                                <div key={p.id} className="bg-white p-3 sm:p-3.5 rounded-2xl border border-gray-100 hover:border-blue-100 shadow-2xs transition-all space-y-2">
                                    {/* الصف العلوي: أيقونة + البيان + المبلغ بدون التفاف */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 shrink-0">
                                                <Banknote size={15} />
                                            </div>
                                            <p className="text-xs sm:text-sm font-bold text-gray-800 truncate">
                                                {p.description || 'مصروف راتب'}
                                            </p>
                                        </div>
                                        <span className="whitespace-nowrap text-xs sm:text-sm font-black font-sans text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-xl shrink-0">
                                            {p.amount.toLocaleString()} ج.م
                                        </span>
                                    </div>

                                    {/* الصف السفلي: التاريخ + زر الحذف */}
                                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-50">
                                        <span className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
                                            {new Date(p.date).toLocaleDateString('ar-EG')}
                                        </span>
                                        {!isTeacher && (
                                            <button
                                                onClick={() => deleteSalaryMutation.mutate(p.id)}
                                                disabled={deleteSalaryMutation.isPending}
                                                className="w-7 h-7 flex items-center justify-center text-red-400 bg-red-50/70 hover:text-white hover:bg-red-500 rounded-lg transition-all shrink-0"
                                                title="حذف الدفعة"
                                            >
                                                {deleteSalaryMutation.isPending ? <Loader size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* نافذة الصرف اليدوي */}
            {showPayModal && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
                    <div onClick={() => setShowPayModal(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" />
                    <div className="bg-white rounded-[32px] shadow-2xl border border-white/20 w-full max-w-md overflow-hidden relative animate-in fade-in zoom-in-95 duration-200">
                        <div className="bg-gradient-to-l from-teal-500 to-teal-600 p-6 text-center relative overflow-hidden">
                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent)]" />
                            <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3 relative z-10 backdrop-blur-sm">
                                <CircleDollarSign size={28} className="text-white" />
                            </div>
                            <h3 className="text-lg font-black text-white relative z-10">صرف راتب يدوي</h3>
                            <p className="text-sm text-teal-100 relative z-10 mt-1">أدخل المبلغ المراد صرفه للمدرس</p>
                            <button onClick={() => setShowPayModal(false)} className="absolute top-4 left-4 w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center text-white hover:bg-white/30 transition-all z-10">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="space-y-2 text-right">
                                <label className="text-xs font-bold text-gray-500 mr-1">المبلغ (ج.م)</label>
                                <input
                                    type="number"
                                    placeholder="أدخل المبلغ..."
                                    value={payAmount}
                                    onChange={(e) => setPayAmount(e.target.value)}
                                    autoFocus
                                    className="w-full h-14 bg-gray-50 border-2 border-gray-100 rounded-2xl px-4 text-right focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all font-bold text-lg"
                                />
                            </div>
                            <div className="space-y-2 text-right">
                                <label className="text-xs font-bold text-gray-500 mr-1">البيان (اختياري)</label>
                                <input
                                    type="text"
                                    placeholder="مثال: صرف جزء من الراتب..."
                                    value={payNote}
                                    onChange={(e) => setPayNote(e.target.value)}
                                    className="w-full h-12 bg-gray-50 border border-gray-100 rounded-2xl px-4 text-right focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all"
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button onClick={() => setShowPayModal(false)} className="flex-1 h-12 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all text-sm">
                                    إلغاء
                                </button>
                                <button onClick={handleManualPay} disabled={!payAmount || parseFloat(payAmount) <= 0} className="flex-1 h-12 bg-gradient-to-l from-teal-500 to-teal-600 text-white rounded-2xl font-bold shadow-lg shadow-teal-500/20 hover:shadow-xl hover:shadow-teal-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm">
                                    صرف
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
