import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox, LuPlus, LuSearch } from 'react-icons/lu';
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
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import {
  PAGE_CONTENT_CLASS,
  PAGE_PRIMARY_ACTION_CLASS,
  PAGE_SEARCH_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
  PageTabs,
} from '../../shared/components/PageDesignSystem';

type InventoryCategory = 'products' | 'materials' | 'dyes' | 'customer-custody';
const Inventory: React.FC = () => {
  const navigate = useNavigate();
  const { t, routePrefix, tr } = useLang();

  const {
    data: materials = [],
    isError: errorMaterials,
    isLoading: loadingMaterials,
  } = useGetMaterials();
  const {
    data: dyesData = [],
    isError: errorDyes,
    isLoading: loadingDyes,
  } = useGetDyes();
  const {
    data: productsData = [],
    isError: errorProducts,
    isLoading: loadingProducts,
  } = useGetProducts();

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
      return caught instanceof Error
        ? caught.message
        : tr('تعذر إضافة المنتج.', 'Unable to add the product.');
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
    (item.name ?? '').toLocaleLowerCase().includes(query)
  );
  const visibleDyes = dyesData.filter((item: DyeItem) =>
    (item.name ?? '').toLocaleLowerCase().includes(query)
  );
  const visibleProducts = productsData.filter((item) =>
    (item.name ?? '').toLocaleLowerCase().includes(query)
  );

  const failedTab =
    (activeTab === 'products' && errorProducts) ||
    (activeTab === 'materials' && errorMaterials) ||
    (activeTab === 'dyes' && errorDyes);

  if (isInitialLoading) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <>
      <div className={PAGE_SHELL_CLASS}>
        <div className={PAGE_CONTENT_CLASS}>
          <PageActionBar
            title={
              <div className="hidden md:block">
                <h1 className="ui-page-title">{t('inventory.title')}</h1>
                <p className="mt-1 hidden text-sm text-slate-500 sm:block">
                  {t('inventory.subtitle')}
                </p>
              </div>
            }
            actions={
              activeTab !== 'customer-custody' ? (
                <button
                  type="button"
                  onClick={() =>
                    activeTab === 'products'
                      ? setShowProductModal(true)
                      : openStockItemModal(activeTab)
                  }
                  className={PAGE_PRIMARY_ACTION_CLASS}
                >
                  <LuPlus aria-hidden="true" />
                  {activeTab === 'products'
                    ? t('inventory.add_product')
                    : activeTab === 'materials'
                      ? t('inventory.add_stock_modal.add_material_button')
                      : t('inventory.add_stock_modal.add_dye_button')}
                </button>
              ) : null
            }
          />

          <PageTabs
            items={[
              {
                id: 'products',
                label: t('inventory.products'),
                icon: <LuBox aria-hidden="true" />,
              },
              {
                id: 'materials',
                label: t('inventory.materials'),
                icon: <LuBox aria-hidden="true" />,
              },
              {
                id: 'dyes',
                label: t('inventory.dyes'),
                icon: <LuPaintbrush aria-hidden="true" />,
              },
              {
                id: 'customer-custody',
                label: tr(
                  'مواد الغير (أمانات الزبائن)',
                  'Customer-owned materials'
                ),
                icon: <LuBox aria-hidden="true" />,
              },
            ]}
            activeId={activeTab}
            onChange={setActiveTab}
            label={t('inventory.title')}
            className="sm:grid-cols-4"
          />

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
              <span className="sr-only">
                {tr('البحث في المستودع', 'Search the warehouse')}
              </span>
              <LuSearch className="absolute inset-s-3 top-3.5 text-slate-400" />
              <input
                type="search"
                value={inventorySearch}
                onChange={(event) => setInventorySearch(event.target.value)}
                placeholder={tr(
                  'ابحث عن صنف في المستودع',
                  'Search warehouse items'
                )}
                className={`${PAGE_SEARCH_CLASS} ps-10`}
              />
            </label>
          </div>

          {failedTab ? (
            <LoadError />
          ) : (
            <div className="space-y-6">
              {activeTab === 'materials' && (
                <MaterialSection
                  title={t('inventory.materials')}
                  data={visibleMaterials}
                  icon={LuBox}
                  defaultMaxStock={DEFAULT_MAX_MATERIAL}
                  createLabel={t(
                    'inventory.add_stock_modal.add_material_button'
                  )}
                  onCreate={() => openStockItemModal('materials')}
                  onOpenItem={(id) =>
                    navigate(`${routePrefix}/inventory/materials/${id}`)
                  }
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
                  onOpenItem={(id) =>
                    navigate(`${routePrefix}/inventory/dyes/${id}`)
                  }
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
                    navigate(`${routePrefix}/inventory/products/${product.id}`)
                  }
                />
              )}

              {activeTab === 'customer-custody' && (
                <CustomerCustodyPage custodyOnly />
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Inventory;
