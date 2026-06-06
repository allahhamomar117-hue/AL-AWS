import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialSection } from './MaterialSection';
import ProductSection from './ProductSection';
import { LuPaintbrush, LuBox } from 'react-icons/lu';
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

const Inventory: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: materials = [] } = useGetMaterials();
  const { data: dyesData = [] } = useGetDyes();
  const { data: productsData = [] } = useGetProducts();

  const updateMaterialMutation = usePatchInventory('materials');
  const updateDyeMutation = usePatchInventory('dyes');
  const addProductMutation = useAddProduct();

  const [showModal, setShowModal] = useState(false);
  const [showDyeModal, setShowDyeModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);

  const handleMaterialWithdraw = (withdrawnItem: { name: string; amount: number }) => {
    const targetItem = materials.find((item: MaterialItem) => item.name === withdrawnItem.name);
    if (!targetItem) return;

    updateMaterialMutation.mutate(
      { tableName: 'materials', id: targetItem.id, newAmount: targetItem.amount - withdrawnItem.amount },
      { onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['materials'] }); setShowModal(false); } }
    );
  };

  const handleDyeWithdraw = (withdrawnDye: { name: string; amount: number }) => {
    const targetDye = dyesData.find((item: DyeItem) => item.name === withdrawnDye.name);
    if (!targetDye) return;

    updateDyeMutation.mutate(
      { tableName: 'dyes', id: targetDye.id, newAmount: targetDye.amount - withdrawnDye.amount },
      { onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['dyes'] }); setShowDyeModal(false); } }
    );
  };

  const handleAddProduct = (newItem: CreateProductDto) => {
    addProductMutation.mutate(newItem, { onSuccess: () => setShowProductModal(false) });
  };

  // +++ الدالة الجديدة لتحديث المنتجات +++
  const handleRefreshProducts = () => {
    // نفترض أن الـ queryKey المستخدم في useGetProducts هو ['products']
    // إذا كان مختلفاً في ملف useInventory.ts، قم بتعديله هنا
    queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  return (
    <div className="min-h-screen bg-background dark:bg-primary p-4 md:p-8 transition-colors duration-300" dir="rtl">
      <div className="w-full max-w-5xl mx-auto">
        
        {/* العناوين والترويسة */}
        <div className="mb-8">
            <h1 className="text-2xl font-black text-primary dark:text-surface">إدارة المستودع</h1>
            <p className="text-secondary dark:text-secondaryLight mt-1">التحكم الكامل في المواد الخام، الصباغ، والمنتجات النهائية.</p>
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

        {/* الأقسام */}
        <div className="flex flex-col gap-6">
          <MaterialSection
            title="المواد الأولية"
            data={materials}
            icon={LuBox}
            percentage={80}
            addLabel="سحب مواد"
            isWithdraw={true}
            onAdd={() => setShowModal(true)}
            queryKeyToInvalidate="materials"
            tableName="materials"
          />

          <MaterialSection
            title="الصباغ"
            data={dyesData}
            icon={LuPaintbrush}
            percentage={50}
            addLabel="سحب صباغ"
            isWithdraw={true}
            onAdd={() => setShowDyeModal(true)}
            queryKeyToInvalidate="dyes"
            tableName="dyes"
          />

          <ProductSection
            title="المنتجات"
            data={productsData}
            addLabel="إضافة منتج"
            onAdd={() => setShowProductModal(true)}
            onRefresh={handleRefreshProducts} // <--- تمرير دالة التحديث هنا
          />
        </div>
      </div>
    </div>
  );
};

export default Inventory;