-- إضافة أعمدة حوافز الإنتاج الشهرية للمعلمين ذوي الراتب الثابت
ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS new_exam_bonus numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS near_exam_bonus numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS far_exam_bonus numeric DEFAULT 0;
