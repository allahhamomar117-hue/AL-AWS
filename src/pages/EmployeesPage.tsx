import { formatNumber } from '../utils/format';
import { useEffect, useState, type FormEvent } from 'react';
import { FaEdit, FaPlus, FaTrashAlt, FaUserTie } from 'react-icons/fa';
import PrintLayout from '../components/print/PrintLayout';
import PrintButton from '../components/ui/PrintButton';
import { useTenant } from '../shared/contexts/tenantState';
import { SkeletonShimmer } from '../shared/components/PageSkeleton';
import {
  PAGE_CONTENT_CLASS,
  PAGE_PRIMARY_ACTION_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
  PageTabs,
} from '../shared/components/PageDesignSystem';
import FinancialAmountInput from '../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../shared/components/financialAmountUtils';
import { supabase } from '../utils/supabaseClient';
import { useLang } from '../shared/hooks/useLang';

type TransactionType =
  | 'salary'
  | 'advance'
  | 'repayment'
  | 'bonus'
  | 'deduction';

interface Employee {
  id: string;
  company_id: string;
  full_name: string;
  phone: string | null;
  base_salary: number;
  hire_date: string | null;
  is_active: boolean;
}

interface EmployeeTransaction {
  id: string;
  company_id: string;
  employee_id: string;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  note: string | null;
  created_at?: string;
}

interface EmployeeFormData {
  full_name: string;
  phone: string;
  base_salary: string;
  hire_date: string;
  is_active: boolean;
}

type EmployeeActionTab = 'salary' | 'debt' | 'history';
type DebtAction = 'advance' | 'repayment';

const EMPTY_EMPLOYEE_FORM: EmployeeFormData = {
  full_name: '',
  phone: '',
  base_salary: '',
  hire_date: '',
  is_active: true,
};

const transactionLabel = (type: TransactionType, arabic: boolean): string => {
  const labels: Record<TransactionType, [string, string]> = {
    salary: ['قبض راتب شهري', 'Monthly salary payment'],
    advance: [
      'سلفة / دين على الموظف (يزيد الرصيد المستحق عليه)',
      'Employee advance (increases amount owed)',
    ],
    repayment: [
      'تسديد من الدين / السلفة (ينقص من الرصيد المستحق)',
      'Advance repayment (reduces amount owed)',
    ],
    bonus: ['مكافأة مالية', 'Financial bonus'],
    deduction: ['خصم إداري', 'Administrative deduction'],
  };
  const [arabicLabel, englishLabel] = labels[type];
  return arabic ? arabicLabel : englishLabel;
};

const EMPLOYEE_COLUMNS =
  'id, company_id, full_name, phone, base_salary, hire_date, is_active';
const TRANSACTION_COLUMNS =
  'id, company_id, employee_id, type, amount, transaction_date, note, created_at';

const formatAmount = (amount: number, currencySymbol: string): string =>
  `${formatNumber(amount, 2)} ${currencySymbol}`;

const formatDate = (date: string, arabic: boolean): string => {
  if (!date) return arabic ? 'غير مسجل' : 'Not recorded';
  const parsedDate = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : new Intl.DateTimeFormat(arabic ? 'ar' : 'en-US', {
        dateStyle: 'medium',
      }).format(parsedDate);
};

const getEmployeeBalance = (
  employeeId: string,
  transactions: EmployeeTransaction[]
): number =>
  transactions.reduce((balance, transaction) => {
    if (transaction.employee_id !== employeeId) return balance;
    if (transaction.type === 'advance')
      return balance + Number(transaction.amount);
    if (transaction.type === 'repayment' || transaction.type === 'deduction') {
      return balance - Number(transaction.amount);
    }
    return balance;
  }, 0);

