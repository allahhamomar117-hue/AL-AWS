import { createClient } from 'npm:@supabase/supabase-js@2.107.0';

import { validPermissions } from '../_shared/permissions.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return fail(405, 'طريقة الطلب غير مدعومة.');

  const token = request.headers
    .get('Authorization')
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return fail(401, 'يرجى تسجيل الدخول.');

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = { persistSession: false, autoRefreshToken: false };
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const {
      data: { user },
      error: authError,
    } = await caller.auth.getUser(token);
    if (authError || !user)
      return fail(401, 'جلسة غير صالحة. سجّل الدخول مجدداً.');

    const [roleResult, companyResult] = await Promise.all([
      caller.rpc('get_my_role'),
      caller.rpc('get_my_company_id'),
    ]);
    const companyId = companyResult.data;
    if (roleResult.error || companyResult.error)
      return fail(500, 'تعذر التحقق من الصلاحيات.');
    if (roleResult.data !== 'ADMIN' || !companyId)
      return fail(403, 'هذه العملية لمدير الشركة فقط.');

    const { data: membership, error: lookupError } = await caller
      .from('company_users')
      .select('id, companies!inner(id)')
      .eq('user_id', user.id)
      .eq('company_id', companyId)
      .eq('role', 'ADMIN')
      .eq('is_active', true)
      .eq('companies.is_active', true)
      .eq('companies.is_demo', false)
      .maybeSingle();
    if (lookupError) return fail(500, 'تعذر التحقق من الشركة.');
    if (!membership) return fail(403, 'يلزم مدير نشط لشركة نشطة وغير تجريبية.');

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return fail(400, 'طلب غير صالح.');
    const {
      email: rawEmail,
      password,
      role,
      permissions,
      full_name,
      company_id,
    } = body as Record<string, unknown>;
    if (permissions !== undefined && !validPermissions(permissions))
      return fail(400, 'قائمة الصلاحيات غير صالحة.');
    if (company_id !== undefined && company_id !== companyId)
      return fail(403, 'الشركة لا تطابق الجلسة الحالية.');
    const email =
      typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(400, 'أدخل بريداً إلكترونياً صحيحاً.');
    }
    if (typeof password !== 'string' || [...password].length < 6) {
      return fail(400, 'يجب ألا تقل كلمة المرور عن 6 أحرف.');
    }
    if (role !== 'ADMIN' && role !== 'OPERATOR')
      return fail(400, 'الصلاحية غير مسموحة.');
    if (
      full_name != null &&
      (typeof full_name !== 'string' || full_name.length > 120)
    ) {
      return fail(400, 'أدخل اسماً لا يتجاوز 120 حرفاً.');
    }

    const supabaseAdmin = createClient(
      url,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth }
    );
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      if (
        error?.code === 'email_exists' ||
        error?.code === 'user_already_exists'
      ) {
        return fail(409, 'البريد الإلكتروني مستخدم مسبقاً.');
      }
      if (error?.code === 'weak_password')
        return fail(400, 'اختر كلمة مرور أقوى.');
      if (error?.code === 'email_address_invalid')
        return fail(400, 'البريد الإلكتروني غير صالح.');
      return fail(502, 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مجدداً.');
    }

    // Keep the membership write subject to the caller's current RLS permissions.
    const { data: member, error: insertError } = await caller
      .from('company_users')
      .insert({
        user_id: data.user.id,
        company_id: companyId,
        email,
        role,
        ...(role === 'OPERATOR' && permissions !== undefined
          ? { permissions }
          : {}),
        full_name: full_name?.trim() || email.split('@')[0],
        is_active: true,
      })
      .select(
        'id, user_id, company_id, role, full_name, email, is_active, permissions'
      )
      .single();
    if (insertError || !member) {
      const { error: cleanupError } = await supabaseAdmin.auth.admin.deleteUser(
        data.user.id
      );
      if (cleanupError) {
        console.error('Membership cleanup failed for user', data.user.id);
        return fail(
          500,
          'تعذر ربط الحساب وإلغاء إنشائه. تواصل مع مسؤول النظام.'
        );
      }
      return fail(500, 'تعذر ربط الحساب بالشركة. تم إلغاء إنشاء الحساب.');
    }
    return Response.json({ member }, { status: 201, headers });
  } catch {
    return fail(
      500,
      'حدث خطأ أثناء إنشاء الحساب. تحقق من قائمة الموظفين قبل إعادة المحاولة.'
    );
  }
});
