import React, { useState } from 'react';
import ProductSection from './ProductSection';
import MaterialSection from './MaterialSection';
import AddProductModal from './AddProductModal';
import AddMaterialModal from './AddMaterialModal';
import AddDyeModal from './AddDyeModal';
import { useInventory } from './useInventory';
import { useTenant } from '../../shared/contexts/TenantContext';
import { useLang } from '../../shared/hooks/useLang';
import { LuSearch, LuPlus } from 'react-icons/lu';

export default function InventoryPage() {
  const { companyId } = useTenant();
  const { t } = useLang();
  const { productsData, materialsData, dyesData, loading, refreshData } =
    useInventory(companyId);

  const [activeTab, setActiveTab] = useState<'products' | 'materials' | 'dyes'>(
    'products'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isAddMaterialOpen, setIsAddMaterialOpen] = useState(false);
  const [isAddDyeOpen, setIsAddDyeOpen] = useState(false);

  const visibleProducts = productsData.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const visibleMaterials = materialsData.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const visibleDyes = dyesData.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500">
        جاري تحميل المخزون...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 font-cairo sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-black text-slate-900">
          {t('nav.inventory') || 'إدارة المخزون والمستودعات'}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'products' && (
            <button
              onClick={() => setIsAddProductOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700"
            >
              <LuPlus size={16} /> إضافة منتج جديد
            </button>
          )}
          {activeTab === 'materials' && (
            <button
              onClick={() => setIsAddMaterialOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700"
            >
              <LuPlus size={16} /> إضافة مادة خام جديدة
            </button>
          )}
          {activeTab === 'dyes' && (
            <button
              onClick={() => setIsAddDyeOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700"
            >
              <LuPlus size={16} /> إضافة صبغة جديدة
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 rounded-xl bg-slate-200 p-1">
          <button
            onClick={() => setActiveTab('products')}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
              activeTab === 'products'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            المنتجات الجاهزة ({productsData.length})
          </button>
          <button
            onClick={() => setActiveTab('materials')}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
              activeTab === 'materials'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            المواد الخام ({materialsData.length})
          </button>
          <button
            onClick={() => setActiveTab('dyes')}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
              activeTab === 'dyes'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الصبغات ({dyesData.length})
          </button>
        </div>

        <div className="relative min-w-64">
          <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المخزون..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white ps-10 pe-3 text-sm text-slate-800 outline-none focus:border-primary-500"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {activeTab === 'products' && (
          <ProductSection
            title="قائمة المنتجات"
            data={visibleProducts}
            addLabel="إضافة منتج"
            onAdd={() => setIsAddProductOpen(true)}
            onRefresh={refreshData}
          />
        )}
        {activeTab === 'materials' && (
          <MaterialSection
            title="المواد الخام"
            data={visibleMaterials}
            maxMaterial={100}
            addLabel="إضافة مادة"
            onAdd={() => setIsAddMaterialOpen(true)}
            onRefresh={refreshData}
          />
        )}
        {activeTab === 'dyes' && (
          <MaterialSection
            title="الصبغات"
            data={visibleDyes}
            maxMaterial={100}
            addLabel="إضافة صبغة"
            onAdd={() => setIsAddDyeOpen(true)}
            onRefresh={refreshData}
          />
        )}
      </div>

      <AddProductModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        onSuccess={refreshData}
      />
      <AddMaterialModal
        isOpen={isAddMaterialOpen}
        onClose={() => setIsAddMaterialOpen(false)}
        onSuccess={refreshData}
      />
      <AddDyeModal
        isOpen={isAddDyeOpen}
        onClose={() => setIsAddDyeOpen(false)}
        onSuccess={refreshData}
      />
    </div>
  );
}
