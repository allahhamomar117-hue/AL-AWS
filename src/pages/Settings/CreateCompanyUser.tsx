import { useState, type FormEvent } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../../utils/supabaseClient';

import {
  defaultPermissions,
  type Permissions,
} from '../../../supabase/functions/_shared/permissions';
import { PermissionFields } from './MemberPermissions';

export interface MemberRow {
  permissions?: Partial<Permissions>;
  id: string;
  user_id: string;
  company_id: string;
  role: 'ADMIN' | 'STAFF' | 'OPERATOR';
  full_name: string;
  email: string;
  is_active: boolean;
}

interface Props {
  companyId: string;
  onCreated: (member: MemberRow) => void;
}

const field =
  'mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base dark:border-slate-600 dark:bg-slate-800 dark:text-white';
const primary =
  'min-h-11 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-60';

export default function CreateCompanyUser({ companyId, onCreated }: Props) {
  const [operator, setOperator] = useState(true);
  const [permissions, setPermissions] = useState(defaultPermissions);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const role = form.get('role');
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !event.currentTarget.querySelector<HTMLInputElement>('[name=email]')
        ?.validity.valid
    ) {
      return setError('أدخل بريداً إلكترونياً صحيحاً.');
    }
    if ([...password].length < 6)
      return setError('يجب ألا تقل كلمة المرور عن 6 أحرف.');
    if (role !== 'ADMIN' && role !== 'OPERATOR')
      return setError('اختر صلاحية صحيحة.');

    setBusy(true);
    setError('');
    try {
      const { data, error: failure } = await supabase.functions.invoke<{
        member: MemberRow;
      }>('create-company-user', {
        body: {
          email,
          password,
          role,
          permissions: role === 'OPERATOR' ? permissions : undefined,
          full_name: form.get('full_name'),
          company_id: companyId,
        },
      });
      if (failure instanceof FunctionsHttpError) {
        const response: Response = failure.context;
        const result = await response.json().catch(() => null);
        if (typeof result?.error === 'string') return setError(result.error);
        if (response.status === 401)
          return setError('انتهت الجلسة. سجّل الدخول مجدداً.');
      }
      if (failure || data?.member?.company_id !== companyId) {
        return setError(
          'تعذر تأكيد إنشاء الحساب. تحقق من قائمة الموظفين قبل إعادة المحاولة.'
        );
      }
      onCreated(data.member);
      setOpen(false);
      setSuccess(
        role === 'OPERATOR' && !data.member.permissions
          ? 'تم إنشاء الحساب بالصلاحيات الافتراضية. حدّث دالة إنشاء الحسابات ثم راجع صلاحيات العامل.'
          : 'تم إنشاء الحساب وإضافته إلى موظفي الشركة.'
      );
    } catch {
      setError(
        'تعذر الاتصال بالخادم. تحقق من اتصالك ومن قائمة الموظفين قبل إعادة المحاولة.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <div className="mb-3">
        <button
          type="button"
          className={primary}
          onClick={() => {
            setError('');
            setSuccess('');
            setVisible(false);
            setOperator(true);
            setPermissions(defaultPermissions);
            setOpen(true);
          }}
        >
          إضافة حساب جديد
        </button>
        {success && (
          <p
            role="status"
            className="mt-2 text-sm text-emerald-700 dark:text-emerald-300"
          >
            {success}
          </p>
        )}
      </div>
    );

  return (
    <form
      dir="rtl"
      noValidate
      onSubmit={submit}
      className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-bold">إضافة حساب جديد</legend>
        <label>
          البريد الإلكتروني
          <input
            className={field}
            dir="ltr"
            name="email"
            type="email"
            autoComplete="off"
            maxLength={254}
            required
          />
        </label>
        <div>
          <label htmlFor="employee-password">
            كلمة المرور (6 أحرف على الأقل)
          </label>
          <div className="relative">
            <input
              id="employee-password"
              className={field + ' pr-16'}
              dir="ltr"
              name="password"
              type={visible ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={6}
              required
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 mt-1 px-3 font-bold text-primary-700 dark:text-primary-300"
              aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? 'إخفاء' : 'إظهار'}
            </button>
          </div>
        </div>
        <label>
          الصلاحية
          <select
            className={field}
            name="role"
            defaultValue="OPERATOR"
            onChange={(event) => setOperator(event.target.value === 'OPERATOR')}
          >
            <option value="OPERATOR">عامل معمل</option>
            <option value="ADMIN">مدير</option>
          </select>
        </label>
        <label>
          الاسم (اختياري)
          <input
            className={field}
            name="full_name"
            maxLength={120}
            autoComplete="off"
          />
        </label>
        {operator && (
          <PermissionFields value={permissions} onChange={setPermissions} />
        )}
        {error && (
          <p
            role="alert"
            className="text-rose-700 sm:col-span-2 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" className={primary}>
            {busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}
          </button>
          <button
            type="button"
            className="rounded-xl px-4 font-bold"
            onClick={() => setOpen(false)}
          >
            إلغاء
          </button>
        </div>
      </fieldset>
    </form>
  );
}
