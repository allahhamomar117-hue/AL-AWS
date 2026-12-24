import { ChevronDown, Cog, Factory } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLang } from './hooks/useLang';
import { rememberWorkspace, type Workspace } from './workspace';

export default function WorkspaceSwitcher({
  workspace,
}: {
  workspace: Workspace;
}) {
  const { isArabic, dir, routePrefix } = useLang();
  const navigate = useNavigate();
  const cnc = workspace === 'cnc';
  const Icon = cnc ? Cog : Factory;
  const plasticLabel = isArabic
    ? 'مصنع البلاستيك والإنتاج'
    : 'Plastics & Production';
  const cncLabel = isArabic ? 'قسم القوالب والـ CNC' : 'Molds & CNC';

  return (
    <label
      dir={dir}
      className="relative flex h-9 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2 text-xs font-bold text-blue-800 focus-within:ring-2 focus-within:ring-blue-500 md:h-11 md:gap-2 md:px-3 md:text-sm dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200"
    >
      <Icon aria-hidden size={17} className="hidden sm:block" />
      <span aria-hidden className="sm:hidden">
        {cnc ? 'CNC' : isArabic ? 'البلاستيك' : 'Plastics'}
      </span>
      <span aria-hidden className="hidden sm:inline">
        {cnc ? cncLabel : plasticLabel}
      </span>
      <ChevronDown aria-hidden size={14} />
      <select
        aria-label={isArabic ? 'تبديل القسم' : 'Switch workspace'}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={workspace}
        onChange={({ target }) => {
          const next = target.value === 'cnc' ? 'cnc' : 'plastic';
          rememberWorkspace(next);
          navigate(next === 'cnc' ? routePrefix + '/cnc' : routePrefix);
        }}
      >
        <option value="plastic">{plasticLabel}</option>
        <option value="cnc">{cncLabel}</option>
      </select>
    </label>
  );
}
