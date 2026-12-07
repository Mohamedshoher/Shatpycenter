-- إضافة عمود اسم المعلمة/المختبرة التي أجرت الاختبار
ALTER TABLE exams ADD COLUMN IF NOT EXISTS created_by text;
