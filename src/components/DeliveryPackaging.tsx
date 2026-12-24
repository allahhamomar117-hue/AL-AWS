import { group, newItem, totals, type Item, type Packaging } from './packagingTotals';

const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal';
const action = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-primary-700';

function summary(items: Item[]) {
  const { kg, pieces } = totals(items);
  return kg + ' كغ' + (pieces ? ' · ' + pieces + ' قطعة' : '');
}

export function PackagingEditor({ value, change, linked }: {
  value: Packaging;
  change: (next: Packaging) => void;
  linked: boolean;
}) {
  const { items } = value;
  const replace = (next: Item[]) => change({ ...value, items: next });
  return (
    <div className="col-span-full space-y-3 text-xs font-bold text-slate-700">
      {items.map((item, index) => {
        const update = (patch: Partial<Item>) =>
          replace(items.map((entry, i) => i === index ? { ...entry, ...patch } : entry));
        return (
          <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <legend>البند {index + 1}</legend>
            <div className="flex flex-wrap items-end gap-3">
              <label className="grow">اسم الصنف
                <input required pattern=".*\S.*" className={field} value={item.name}
                  onChange={e => update({ name: e.target.value })} />
              </label>
              <label>طريقة الإدخال
                <select className={field} value={item.bags ? 'bags' : 'total'}
                  onChange={e => update({ bags: e.target.value === 'bags', groups: [group(e.target.value === 'bags' ? '1' : '')] })}>
                  <option value="total">إجمالي مباشر</option>
                  <option value="bags">بالأكياس</option>
                </select>
              </label>
              {index > 0 && <button type="button" className="p-2 text-red-700"
                onClick={() => replace(items.filter((_, i) => i !== index))}>حذف البند</button>}
            </div>
            {item.groups.map((row, j) => {
              const edit = (patch: Partial<typeof row>) => update({
                groups: item.groups.map((g, i) => i === j ? { ...g, ...patch } : g),
              });
              return (
                <div key={j} className="grid items-end gap-2 border-t border-slate-200 pt-3 sm:grid-cols-3">
                  <label>{item.bags ? (j ? 'عدد الأكياس' : 'عدد الأكياس القياسية') : 'عدد الأكياس (اختياري)'}
                    <input className={field} type="number" min="1" required={item.bags}
                      value={row.count} onChange={e => edit({ count: e.target.value })} />
                  </label>
                  <label>{item.bags ? 'وزن الكيس (كغ)' : 'إجمالي الوزن (كغ)'}
                    <input className={field} type="number" required min="0.001" step="0.001"
                      value={row.kg} onChange={e => edit({ kg: e.target.value })} />
                  </label>
                  <label>{item.bags ? 'القطع لكل كيس' : 'إجمالي القطع'} (اختياري)
                    <input className={field} type="number" min="1"
                      value={row.pieces} onChange={e => edit({ pieces: e.target.value })} />
                  </label>
                  {j > 0 && <>
                    <label className="sm:col-span-2">وصف (اختياري)
                      <input className={field} maxLength={120} value={row.description}
                        onChange={e => edit({ description: e.target.value })} />
                    </label>
                    <button className="p-2 text-red-700" type="button"
                      onClick={() => update({ groups: item.groups.filter((_, i) => i !== j) })}>حذف السطر</button>
                  </>}
                </div>
              );
            })}
            {item.bags && <button className={action} type="button"
              onClick={() => update({ groups: [...item.groups, group()] })}>+ إضافة كيس بوزن مختلف</button>}
            <p>إجمالي البند · {summary([item])}</p>
          </fieldset>
        );
      })}
      {!linked && <button type="button" className={action}
        onClick={() => replace([...items, newItem()])}>+ إضافة صنف</button>}
      <label className="block">ملاحظة الإشعار (لا تؤثر في الإجمالي)
        <input className={field} value={value.note} maxLength={300}
          onChange={e => change({ ...value, note: e.target.value })} />
      </label>
      <output className="block rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
        إجمالي الإشعار · {summary(items)} — تُجمع القطع المدخلة فقط
      </output>
    </div>
  );
}

export function PackagingRows({ details }: { details: Packaging }) {
  return <>
    {details.items.map((item, i) => {
      const total = totals([item]);
      return <tr key={i} className="break-inside-avoid border-b border-slate-200">
        <td className="p-2">{i + 1}</td>
        <td className="p-2 text-right"><strong>{item.name}</strong></td>
        <td className="p-2 text-right">
          {item.groups.map((g, j) => (
            <div key={j} className="text-xs">
              {j > 0 && (g.description || 'كيس إضافي') + ' · '}
              {item.bags ? <>
                {g.count} كيس × {g.kg} كغ = {totals([{ ...item, groups: [g] }]).kg} كغ
                {g.pieces && <> ({g.pieces} قطعة/كيس، المجموع {Number(g.count) * Number(g.pieces)} قطعة)</>}
              </> : g.count && g.count + ' كيس'}
            </div>
          ))}
        </td>
        <td className="p-2">{total.pieces || '—'}</td>
        <td className="p-2">{total.kg}</td>
      </tr>;
    })}
    {details.note && <tr><td colSpan={5} className="p-2 text-right">ملاحظة · {details.note}</td></tr>}
  </>;
}
