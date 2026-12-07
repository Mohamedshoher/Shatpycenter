export type UserRole = 'director' | 'supervisor' | 'teacher' | 'parent' | 'schedule_secretary';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  teacherId?: string; // ID of the teacher if role is 'teacher' or 'supervisor'
  teacherName?: string;
  responsibleSections?: string[];
  photoURL?: string;
  createdAt: number;
  lastLogin?: number;
}

export interface Student {
  id: string;
  fullName: string;
  enrollmentDate: string; // ISO Date YYYY-MM-DD
  birthDate?: string; // ISO Date YYYY-MM-DD
  address?: string;
  isOrphan?: boolean;
  parentPhone: string;
  studentPhone?: string;
  guardianName?: string;
  status: 'active' | 'archived' | 'suspended' | 'pending';
  isArchived?: boolean; // Helper prop
  groupId: string | null;
  monthlyAmount?: number;
  appointment?: string; // موعد الحضور المتفق عليه
  notes?: string;
  isAzhari?: boolean; // هل الطالب أزهري
  azhariGrade?: string; // الصف الدراسي الأزهري
  archivedDate?: string; // تاريخ الأرشفة ISO Date YYYY-MM-DD
  updated_at?: string; // آخر تحديث للسجل
}

export interface Teacher {
  id: string;
  fullName: string;
  phone: string;
  assignedGroups: string[]; // Group IDs
  status: 'active' | 'inactive';
  dailyReportSubmitted?: boolean;
  lastReportTimestamp?: number;
  role?: 'teacher' | 'supervisor' | 'schedule_secretary';
  email?: string;
  accountingType?: 'fixed' | 'partnership' | 'hybrid';
  salary?: number;
  newExamBonus?: number;  // حافز الإنتاج الشهري لاختبارات الجديد
  nearExamBonus?: number; // حافز الإنتاج الشهري لاختبارات الماضي القريب
  farExamBonus?: number;  // حافز الإنتاج الشهري لاختبارات الماضي البعيد
  partnershipPercentage?: number;
  dailyHours?: number; // عدد ساعات العمل اليومية
  weeklyWorkingDays?: number; // عدد أيام العمل أسبوعياً
  password?: string;
  responsibleSections?: string[];
  joinDate?: string; // تاريخ إنشاء الحساب (لا يتغيّر) - يُستخدم لاستبعاد المعلم من تقارير الشهور السابقة لإنشائه
  activationDate?: string; // تاريخ آخر تنشيط فعلي (الالتحاق أول مرة، أو آخر رجوع من "غير نشط" إلى "نشط") - لحساب غياب تلقائي عن الأيام السابقة له في راتب الشهر الحالي
}

export interface Group {
  id: string;
  name: string;
  teacherId: string | null;
  teacher?: string; // اسم المعلم (محسوب من teacherId)
  schedule: string; // Free text or structured
  count?: number; // عدد الطلاب في المجموعة
  color?: string; // لون المجموعة للعرض
  maxStudentsPerHour?: number; // الحد الأقصى لعدد الطلاب في الساعة
  hours?: number; // عدد ساعات عمل المجموعة يومياً (لا يزيد عن ساعات المدرس المسؤول)
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'excused' | 'late';
  notes?: string;
  recordedBy: string; // User ID
}

export interface ExamResult {
  id: string;
  studentId: string;
  examTitle: string;
  date: string; // YYYY-MM-DD
  score: number;
  maxScore: number;
  notes?: string;
}

export interface QuranProgress {
  id: string;
  studentId: string;
  date: string;
  surah: string;
  ayahStart: number;
  ayahEnd: number;
  masteryLevel: 'excellent' | 'good' | 'average' | 'poor';
}

export interface FinancialTransaction {
  id: string;
  amount: number;
  type: 'income' | 'expense';
  category: 'fees' | 'salary' | 'donation' | 'utilities' | 'other' | 'تحصيل من مدرس';
  date: string; // ISO Date YYYY-MM-DD
  timestamp: number;
  description: string;
  relatedUserId?: string; // Student or Teacher ID if applicable
  performedBy: string; // User ID (Admin/Supervisor)
}

export interface AppNotification {
  id: string;
  teacherId: string | null;
  type: 'deduction' | 'reward' | 'system' | 'salary_change';
  title: string;
  message: string;
  reason: string;
  amount: number;
  relatedDate: string;
  isRead: boolean;
  createdAt: string;
}

export interface DailyReport {
  id: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  content: string;
  timestamp: number;
}