const EmployeesPage = () => {
  const { isArabic, tr } = useLang();
  const { companyId, isDemoGuest, isDemoInteractive, appSettings } =
    useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const transactionFinancialAmount = useFinancialAmount();
  const salaryAdditionFinancialAmount = useFinancialAmount();
  const salaryDeductionFinancialAmount = useFinancialAmount();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [transactions, setTransactions] = useState<EmployeeTransaction[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null
  );
  const [employeeForm, setEmployeeForm] =
    useState<EmployeeFormData>(EMPTY_EMPLOYEE_FORM);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(
    null
  );
  const [isEmployeeFormOpen, setIsEmployeeFormOpen] = useState(false);
  const [actionTab, setActionTab] = useState<EmployeeActionTab>('salary');
  const [debtAction, setDebtAction] = useState<DebtAction>('advance');
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [transactionNote, setTransactionNote] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<
    'all' | 'active' | 'inactive'
  >('active');
  const [loading, setLoading] = useState(true);
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [savingTransaction, setSavingTransaction] = useState(false);
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(
    null
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [receiptTransaction, setReceiptTransaction] =
    useState<EmployeeTransaction | null>(null);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setError('');
      const [employeeResult, transactionResult] = await Promise.all([
        supabase
          .from('employees')
          .select(EMPLOYEE_COLUMNS)
          .eq('company_id', companyId)
          .order('full_name'),
        supabase
          .from('employee_transactions')
          .select(TRANSACTION_COLUMNS)
          .eq('company_id', companyId)
          .order('transaction_date', { ascending: false }),
      ]);

      if (!active) return;
      if (employeeResult.error || transactionResult.error) {
        setError(
          employeeResult.error?.message ??
            transactionResult.error?.message ??
            isArabic
              ? 'تعذر تحميل بيانات الموظفين.'
              : 'Unable to load employee data.'
        );
        setLoading(false);
        return;
      }

      const loadedEmployees = (employeeResult.data ??
        []) as unknown as Employee[];
      const loadedTransactions = (transactionResult.data ??
        []) as unknown as EmployeeTransaction[];
      setEmployees(loadedEmployees);
      setTransactions(loadedTransactions);
      setSelectedEmployeeId((current) =>
        current && loadedEmployees.some((employee) => employee.id === current)
          ? current
          : null
      );
      setLoading(false);
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [companyId, isArabic]);

  const selectedEmployee = employees.find(
    (employee) => employee.id === selectedEmployeeId
  );
  const selectedTransactions = selectedEmployee
    ? transactions
        .filter(
          (transaction) => transaction.employee_id === selectedEmployee.id
        )
        .sort((left, right) =>
          right.transaction_date.localeCompare(left.transaction_date)
        )
    : [];
  const lastSalary = selectedTransactions.find(
    (transaction) => transaction.type === 'salary'
  );
  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentYear = new Date().getFullYear().toString();
  const salaryTransactions = selectedTransactions.filter(
    (transaction) =>
      transaction.type === 'salary' || transaction.type === 'bonus'
  );
  const salaryReceivedThisMonth = salaryTransactions
    .filter((transaction) =>
      transaction.transaction_date.startsWith(currentMonth)
    )
    .reduce((total, transaction) => total + Number(transaction.amount), 0);
  const salaryReceivedThisYear = salaryTransactions
    .filter((transaction) =>
      transaction.transaction_date.startsWith(currentYear)
    )
    .reduce((total, transaction) => total + Number(transaction.amount), 0);
  const totalSalaryReceived = salaryTransactions.reduce(
    (total, transaction) => total + Number(transaction.amount),
    0
  );
  const isSalaryPaidThisMonth = (employeeId: string): boolean =>
    transactions.some(
      (transaction) =>
        transaction.employee_id === employeeId &&
        transaction.type === 'salary' &&
        transaction.transaction_date.startsWith(currentMonth)
    );
  const filteredEmployees = employees.filter(
    (employee) =>
      employee.full_name
        .toLocaleLowerCase('ar')
        .includes(employeeSearch.trim().toLocaleLowerCase('ar')) &&
      (employeeStatusFilter === 'all' ||
        employee.is_active === (employeeStatusFilter === 'active'))
  );
  const selectedBalance = selectedEmployee
    ? Math.max(0, getEmployeeBalance(selectedEmployee.id, transactions))
    : 0;
  const salaryBaseAmount = Number(selectedEmployee?.base_salary ?? 0);
  const salaryAdditionAmount = salaryAdditionFinancialAmount.usdAmount ?? 0;
  const salaryDeductionAmount = salaryDeductionFinancialAmount.usdAmount ?? 0;
  const salaryNetAmount = Math.max(
    0,
    salaryBaseAmount + salaryAdditionAmount - salaryDeductionAmount
  );
  const startCreateEmployee = () => {
    setEmployeeForm({ ...EMPTY_EMPLOYEE_FORM });
    setEditingEmployeeId(null);
    setIsEmployeeFormOpen(true);
    setError('');
    setNotice('');
  };

  const startEditEmployee = (employee: Employee) => {
    setEmployeeForm({
      full_name: employee.full_name,
      phone: employee.phone ?? '',
      base_salary: String(employee.base_salary),
      hire_date: employee.hire_date ?? '',
      is_active: employee.is_active,
    });
    setEditingEmployeeId(employee.id);
    setIsEmployeeFormOpen(true);
    setError('');
    setNotice('');
  };

  const deleteEmployee = async (employee: Employee) => {
    if (
      (isDemoGuest && !isDemoInteractive) ||
      !window.confirm(
        tr(
          `هل أنت متأكد من حذف الموظف «${employee.full_name}»؟`,
          `Are you sure you want to delete employee "${employee.full_name}"?`
        )
      )
    )
      return;

    setDeletingEmployeeId(employee.id);
    setError('');
    setNotice('');
    try {
      const { error: deleteError } = await supabase
        .from('employees')
        .delete()
        .eq('id', employee.id)
        .eq('company_id', companyId);
      if (deleteError) throw new Error(deleteError.message);

      const remainingEmployees = employees.filter(
        (item) => item.id !== employee.id
      );
      setEmployees(remainingEmployees);
      setTransactions((current) =>
        current.filter((item) => item.employee_id !== employee.id)
      );
      if (selectedEmployeeId === employee.id) {
        setSelectedEmployeeId(null);
      }
      if (editingEmployeeId === employee.id) {
        setIsEmployeeFormOpen(false);
        setEditingEmployeeId(null);
      }
      setNotice(tr('تم حذف الموظف بنجاح.', 'Employee deleted.'));
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر حذف الموظف.', 'Unable to delete employee.')
      );
    } finally {
      setDeletingEmployeeId(null);
    }
  };

  const saveEmployee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) return;
    if (!employeeForm.full_name.trim()) {
      setError(tr('الاسم الكامل مطلوب.', 'Full name is required.'));
      return;
    }
    const salary = Number(employeeForm.base_salary || 0);
    if (!Number.isFinite(salary) || salary < 0) {
      setError(tr('أدخل راتباً شهرياً صحيحاً.', 'Enter a valid monthly salary.'));
      return;
    }

    setSavingEmployee(true);
    setError('');
    setNotice('');
    const payload = {
      company_id: companyId,
      full_name: employeeForm.full_name.trim(),
      phone: employeeForm.phone.trim() || null,
      base_salary: salary,
      hire_date: employeeForm.hire_date || null,
      is_active: employeeForm.is_active,
    };

    try {
      if (editingEmployeeId) {
        const { error: updateError } = await supabase
          .from('employees')
          .update(payload)
          .eq('id', editingEmployeeId)
          .eq('company_id', companyId);
        if (updateError) throw new Error(updateError.message);
        setEmployees((current) =>
          current.map((employee) =>
            employee.id === editingEmployeeId
              ? { ...employee, ...payload }
              : employee
          )
        );
        setNotice(tr('تم تحديث بيانات الموظف.', 'Employee details updated.'));
      } else {
        const { data, error: insertError } = await supabase
          .from('employees')
          .insert(payload)
          .select(EMPLOYEE_COLUMNS)
          .single();
        if (insertError) throw new Error(insertError.message);
        const createdEmployee = data as unknown as Employee;
        setEmployees((current) =>
          [...current, createdEmployee].sort((left, right) =>
            left.full_name.localeCompare(right.full_name, 'ar')
          )
        );
        setSelectedEmployeeId(createdEmployee.id);
        setNotice(tr('تمت إضافة الموظف.', 'Employee added.'));
      }
      setIsEmployeeFormOpen(false);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر حفظ بيانات الموظف.', 'Unable to save employee details.')
      );
    } finally {
      setSavingEmployee(false);
    }
  };

  const saveTransaction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ((isDemoGuest && !isDemoInteractive) || !selectedEmployee) return;
    const entries: Array<{
      type: TransactionType;
      amount: number;
      note: string | null;
    }> = [];

    if (actionTab === 'salary') {
      const baseSalary = Number(selectedEmployee.base_salary);
      const addition = salaryAdditionFinancialAmount.usdAmount ?? 0;
      const deduction = salaryDeductionFinancialAmount.usdAmount ?? 0;
      if (
        !Number.isFinite(baseSalary) ||
        baseSalary < 0 ||
        (Number(salaryAdditionFinancialAmount.amount) !== 0 &&
          salaryAdditionFinancialAmount.usdAmount === null) ||
        (Number(salaryDeductionFinancialAmount.amount) !== 0 &&
          salaryDeductionFinancialAmount.usdAmount === null) ||
        !Number.isFinite(addition) ||
        addition < 0 ||
        !Number.isFinite(deduction) ||
        deduction < 0 ||
        deduction > baseSalary + addition
      ) {
        setError(
          tr(
            'تحقق من الراتب والإضافة والخصم؛ الصافي لا يمكن أن يكون سالباً.',
            'Check the salary, addition, and deduction; net pay cannot be negative.'
          )
        );
        return;
      }
      const netAmount = baseSalary + addition - deduction;
      if (netAmount > 0) {
        entries.push({
          type: 'salary',
          amount: netAmount,
          note: tr('تم تسليم الراتب الشهري', 'Monthly salary paid'),
        });
      }
      if (entries.length === 0) {
        setError(
          tr(
            'أدخل راتباً أو إضافة أو خصماً لتسجيل حركة الشهر.',
            'Enter a salary, addition, or deduction to record this month.'
          )
        );
        return;
      }
    } else {
      const amount = transactionFinancialAmount.usdAmount;
      if (amount === null) {
        setError(tr('أدخل مبلغاً أكبر من صفر.', 'Enter an amount greater than zero.'));
        return;
      }
      if (debtAction === 'repayment' && amount > selectedBalance) {
        setError(
          tr(
            'مبلغ التسديد أكبر من رصيد السلفة المستحق.',
            'Repayment cannot exceed the outstanding advance balance.'
          )
        );
        return;
      }
      entries.push({
        type: debtAction,
        amount,
        note: transactionNote.trim() || null,
      });
    }

    setSavingTransaction(true);
    setError('');
    setNotice('');
    try {
      const { data, error: insertError } = await supabase
        .from('employee_transactions')
        .insert(
          entries.map((entry) => ({
            company_id: companyId,
            employee_id: selectedEmployee.id,
            type: entry.type,
            amount: entry.amount,
            usd_amount: entry.amount,
            transaction_date:
              actionTab === 'salary'
                ? new Date().toISOString().slice(0, 10)
                : transactionDate,
            note: entry.note,
          }))
        )
        .select(TRANSACTION_COLUMNS);
      if (insertError) throw new Error(insertError.message);

      const createdTransactions = (data ??
        []) as unknown as EmployeeTransaction[];
      setTransactions((current) => [...createdTransactions, ...current]);
      transactionFinancialAmount.setAmount('');
      transactionFinancialAmount.setCurrency('$');
      salaryAdditionFinancialAmount.setAmount('');
      salaryAdditionFinancialAmount.setCurrency('$');
      salaryDeductionFinancialAmount.setAmount('');
      salaryDeductionFinancialAmount.setCurrency('$');
      setTransactionNote('');
      setNotice(
        actionTab === 'salary'
          ? tr('تم تسجيل تسليم راتب الشهر وتحديث الرصيد.', 'Monthly salary payment recorded.')
          : tr('تم تسجيل الحركة المالية وتحديث الرصيد.', 'Financial transaction recorded.')
      );
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تسجيل الحركة المالية.', 'Unable to record the transaction.')
      );
    } finally {
      setSavingTransaction(false);
    }
  };

  const printEmployeeReceipt = (transaction: EmployeeTransaction) => {
    setReceiptTransaction(transaction);
  };

  return (
    <>
      <main className={PAGE_SHELL_CLASS}>
        <div className={PAGE_CONTENT_CLASS}>
          <PageActionBar
            title={
              selectedEmployee ? (
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeId(null)}
                  className="flex h-10 min-w-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span aria-hidden="true">←</span>
                  <span className="truncate">
                    {tr('العودة لقائمة الموظفين', 'Back to employees')}
                  </span>
                </button>
              ) : (
                <div className="hidden md:block">
                  <h1 className="text-2xl font-semibold text-primary-800">
                    {tr('الموظفون', 'Employees')}
                  </h1>
                </div>
              )
            }
            actions={
              <>
                {isDemoGuest && !isDemoInteractive && (
                  <span className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">
                    {tr('وضع المعاينة للقراءة فقط', 'Read-only preview')}
                  </span>
                )}
                {(!isDemoGuest || isDemoInteractive) && (
                  <button
                    type="button"
                    onClick={startCreateEmployee}
                    className={PAGE_PRIMARY_ACTION_CLASS}
                  >
                    <FaPlus />
                    {tr('إضافة موظف', 'Add employee')}
                  </button>
                )}
              </>
            }
          />

          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
            >
              {notice}
            </p>
          )}

          {isEmployeeFormOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget)
                  setIsEmployeeFormOpen(false);
              }}
            >
              <form
                onSubmit={saveEmployee}
                role="dialog"
                aria-modal="true"
                aria-labelledby="employee-form-title"
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
              >
                <h2
                  id="employee-form-title"
                  className="mb-5 text-lg font-semibold text-slate-800"
                >
                  {editingEmployeeId
                    ? tr('تعديل بيانات الموظف', 'Edit employee')
                    : tr('إضافة موظف جديد', 'Add employee')}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-bold text-slate-700">
                    {tr('الاسم الكامل', 'Full name')}
                    <input
                      required
                      value={employeeForm.full_name}
                      onChange={(event) =>
                        setEmployeeForm({
                          ...employeeForm,
                          full_name: event.target.value,
                        })
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-sm font-bold text-slate-700">
                    {tr('رقم الهاتف', 'Phone number')}
                    <input
                      value={employeeForm.phone}
                      onChange={(event) =>
                        setEmployeeForm({
                          ...employeeForm,
                          phone: event.target.value,
                        })
                      }
                      dir="ltr"
                      className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-sm font-bold text-slate-700">
                    {tr('الراتب الشهري الأساسي', 'Base monthly salary')}
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={employeeForm.base_salary}
                      onChange={(event) =>
                        setEmployeeForm({
                          ...employeeForm,
                          base_salary: event.target.value,
                        })
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-sm font-bold text-slate-700">
                    {tr('تاريخ التعيين', 'Hire date')}
                    <input
                      type="date"
                      value={employeeForm.hire_date}
                      onChange={(event) =>
                        setEmployeeForm({
                          ...employeeForm,
                          hire_date: event.target.value,
                        })
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                </div>
                <label className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={employeeForm.is_active}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        is_active: event.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-primary-600"
                  />
                  {tr('موظف نشط', 'Active employee')}
                </label>
                <div className="mt-5 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEmployeeFormOpen(false)}
                    className="h-10 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {tr('إلغاء', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingEmployee}
                    className="h-10 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                  >
                    {savingEmployee
                      ? tr('جارٍ الحفظ...', 'Saving...')
                      : tr('حفظ الموظف', 'Save employee')}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div>
            {!selectedEmployee && (
              <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-slate-800">
                    {tr('قائمة الموظفين', 'Employee list')}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {employees.length} {tr('موظف', 'employees')}
                  </span>
                </div>
                <div className="grid gap-2">
                  <label className="block text-xs font-bold text-slate-600">
                    {tr('بحث سريع', 'Quick search')}
                    <input
                      type="search"
                      value={employeeSearch}
                      onChange={(event) =>
                        setEmployeeSearch(event.target.value)
                      }
                      placeholder={tr('ابحث بالاسم', 'Search by name')}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal"
                    />
                  </label>
                  <div
                    role="group"
                    aria-label={tr('تصفية الموظفين حسب الحالة', 'Filter employees by status')}
                    className="flex gap-2"
                  >
                    {(
                      [
                        ['active', tr('النشطون', 'Active')],
                        ['inactive', tr('المؤرشفون', 'Archived')],
                      ] as const
                    ).map(([status, label]) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={employeeStatusFilter === status}
                        onClick={() => setEmployeeStatusFilter(status)}
                        className={`min-h-10 flex-1 rounded-full border px-4 text-sm font-bold transition-colors ${
                          employeeStatusFilter === status
                            ? 'border-[#0044AA] bg-[#0044AA] text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {loading ? (
                  <div
                    role="status"
                    aria-busy="true"
                    className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {Array.from({ length: 6 }, (_, index) => (
                      <SkeletonShimmer
                        key={index}
                        className="h-28 w-full rounded-xl border border-slate-200/80 bg-white/90 dark:border-slate-700 dark:bg-[#0D1B30]/90"
                      />
                    ))}
                  </div>
                ) : employees.length === 0 ? (
                  <div className="py-8 text-center">
                    <FaUserTie className="mx-auto mb-3 text-3xl text-slate-300" />
                    <p className="text-sm text-slate-500">
                      {tr('لا يوجد موظفون مسجلون بعد.', 'No employees registered yet.')}
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredEmployees.length === 0 && (
                      <p className="py-6 text-center text-sm text-slate-500">
                        {tr('لا توجد نتائج مطابقة للبحث.', 'No matching employees found.')}
                      </p>
                    )}
                    {filteredEmployees.map((employee) => {
                      const balance = Math.max(
                        0,
                        getEmployeeBalance(employee.id, transactions)
                      );
                      return (
                        <button
                          type="button"
                          key={employee.id}
                          onClick={() => setSelectedEmployeeId(employee.id)}
                          aria-label={employee.full_name}
                          className="interactive-card flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-start shadow-sm hover:border-primary-300"
                        >
                          <span className="min-w-0 truncate font-bold text-slate-800">
                            {employee.full_name}
                          </span>
                          <span className="flex shrink-0 flex-wrap justify-end gap-1">
                            <span
                              className={`rounded-full px-1.5 py-1 text-[10px] font-bold ${employee.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                            >
                              {employee.is_active
                                ? tr('نشط', 'Active')
                                : tr('موقوف', 'Inactive')}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-1 text-[10px] font-bold ${isSalaryPaidThisMonth(employee.id) ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}
                            >
                              {isSalaryPaidThisMonth(employee.id)
                                ? tr('الراتب ✓', 'Salary paid ✓')
                                : tr('الراتب', 'Salary')}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-1 text-[10px] font-bold ${balance > 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}
                            >
                              {balance > 0
                                ? `${tr('سلفة', 'Advance')} ${formatAmount(balance, currencySymbol)}`
                                : `${tr('السلفة', 'Advance')} 0`}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {selectedEmployee && (
              <section className="min-w-0 space-y-4">
                {!selectedEmployee ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center text-slate-500 shadow-sm">
                    {tr(
                      'اختر موظفاً لعرض التفاصيل والحركات المالية.',
                      'Select an employee to view details and transactions.'
                    )}
                  </div>
                ) : (
                  <>
                    <section className="grid grid-cols-3 gap-2">
                      {[
                        [tr('مقبوضات هذا الشهر', 'Paid this month'), salaryReceivedThisMonth],
                        [tr('مقبوضات هذه السنة', 'Paid this year'), salaryReceivedThisYear],
                        [tr('إجمالي المقبوضات منذ بدء العمل', 'Total paid since hiring'), totalSalaryReceived],
                      ].map(([label, amount]) => (
                        <article
                          key={label}
                          className="rounded-xl border border-[#0044AA]/15 bg-white p-3 shadow-sm"
                        >
                          <p className="text-xs font-medium leading-tight text-slate-500">
                            {label}
                          </p>
                          <p className="mt-2 wrap-break-word text-sm font-semibold tabular-nums text-brand sm:text-lg">
                            {formatAmount(Number(amount), currencySymbol)}
                          </p>
                        </article>
                      ))}
                    </section>
                    <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-lg font-semibold text-slate-900">
                              {selectedEmployee.full_name}
                            </h2>
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                selectedEmployee.is_active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {selectedEmployee.is_active
                                ? tr('نشط', 'Active')
                                : tr('موقوف', 'Inactive')}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-500">
                            {selectedEmployee.phone
                              ? ` · ${selectedEmployee.phone}`
                              : ''}
                          </p>
                          <p className="mt-2 text-xs text-slate-500">
                            {tr('تاريخ التعيين:', 'Hire date:')}{' '}
                            {formatDate(selectedEmployee.hire_date ?? '', isArabic)}
                          </p>
                        </div>
                        {(!isDemoGuest || isDemoInteractive) && (
                          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
                            <button
                              type="button"
                              onClick={() =>
                                startEditEmployee(selectedEmployee)
                              }
                              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-4 sm:text-sm"
                            >
                              <FaEdit /> {tr('تعديل البيانات', 'Edit details')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void deleteEmployee(selectedEmployee)
                              }
                              disabled={
                                deletingEmployeeId === selectedEmployee.id
                              }
                              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 px-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 sm:px-4 sm:text-sm"
                            >
                              <FaTrashAlt /> {tr('حذف الموظف', 'Delete employee')}
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="mt-5 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-4">
                          <p className="text-xs font-bold text-slate-500">
                            {tr('الراتب الشهري الأساسي', 'Base monthly salary')}
                          </p>
                          <p className="mt-2 font-semibold text-slate-900">
                            {formatAmount(
                              Number(selectedEmployee.base_salary),
                              currencySymbol
                            )}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-4">
                          <p className="text-xs font-bold text-slate-500">
                            {tr('آخر تاريخ قبض راتب', 'Last salary payment')}
                          </p>
                          <p className="mt-2 font-semibold text-slate-900">
                            {lastSalary
                              ? formatDate(lastSalary.transaction_date, isArabic)
                              : tr('لا يوجد قبض مسجل', 'No salary recorded')}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-4">
                          <p className="text-xs font-bold text-slate-500">
                            {tr('الرصيد المستحق على الموظف', 'Outstanding employee balance')}
                          </p>
                          <p
                            className={`mt-2 font-semibold ${
                              selectedBalance > 0
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {selectedBalance > 0
                              ? tr(
                                  `عليه دين بقيمة ${formatAmount(selectedBalance, currencySymbol)}`,
                                  `Owes ${formatAmount(selectedBalance, currencySymbol)}`
                                )
                              : tr('خالص', 'Settled')}
                          </p>
                        </div>
                      </div>
                    </article>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                      <div className="border-b border-slate-200 px-4 py-3">
                        <h2 className="font-semibold text-slate-800">
                          {tr('إجراءات سريعة', 'Quick actions')}
                        </h2>
                      </div>
                      <PageTabs
                        items={[
                          { id: 'salary', label: tr('تسليم راتب الشهر', 'Pay monthly salary') },
                          { id: 'debt', label: tr('سلفة / دين أو تسديد', 'Advance or repayment') },
                          { id: 'history', label: tr('البيانات والسجل', 'Details and history') },
                        ]}
                        activeId={actionTab}
                        onChange={(id) => {
                          setActionTab(id);
                          setError('');
                        }}
                        label={tr('إجراءات الموظف', 'Employee actions')}
                        className="m-3 sm:grid-cols-3"
                      />
                      {isDemoGuest && !isDemoInteractive ? (
                        <p className="p-4 text-sm text-slate-500">
                          {tr(
                            'إجراءات الرواتب والسلف متاحة في النسخة الكاملة.',
                            'Salary and advance actions are available in the full version.'
                          )}
                        </p>
                      ) : (
                        <form
                          onSubmit={saveTransaction}
                          className="space-y-4 p-4"
                        >
                          {actionTab === 'salary' ? (
                            <>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <FinancialAmountInput
                                    label={tr('إضافة / مكافأة', 'Addition / bonus')}
                                    amount={
                                      salaryAdditionFinancialAmount.amount
                                    }
                                    onAmountChange={
                                      salaryAdditionFinancialAmount.setAmount
                                    }
                                    currency={
                                      salaryAdditionFinancialAmount.currency
                                    }
                                    exchangeRate={
                                      salaryAdditionFinancialAmount.exchangeRate
                                    }
                                    onCurrencyChange={
                                      salaryAdditionFinancialAmount.setCurrency
                                    }
                                    onExchangeRateChange={
                                      salaryAdditionFinancialAmount.setExchangeRate
                                    }
                                    required={false}
                                    min="0"
                                    amountClassName="h-10"
                                  />
                                </div>
                                <div>
                                  <FinancialAmountInput
                                    label={tr('خصم إضافي', 'Additional deduction')}
                                    amount={
                                      salaryDeductionFinancialAmount.amount
                                    }
                                    onAmountChange={
                                      salaryDeductionFinancialAmount.setAmount
                                    }
                                    currency={
                                      salaryDeductionFinancialAmount.currency
                                    }
                                    exchangeRate={
                                      salaryDeductionFinancialAmount.exchangeRate
                                    }
                                    onCurrencyChange={
                                      salaryDeductionFinancialAmount.setCurrency
                                    }
                                    onExchangeRateChange={
                                      salaryDeductionFinancialAmount.setExchangeRate
                                    }
                                    required={false}
                                    min="0"
                                    amountClassName="h-10"
                                  />
                                </div>
                              </div>
                              <p className="text-xs text-slate-500">
                                {tr('تاريخ التسجيل:', 'Recorded on:')}{' '}
                                {formatDate(
                                  new Date().toISOString().slice(0, 10),
                                  isArabic
                                )}
                              </p>
                              <div className="rounded-xl border border-[#0044AA]/20 bg-blue-50/80 px-4 py-3 text-[#0044AA]">
                                <p className="text-sm font-bold">
                                  {tr(
                                    'صافي الراتب النهائي الواجب تسليمه للعامل',
                                    'Net salary payable to employee'
                                  )}
                                </p>
                                <p className="mt-1 text-2xl font-semibold tabular-nums">
                                  {formatAmount(
                                    salaryNetAmount,
                                    currencySymbol
                                  )}
                                </p>
                              </div>
                            </>
                          ) : actionTab === 'debt' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              <PageTabs
                                items={[
                                  { id: 'advance', label: tr('تسجيل سلفة جديدة', 'Record advance') },
                                  { id: 'repayment', label: tr('تسديد دفعة', 'Record repayment') },
                                ]}
                                activeId={debtAction}
                                onChange={setDebtAction}
                                label={tr('نوع حركة الدين', 'Debt transaction type')}
                                className="sm:col-span-2"
                              />
                              <FinancialAmountInput
                                label={
                                  debtAction === 'advance'
                                    ? tr('قيمة السلفة', 'Advance amount')
                                    : tr('مبلغ التسديد', 'Repayment amount')
                                }
                                amount={transactionFinancialAmount.amount}
                                onAmountChange={
                                  transactionFinancialAmount.setAmount
                                }
                                currency={transactionFinancialAmount.currency}
                                exchangeRate={
                                  transactionFinancialAmount.exchangeRate
                                }
                                onCurrencyChange={
                                  transactionFinancialAmount.setCurrency
                                }
                                onExchangeRateChange={
                                  transactionFinancialAmount.setExchangeRate
                                }
                                amountClassName="h-10"
                              />
                              <label className="text-sm font-bold text-slate-700">
                                {tr('التاريخ', 'Date')}
                                <input
                                  required
                                  type="date"
                                  value={transactionDate}
                                  onChange={(event) =>
                                    setTransactionDate(event.target.value)
                                  }
                                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                                />
                              </label>
                              <label className="text-sm font-bold text-slate-700 sm:col-span-2">
                                {tr('ملاحظة', 'Note')}
                                <input
                                  value={transactionNote}
                                  onChange={(event) =>
                                    setTransactionNote(event.target.value)
                                  }
                                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                                />
                              </label>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <p className="text-sm text-slate-600">
                                {tr(
                                  'عدّل بيانات الموظف وراتبه الثابت، وراجع سجل الرواتب والسلف أدناه.',
                                  'Edit employee details and base salary, or review salary and advance history below.'
                                )}
                              </p>
                              {(!isDemoGuest || isDemoInteractive) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startEditEmployee(selectedEmployee)
                                  }
                                  className="h-10 shrink-0 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
                                >
                                  {tr('تعديل البيانات والراتب الأساسي', 'Edit details and base salary')}
                                </button>
                              )}
                            </div>
                          )}
                          {actionTab !== 'history' && (
                            <div className="flex justify-end">
                              <button
                                type="submit"
                                disabled={
                                  savingTransaction ||
                                  (actionTab === 'debt' &&
                                    debtAction === 'repayment' &&
                                    selectedBalance <= 0)
                                }
                                className="h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388] disabled:opacity-50"
                              >
                                {savingTransaction
                                  ? tr('جارٍ التسجيل...', 'Recording...')
                                  : actionTab === 'salary'
                                    ? tr('تأكيد تسليم الراتب', 'Confirm salary payment')
                                    : debtAction === 'advance'
                                      ? tr('تسجيل السلفة', 'Record advance')
                                      : tr('تسجيل التسديد', 'Record repayment')}
                              </button>
                            </div>
                          )}
                        </form>
                      )}
                    </section>

                    {actionTab === 'history' && (
                      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <h2 className="text-lg font-semibold text-slate-800">
                            {tr('سجل الرواتب والحركات', 'Salary and transaction history')}
                          </h2>
                          <span className="text-xs text-slate-500">
                            {selectedTransactions.length} {tr('حركة', 'transactions')}
                          </span>
                        </div>
                        {selectedTransactions.length === 0 ? (
                          <p className="py-8 text-center text-sm text-slate-500">
                            {tr(
                              'لا توجد حركات مالية مسجلة لهذا الموظف.',
                              'No financial transactions recorded for this employee.'
                            )}
                          </p>
                        ) : (
                          <>
                            <div className="hidden overflow-x-auto md:block">
                              <table className="w-full text-start text-sm">
                                <thead>
                                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                                    <th className="px-3 py-3 font-bold">
                                      {tr('التاريخ', 'Date')}
                                    </th>
                                    <th className="px-3 py-3 font-bold">
                                      {tr('نوع الحركة', 'Transaction type')}
                                    </th>
                                    <th className="px-3 py-3 font-bold">
                                      {tr('المبلغ', 'Amount')}
                                    </th>
                                    <th className="px-3 py-3 font-bold">
                                      {tr('ملاحظة', 'Note')}
                                    </th>
                                    <th className="no-print px-3 py-3 font-bold">
                                      {tr('إيصال', 'Receipt')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {selectedTransactions.map((transaction) => (
                                    <tr
                                      key={transaction.id}
                                      className="border-b border-slate-100 last:border-0"
                                    >
                                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                                        {formatDate(
                                          transaction.transaction_date,
                                          isArabic
                                        )}
                                      </td>
                                      <td className="px-3 py-3 font-bold text-slate-800">
                                        {transactionLabel(transaction.type, isArabic)}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-3 font-bold text-slate-800">
                                        {formatAmount(
                                          Number(transaction.amount),
                                          currencySymbol
                                        )}
                                      </td>
                                      <td className="max-w-55 truncate px-3 py-3 text-slate-500">
                                        {transaction.note || '—'}
                                      </td>
                                      <td className="no-print px-3 py-3">
                                        {(transaction.type === 'salary' ||
                                          transaction.type === 'advance') && (
                                          <PrintButton
                                            onBeforePrint={() =>
                                              printEmployeeReceipt(transaction)
                                            }
                                          >
                                            {tr('طباعة إيصال', 'Print receipt')}
                                          </PrintButton>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div className="grid gap-2 md:hidden">
                              {selectedTransactions.map((transaction) => (
                                <article
                                  key={transaction.id}
                                  className="rounded-lg border border-slate-200 bg-white p-3"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="font-bold text-slate-800">
                                        {transactionLabel(transaction.type, isArabic)}
                                      </p>
                                      <p className="mt-1 text-xs text-slate-500">
                                        {formatDate(
                                          transaction.transaction_date,
                                          isArabic
                                        )}
                                      </p>
                                    </div>
                                    <p className="shrink-0 font-semibold text-slate-900">
                                      {formatAmount(
                                        Number(transaction.amount),
                                        currencySymbol
                                      )}
                                    </p>
                                  </div>
                                  {transaction.note && (
                                    <p className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-500">
                                      {transaction.note}
                                    </p>
                                  )}
                                  {(transaction.type === 'salary' ||
                                    transaction.type === 'advance') && (
                                    <PrintButton
                                      onBeforePrint={() =>
                                        printEmployeeReceipt(transaction)
                                      }
                                    >
                                      {tr('طباعة إيصال', 'Print receipt')}
                                    </PrintButton>
                                  )}
                                </article>
                              ))}
                            </div>
                          </>
                        )}
                      </section>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
      {receiptTransaction && selectedEmployee && (
        <PrintLayout
          title={
            receiptTransaction.type === 'salary'
              ? tr('إيصال راتب', 'Salary receipt')
              : tr('إيصال سلفة', 'Advance receipt')
          }
          documentNumber={receiptTransaction.id.slice(0, 8)}
          date={formatDate(receiptTransaction.transaction_date, isArabic)}
          notes={receiptTransaction.note}
          className="print-only"
          key={receiptTransaction.id}
        >
          <div className="grid grid-cols-2 gap-3 rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-4 text-sm">
            <p>
              <strong>{tr('اسم الموظف:', 'Employee:')}</strong> {selectedEmployee.full_name}
            </p>
            <p>
              <strong>{tr('رقم الهاتف:', 'Phone:')}</strong> {selectedEmployee.phone || '—'}
            </p>
            <p>
              <strong>{tr('نوع الحركة:', 'Transaction type:')}</strong>{' '}
              {transactionLabel(receiptTransaction.type, isArabic)}
            </p>
            <p>
              <strong>{tr('التاريخ:', 'Date:')}</strong>{' '}
              {formatDate(receiptTransaction.transaction_date, isArabic)}
            </p>
            <p className="col-span-2 border-t border-slate-200 pt-3 text-lg">
              <strong>{tr('المبلغ المستلم:', 'Amount paid:')}</strong>{' '}
              {formatAmount(Number(receiptTransaction.amount), currencySymbol)}
            </p>
          </div>
        </PrintLayout>
      )}
    </>
  );
};

export default EmployeesPage;
