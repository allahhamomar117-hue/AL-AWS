import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox, LuSearch, LuPlus } from 'react-icons/lu';
import AddMaterialModal from './AddMaterialModal';
import AddDyeModal from './AddDyeModal';
import AddProductModal from './AddProductModal';

import {
  useGetMaterials,
  useGetDyes,
  useGetProducts,
  useAddProduct,
  usePatchInventory,
} from './useInventory';

import type { MaterialItem, DyeItem, CreateProductDto } from './useInventory';
import { DEFAULT_MAX_MATERIAL, DEFAULT_MAX_DYE } from './stockUtils';
import { useLang } from '../../shared/hooks/useLang';
import PageSkeleton from '../../shared/components/PageSkeleton';

const Inventory: React.FC = () => {
  const queryClient = useQueryClient();
  const { t } = useLang();

  const { data: materials = [], isLoading: loadingMaterials } =
    useGetMaterials();
  const { data: dyesData = [], isLoading: loadingDyes } = useGetDyes();
  const { data: productsData = [], isLoading: loadingProducts } =
    useGetProducts();

  // أول تحميل للصفحة: ننتظر الاستعلامات الثلاثة قبل عرض المحتوى
  const isInitialLoading = loadingMaterials || loadingDyes || loadingProducts;

  const updateMaterialMutation = usePatchInventory('materials');
  const updateDyeMutation = usePatchInventory('dyes');
  const addProductMutation = useAddProduct();

  const [showModal, setShowModal] = useState(false);
  const [showDyeModal, setShowDyeModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState<
    'all' | 'materials' | 'dyes' | 'products'
  >('all');

  const handleMaterialWithdraw = (withdrawnItem: {
    name: string;
    amount: number;
  }) => {
    const targetItem = materials.find(
      (item: MaterialItem) => item.name === withdrawnItem.name
    );
    if (!targetItem) return;

    updateMaterialMutation.mutate(
      {
        tableName: 'materials',
        id: targetItem.id,
        newAmount: targetItem.amount - withdrawnItem.amount,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['materials'] });
          setShowModal(false);
        },
      }
    );
  };

  const handleDyeWithdraw = (withdrawnDye: {
    name: string;
    amount: number;
  }) => {
    const targetDye = dyesData.find(
      (item: DyeItem) => item.name === withdrawnDye.name
    );
    if (!targetDye) return;

    updateDyeMutation.mutate(
      {
        tableName: 'dyes',
        id: targetDye.id,
        newAmount: targetDye.amount - withdrawnDye.amount,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['dyes'] });
          setShowDyeModal(false);
        },
      }
    );
  };

  const handleAddProduct = (newItem: CreateProductDto) => {
    addProductMutation.mutate(newItem, {
      onSuccess: () => setShowProductModal(false),
    });
  };

  // +++ الدالة الجديدة لتحديث المنتجات +++
  const handleRefreshProducts = () => {
    // نفترض أن الـ queryKey المستخدم في useGetProducts هو ['products']
    // إذا كان مختلفاً في ملف useInventory.ts، قم بتعديله هنا
    queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const query = inventorySearch.trim().toLocaleLowerCase();
  const visibleMaterials = materials.filter((item: MaterialItem) =>
    item.name.toLocaleLowerCase().includes(query)
  );
  const visibleDyes = dyesData.filter((item: DyeItem) =>
    item.name.toLocaleLowerCase().includes(query)
  );
  const visibleProducts = productsData.filter((item) =>
    item.name.toLocaleLowerCase().includes(query)
  );

  if (isInitialLoading) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* العناوين والترويسة */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900">
              {t('inventory.title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('inventory.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              <LuBox /> {t('inventory.withdraw_materials')}
            </button>
            <button
              type="button"
              onClick={() => setShowDyeModal(true)}
              className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              <LuPaintbrush /> {t('inventory.withdraw_dyes')}
            </button>
            <button
              type="button"
              onClick={() => setShowProductModal(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-3 text-sm font-bold text-white hover:bg-primary-700"
            >
              <LuPlus /> {t('inventory.add_product')}
            </button>
          </div>
        </div>

        {/* الموديلات */}
        <AddMaterialModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          availableMaterials={materials}
          onSave={handleMaterialWithdraw}
        />

        <AddDyeModal
          isOpen={showDyeModal}
          onClose={() => setShowDyeModal(false)}
          availableDyes={dyesData}
          onSave={handleDyeWithdraw}
        />

        <AddProductModal
          isOpen={showProductModal}
          onClose={() => setShowProductModal(false)}
          onSave={handleAddProduct}
        />

        <section className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.materials')}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {materials.length}
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.dyes')}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {dyesData.length}
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.products')}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {productsData.length}
            </p>
          </article>
        </section>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="relative block">
            <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
            <input
              type="search"
              value={inventorySearch}
              onChange={(event) => setInventorySearch(event.target.value)}
              placeholder="ابحث عن صنف في المستودع"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white ps-10 pe-3 text-sm text-slate-800 outline-none focus:border-primary-500"
            />
          </label>
          <select
            aria-label="تصفية أقسام المستودع"
            value={inventoryFilter}
            onChange={(event) =>
              setInventoryFilter(event.target.value as typeof inventoryFilter)
            }
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="all">كل الأقسام</option>
            <option value="materials">{t('inventory.materials')}</option>
            <option value="dyes">{t('inventory.dyes')}</option>
            <option value="products">{t('inventory.products')}</option>
          </select>
        </div>

        {/* الأقسام */}
        <div className="space-y-6">
          {(inventoryFilter === 'all' || inventoryFilter === 'materials') && (
            <MaterialSection
              title={t('inventory.materials')}
              data={visibleMaterials}
              icon={LuBox}
              defaultMaxStock={DEFAULT_MAX_MATERIAL}
              addLabel={t('inventory.withdraw_materials')}
              isWithdraw={true}
              onAdd={() => setShowModal(true)}
              queryKeyToInvalidate="materials"
              tableName="materials"
            />
          )}

          {(inventoryFilter === 'all' || inventoryFilter === 'dyes') && (
            <MaterialSection
              title={t('inventory.dyes')}
              data={visibleDyes}
              icon={LuPaintbrush}
              defaultMaxStock={DEFAULT_MAX_DYE}
              addLabel={t('inventory.withdraw_dyes')}
              isWithdraw={true}
              onAdd={() => setShowDyeModal(true)}
              queryKeyToInvalidate="dyes"
              tableName="dyes"
            />
          )}

          {(inventoryFilter === 'all' || inventoryFilter === 'products') && (
            <ProductSection
              title={t('inventory.products')}
              data={visibleProducts}
              addLabel={t('inventory.add_product')}
              onAdd={() => setShowProductModal(true)}
              onRefresh={handleRefreshProducts} // <--- تمرير دالة التحديث هنا
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Inventory;
