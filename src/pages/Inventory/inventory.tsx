import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox, LuSearch, LuPrinter } from 'react-icons/lu';
import PrintLayout from '../../components/print/PrintLayout';
import { useTenant } from '../../shared/contexts/TenantContext';
import AddProductModal from './AddProductModal';
import AddStockItemModal from './AddStockItemModal';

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

type InventoryCategory = 'products' | 'materials' | 'dyes';
const Inventory: React.FC = () => {
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const { company, appSettings, invoiceSettings } = useTenant();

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
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* العناوين والترويسة */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="ui-page-title">
              {t('inventory.title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('inventory.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <LuPrinter aria-hidden="true" /> طباعة الجرد
          </button>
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
              className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition ${activeTab === id ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'}`}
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

        <section className="grid gap-3 sm:grid-cols-3">
          <article className="ui-stat-card">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.materials')}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {materials.length}
            </p>
          </article>
          <article className="ui-stat-card">
            <p className="text-sm font-bold text-slate-500">
              {t('inventory.dyes')}
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {dyesData.length}
            </p>
          </article>
          <article className="ui-stat-card">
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
        </div>
      </div>
    </div>
    <PrintLayout
      title={`كشف الجرد - ${activeTab === 'products' ? t('inventory.products') : activeTab === 'dyes' ? t('inventory.dyes') : t('inventory.materials')}`}
      companyName={company?.name || 'AL AWS'}
      logoUrl={company?.logo_url || appSettings.logo_url}
      address={invoiceSettings.address}
      phone={invoiceSettings.phone}
      date={new Date().toLocaleDateString(lang === 'ar' ? 'ar-SY' : 'en-GB')}
      className="print-only"
    >
      <p className="mb-3 text-sm font-bold">
        عدد الأصناف: {activeTab === 'products' ? visibleProducts.length : activeTab === 'dyes' ? visibleDyes.length : visibleMaterials.length}
      </p>
      <table className="print-zebra w-full border-collapse text-right text-xs">
        <thead>
          <tr>
            <th className="border border-slate-300 p-2">#</th>
            <th className="border border-slate-300 p-2">الصنف</th>
            <th className="border border-slate-300 p-2">الكمية المتاحة</th>
            {activeTab !== 'products' && <th className="border border-slate-300 p-2">الوحدة</th>}
          </tr>
        </thead>
        <tbody>
          {activeTab === 'products'
            ? visibleProducts.map((item, index) => (
                <tr key={item.id}>
                  <td className="border border-slate-200 p-2">{index + 1}</td>
                  <td className="border border-slate-200 p-2">{item.name}</td>
                  <td className="border border-slate-200 p-2 font-mono">{item.stock}</td>
                </tr>
              ))
            : (activeTab === 'dyes' ? visibleDyes : visibleMaterials).map((item, index) => (
                <tr key={item.id}>
                  <td className="border border-slate-200 p-2">{index + 1}</td>
                  <td className="border border-slate-200 p-2">{item.name}</td>
                  <td className="border border-slate-200 p-2 font-mono">{item.amount}</td>
                  <td className="border border-slate-200 p-2">{item.unit}</td>
                </tr>
              ))}
        </tbody>
      </table>
    </PrintLayout>
    </>
  );
};

export default Inventory;
