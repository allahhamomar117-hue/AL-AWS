import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox, LuSearch } from 'react-icons/lu';
import AddProductModal from './AddProductModal';
import AddStockItemModal from './AddStockItemModal';
import CustomerCustodyPage from '../CustomerCustodyPage';

import {
  useGetMaterials,
  useGetDyes,
  useGetProducts,
  useAddProduct,
  useAddStockItem,
} from './useInventory';

import type { MaterialItem, DyeItem, CreateProductDto } from './useInventory';
import { DEFAULT_MAX_MATERIAL, DEFAULT_MAX_DYE } from './stockUtils';
import { useLang } from '../../shared/hooks/useLang';
import PageSkeleton from '../../shared/components/PageSkeleton';

type InventoryCategory = 'products' | 'materials' | 'dyes' | 'customer-custody';
const Inventory: React.FC = () => {
  const navigate = useNavigate();
  const { t, lang } = useLang();

  const { data: materials = [], isLoading: loadingMaterials } =
    useGetMaterials();
  const { data: dyesData = [], isLoading: loadingDyes } = useGetDyes();
  const { data: productsData = [], isLoading: loadingProducts } =
    useGetProducts();

  // أول تحميل للصفحة: ننتظر الاستعلامات الثلاثة قبل عرض المحتوى
  const isInitialLoading = loadingMaterials || loadingDyes || loadingProducts;

  const addProductMutation = useAddProduct();
  const addStockItemMutation = useAddStockItem();

  const [showProductModal, setShowProductModal] = useState(false);
  const [stockItemCategory, setStockItemCategory] = useState<
    'materials' | 'dyes'
  >('materials');
  const [showStockItemModal, setShowStockItemModal] = useState(false);
  const [inventorySearch, setInventorySearch] = useState('');
  const [activeTab, setActiveTab] = useState<InventoryCategory>('products');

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

  const handleAddStockItem = (name: string, amount: number, color?: string) => {
    addStockItemMutation.mutate(
      { tableName: stockItemCategory, name, amount, color },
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
    <>
      <div className="min-h-screen bg-transparent p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          {/* العناوين والترويسة */}
          <div className="flex items-center justify-between gap-3">
            <div className="hidden md:block">
              <h1 className="ui-page-title">{t('inventory.title')}</h1>
              <p className="mt-1 hidden text-sm text-slate-500 sm:block">
                {t('inventory.subtitle')}
              </p>
            </div>
          </div>

          <nav
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            role="tablist"
            aria-label={t('inventory.title')}
          >
            {(
              [
                ['products', t('inventory.products'), LuBox],
                ['materials', t('inventory.materials'), LuBox],
                ['dyes', t('inventory.dyes'), LuPaintbrush],
                ['customer-custody', 'مواد الغير (أمانات الزبائن)', LuBox],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`flex min-h-10 items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-xs font-bold transition sm:gap-2 sm:px-3 sm:text-sm ${activeTab === id ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'}`}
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
            key={showStockItemModal ? stockItemCategory : 'closed'}
            isOpen={showStockItemModal}
            category={stockItemCategory}
            isSaving={addStockItemMutation.isPending}
            onClose={() => setShowStockItemModal(false)}
            onSave={handleAddStockItem}
          />

          <div className="grid gap-2">
            <label className="relative block">
              <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
              <input
                type="search"
                value={inventorySearch}
                onChange={(event) => setInventorySearch(event.target.value)}
                placeholder="ابحث عن صنف في المستودع"
                className="ui-input ps-10 pe-3 text-slate-800"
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
                onOpenItem={(id) =>
                  navigate(`/${lang}/inventory/materials/${id}`)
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
                onOpenItem={(id) => navigate(`/${lang}/inventory/dyes/${id}`)}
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
                onOpenProduct={(product) =>
                  navigate(`/${lang}/inventory/products/${product.id}`)
                }
              />
            )}

            {activeTab === 'customer-custody' && (
              <CustomerCustodyPage custodyOnly />
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Inventory;
