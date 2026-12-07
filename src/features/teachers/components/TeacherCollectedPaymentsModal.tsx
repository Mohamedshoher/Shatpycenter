// التحصيل من المدرس ومن المدير
import { FadeIn, SlideIn } from '@/components/ui/transition';
import X from 'lucide-react/dist/esm/icons/x'
import CircleDollarSign from 'lucide-react/dist/esm/icons/circle-dollar-sign'
import AlertCircle from 'lucide-react/dist/esm/icons/alert-circle'
import Trash2 from 'lucide-react/dist/esm/icons/trash-2';
import { cn } from '@/lib/utils';

interface PaymentItem {
    id: string;
    feeId: string;
    studentName: string;
    amount: number;
    date: string;
    groupName: string;
    isTransferred?: boolean | null;
    collectedBy?: string;
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    totalAmount: number;
    payments: PaymentItem[];
    isDirector: boolean;
    onDeleteFee: (feeId: string, studentName: string) => void;
    accentColor?: 'blue' | 'indigo' | 'violet';
}

export const TeacherCollectedPaymentsModal = ({
    isOpen, onClose, title, totalAmount, payments, isDirector, onDeleteFee, accentColor = 'blue'
}: Props) => {
    // دالة تحويل الأرقام (نفس التي في كودك)
    const arabicToEnglishNumber = (str: string): number => {
        const arabicNumerals = '٠١٢٣٤٥٦٧٨٩';
        const converted = String(str).replace(/[٠-٩]/g, d => arabicNumerals.indexOf(d).toString());
        return parseInt(converted.replace(/[^0-9]/g, '')) || 0;
    };

    const colorClasses = accentColor === 'blue'
        ? { bg: 'bg-blue-50', text: 'text-blue-600', border: 'hover:border-blue-200' }
        : accentColor === 'violet'
        ? { bg: 'bg-violet-50', text: 'text-violet-600', border: 'hover:border-violet-200' }
        : { bg: 'bg-indigo-50', text: 'text-indigo-600', border: 'hover:border-indigo-200' };

    return (
        <>
            <FadeIn show={isOpen} className="fixed inset-0 z-[250]">
                <div onClick={onClose} className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />
            </FadeIn>
            <SlideIn show={isOpen}
                className="fixed inset-0 z-[251] flex items-center justify-center p-4"
            >
                <div className="w-[96%] max-w-3xl bg-white rounded-[32px] sm:rounded-[40px] shadow-2xl border border-gray-100 p-3.5 sm:p-6 h-[82vh] flex flex-col">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-50">
                            <div className="flex items-center gap-3">
                                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", colorClasses.bg, colorClasses.text)}>
                                    <CircleDollarSign size={24} />
                                </div>
                                <div className="text-right">
                                    <h3 className="text-lg sm:text-xl font-bold text-gray-900">{title}</h3>
                                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                        <p className="text-xs text-gray-400 font-bold">إجمالي: {totalAmount.toLocaleString()} ج.م</p>
                                        <span className={cn("text-[11px] font-black px-2 py-0.5 rounded-full", colorClasses.bg, colorClasses.text)}>
                                            {(() => {
                                                const studentCount = new Set(payments.map((p) => p.studentName.trim())).size;
                                                return studentCount !== payments.length
                                                    ? `${studentCount} طالب (${payments.length} إيصال)`
                                                    : `${studentCount} طالب`;
                                            })()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <button onClick={onClose} className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center"><X size={20} /></button>
                        </div>

                        <div className="flex-1 overflow-y-auto no-scrollbar p-1">
                            <div className="space-y-3">
                                {payments.length === 0 ? (
                                    <div className="py-20 text-center text-gray-400 font-bold bg-white rounded-[32px] border-2 border-dashed border-gray-100">لا توجد سجلات</div>
                                ) : (
                                    [...payments].sort((a, b) => arabicToEnglishNumber(a.id) - arabicToEnglishNumber(b.id)).map((payment, index, array) => {
                                        const currentId = arabicToEnglishNumber(payment.id);
                                        const lastId = index > 0 ? arabicToEnglishNumber(array[index-1].id) : -1;
                                        const hasGap = lastId !== -1 && currentId > lastId + 1;

                                        return (
                                            <div key={`${payment.feeId}-${index}`}>
                                                {hasGap && (
                                                    <div className="bg-red-50 border border-red-100 rounded-2xl p-4 mb-3 flex items-center gap-3 text-red-600">
                                                        <AlertCircle size={18} />
                                                        <p className="text-xs font-black">يوجد سقوط في أرقام الوصلات قبل الرقم #{payment.id}</p>
                                                    </div>
                                                )}
                                                <div className={cn("bg-white rounded-2xl p-3 sm:p-4 border border-gray-100 shadow-sm space-y-2 group transition-all", colorClasses.border)}>
                                                    {/* الصف الأول: اسم الطالب كاملاً على سطر مستقل */}
                                                    <h4 className="font-black text-gray-900 text-sm sm:text-base leading-snug text-right">
                                                        {payment.studentName}
                                                    </h4>

                                                    {/* الصف الثاني: رقم الوصل والمجموعة والتاريخ والمبلغ وزر الحذف في سطر واحد */}
                                                    <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-gray-50 flex-nowrap">
                                                        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-hidden">
                                                            <span className="text-[10px] font-sans font-black text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
                                                                #{payment.id}
                                                            </span>
                                                            <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-bold truncate", colorClasses.bg, colorClasses.text)}>
                                                                {payment.groupName}
                                                            </span>
                                                            <span className="text-[10px] text-gray-400 font-bold font-sans shrink-0" dir="ltr">
                                                                {payment.date}
                                                            </span>
                                                            {payment.isTransferred && (
                                                                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-600 shrink-0">نقل</span>
                                                            )}
                                                            {payment.collectedBy && (
                                                                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-violet-50 text-violet-600 truncate hidden sm:inline">حصّله: {payment.collectedBy}</span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                                            <span className="whitespace-nowrap text-[11px] sm:text-sm font-black font-sans text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-lg">
                                                                {payment.amount.toLocaleString()} ج.م
                                                            </span>
                                                            {isDirector && (
                                                                <button
                                                                    onClick={() => onDeleteFee(payment.feeId, payment.studentName)}
                                                                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center transition-colors shrink-0"
                                                                    title="حذف السجل"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                </div>
            </SlideIn>
        </>
    );
};