// src/supabaseClient.ts
//
// نسخة واحدة فقط من العميل: هذا الملف يعيد تصدير العميل الديناميكي من utils
// حتى لا تنشأ نسختان بجلستَي مصادقة منفصلتين (بعض الملفات تستورد من هنا).
export { supabase } from './utils/supabaseClient';
