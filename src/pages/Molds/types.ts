import React from 'react';

// 1. استخراج نوع الحالات ليسهل استخدامه في ملف الثوابت والبيانات
export type StatusType = 'ready' | 'maintenance' | 'waiting' | 'active' | 'review';

export interface TemplateCardProps {
  id: string;
  title: string;
  status: StatusType; // استخدام النوع المستخرج هنا
  statusText?: string; // جعلناه اختيارياً بقيمة (?) لأننا سنمرره ديناميكياً من المكون الرئيسي
  infoLabel: string;
  infoValue: string;
  department: string;
  iconType: 'gear' | 'pipe' | 'wrench' | 'cube' | 'layers' | 'badge' | 'diamond' | 'lock' | 'compass';
  code?: string; 
  type?: string; // تمت إضافته ليتوافق مع تصنيف (عام/خاص) في MoldsDashboard
  onDelete?: (e: React.MouseEvent) => void; // ✅ إضافة دالة الحذف
  onEdit?: (e: React.MouseEvent) => void;   // ✅ إضافة دالة التعديل
}