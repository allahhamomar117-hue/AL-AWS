import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox, LuSearch } from 'react-icons/lu';
import InventoryMovementModal, {
  type InventoryMovementItem,
} from './InventoryMovementModal';
import AddProductModal from './AddProductModal';
import AddStockItemModal from './AddStockItemModal';

import {
  useGetMaterials,
  useGetDyes,
  useGetProducts,
  useAddProduct,
  useAddStockItem,
  usePatchInventory,
} from './useInventory';

import type { MaterialItem, DyeItem, CreateProductDto } from './useInventory';
import { DEFAULT_MAX_MATERIAL, DEFAULT_MAX_DYE } from './stockUtils';
import { useLang } from '../../shared/hooks/useLang';
import PageSkeleton from '../../shared/components/PageSkeleton';

type InventoryCategory = 'products' | 'materials' | 'dyes';
type MovementDirection = 'add' | 'withdraw';

interface MovementSelection {
  category: InventoryCategory;
  direction: MovementDirection;
}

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
  const updateProductMutation = usePatchInventory('products');
  const addProductMutation = useAddProduct();
  const addStockItemMutation = useAddStockItem();

  const [showProductModal, setShowProductModal] = useState(false);
  const [stockItemCategory, setStockItemCategory] = useState<
    'materials' | 'dyes'
  >('materials');
  const [showStockItemModal, setShowStockItemModal] = useState(false);
  const [movementSelection, setMovementSelection] =
    useState<MovementSelection | null>(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [activeTab, setActiveTab] = useState<InventoryCategory>('products');

  const handleStockMovement = async (
    itemId: string | number,
    amount: number
  ): Promise<string | null> => {
    if (!movementSelection) return 'تعذر تحديد نوع حركة المخزون.';
    const updateStock = (
      category: InventoryCategory,
      id: string | number,
      currentAmount: number
    ) => {
      const newAmount =
        movementSelection.direction === 'add'
          ? currentAmount + amount
          : currentAmount - amount;
      const mutation =
        category === 'materials'
          ? updateMaterialMutation
          : category === 'dyes'
            ? updateDyeMutation
            : updateProductMutation;
      return mutation.mutateAsync({ tableName: category, id, newAmount });
    };

    try {
      if (movementSelection.category === 'products') {
        const item = productsData.find(
          (product) => String(product.id) === String(itemId)
        );
        if (!item) return 'المنتج المحدد غير موجود.';
        await updateStock('products', item.id, item.stock);
      } else if (movementSelection.category === 'materials') {
        const item = materials.find(
          (material) => String(material.id) === String(itemId)
        );
        if (!item) return 'المادة المحددة غير موجودة.';
        await updateStock('materials', item.id, item.amount);
      } else {
        const item = dyesData.find((dye) => String(dye.id) === String(itemId));
        if (!item) return 'الصباغ المحدد غير موجود.';
        await updateStock('dyes', item.id, item.amount);
      }
      setMovementSelection(null);
      return null;
    } catch (caught: unknown) {
      return caught instanceof Error ? caught.message : 'تعذر تحديث المخزون.';
    }
  };

  const handleAddProduct = async (
    newItem: CreateProductDto
  ): Promise<string | null> => {
    try {
      await addProductMutation.mutateAsync(newItem);
      setShowProductModal(false);
      return null;
    } catch (caught: unknown) {
      return caught instanceof Error ? caught.message : 'تعذر إضافة المنتج.';
    }
  };

  const handleAddStockItem = (name: string, amount: number) => {
    addStockItemMutation.mutate(
      { tableName: stockItemCategory, name, amount },
      {
        onSuccess: () => setShowStockItemModal(false),
        onError: (error) => alert(error.message),
      }
    );
  };

  const openStockItemModal = (category: 'materials' | 'dyes') => {
    setStockItemCategory(category);
    setShowStockItemModal(true);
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
  const movementItems: InventoryMovementItem[] = !movementSelection
    ? []
    : movementSelection.category === 'products'
      ? productsData.map((item) => ({
          id: item.id,
          name: item.name,
          amount: item.stock,
          unit: t('inventory.pieces'),
        }))
      : (movementSelection.category === 'materials' ? materials : dyesData).map(
          (item) => ({
            id: item.id,
            name: item.name,
            amount: item.amount,
            unit: item.unit,
          })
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
        </div>

        <nav
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          role="tablist"
          aria-label={t('inventory.title')}
        >
          {(
            [
              ['products', t('inventory.products'), LuBox],
              ['materials', t('inventory.materials'), LuBox],
              ['dyes', t('inventory.dyes'), LuPaintbrush],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition ${activeTab === id ? 'border-primary-700 bg-primary-700 text-white dark:border-primaryLight dark:bg-primaryLight dark:text-primary' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'}`}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        <AddProductModal
          isOpen={showProductModal}
          isSaving={addProductMutation.isPending}
          onClose={() => setShowProductModal(false)}
          onSave={handleAddProduct}
        />
        <AddStockItemModal
          isOpen={showStockItemModal}
          category={stockItemCategory}
          isSaving={addStockItemMutation.isPending}
          onClose={() => setShowStockItemModal(false)}
          onSave={handleAddStockItem}
        />

        {movementSelection && (
          <InventoryMovementModal
            isOpen
            onClose={() => setMovementSelection(null)}
            onSave={handleStockMovement}
            isSaving={
              movementSelection.category === 'products'
                ? updateProductMutation.isPending
                : movementSelection.category === 'materials'
                  ? updateMaterialMutation.isPending
                  : updateDyeMutation.isPending
            }
            direction={movementSelection.direction}
            sectionLabel={t(`inventory.${movementSelection.category}`)}
            items={movementItems}
          />
        )}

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

        <div className="grid gap-2">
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
        </div>

        <div className="space-y-6">
          {activeTab === 'materials' && (
            <MaterialSection
              title={t('inventory.materials')}
              data={visibleMaterials}
              icon={LuBox}
              defaultMaxStock={DEFAULT_MAX_MATERIAL}
              createLabel={t('inventory.add_stock_modal.add_material_button')}
              onCreate={() => openStockItemModal('materials')}
              addLabel={t('inventory.movement.receive_button')}
              withdrawLabel={t('inventory.movement.withdraw_button')}
              onAdd={() =>
                setMovementSelection({
                  category: 'materials',
                  direction: 'add',
                })
              }
              onWithdraw={() =>
                setMovementSelection({
                  category: 'materials',
                  direction: 'withdraw',
                })
              }
              queryKeyToInvalidate="materials"
              tableName="materials"
            />
          )}

          {activeTab === 'dyes' && (
            <MaterialSection
              title={t('inventory.dyes')}
              data={visibleDyes}
              icon={LuPaintbrush}
              defaultMaxStock={DEFAULT_MAX_DYE}
              createLabel={t('inventory.add_stock_modal.add_dye_button')}
              onCreate={() => openStockItemModal('dyes')}
              addLabel={t('inventory.movement.receive_button')}
              withdrawLabel={t('inventory.movement.withdraw_button')}
              onAdd={() =>
                setMovementSelection({ category: 'dyes', direction: 'add' })
              }
              onWithdraw={() =>
                setMovementSelection({
                  category: 'dyes',
                  direction: 'withdraw',
                })
              }
              queryKeyToInvalidate="dyes"
              tableName="dyes"
            />
          )}

          {activeTab === 'products' && (
            <ProductSection
              title={t('inventory.products')}
              data={visibleProducts}
              addLabel={t('inventory.add_product')}
              onAdd={() => setShowProductModal(true)}
              receiveLabel={t('inventory.movement.receive_button')}
              withdrawLabel={t('inventory.movement.withdraw_button')}
              onReceive={() =>
                setMovementSelection({ category: 'products', direction: 'add' })
              }
              onWithdraw={() =>
                setMovementSelection({
                  category: 'products',
                  direction: 'withdraw',
                })
              }
              onRefresh={handleRefreshProducts} // <--- تمرير دالة التحديث هنا
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Inventory;
