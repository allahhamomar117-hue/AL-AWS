import { Boxes, Cog, Factory, LayoutDashboard, Wrench } from 'lucide-react';

export type Workspace = 'plastic' | 'cnc';

export function savedWorkspace(): Workspace {
  try {
    return localStorage.getItem('workspace') === 'cnc' ? 'cnc' : 'plastic';
  } catch {
    return 'plastic';
  }
}

export function rememberWorkspace(workspace: Workspace) {
  try {
    localStorage.setItem('workspace', workspace);
  } catch {
    // The URL still preserves the workspace when storage is disabled.
  }
}

export function cncTabs(english: boolean) {
  return [
    {
      key: 'dashboard',
      path: 'cnc',
      label: english ? 'CNC Dashboard' : 'لوحة القسم',
      Icon: LayoutDashboard,
    },
    {
      key: 'manufacturing',
      path: 'cnc/manufacturing',
      label: english ? 'Mold Manufacturing' : 'تصنيع القوالب',
      Icon: Factory,
    },
    {
      key: 'maintenance',
      path: 'cnc/maintenance',
      label: english ? 'Mold Maintenance' : 'صيانة القوالب',
      Icon: Wrench,
    },
    {
      key: 'machines',
      path: 'cnc/machines',
      label: english ? 'CNC Machines' : 'آلات الـ CNC والمعدات',
      Icon: Cog,
    },
    {
      key: 'tooling',
      path: 'cnc/tooling',
      label: english ? 'Tooling & Raw Steel' : 'مواد وأدوات القطع',
      Icon: Boxes,
    },
  ];
}
