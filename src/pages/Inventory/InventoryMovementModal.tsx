import { useState, type FormEvent } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

export interface InventoryMovementItem {
  id: string | number;
  name: string;
  amount: number;
  unit: string;
}

interface InventoryMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (itemId: string | number, amount: number) => Promise<string | null>;
  isSaving: boolean;
  items: InventoryMovementItem[];
  direction: 'add' | 'withdraw';
  sectionLabel: string;
}

const InventoryMovementModal = ({
  isOpen,
  onClose,
  onSave,
  isSaving,
  items,
  direction,
  sectionLabel,
}: InventoryMovementModalProps) => {
  const { t } = useLang();
  const [selectedId, setSelectedId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const selectedItem =
    items.find((item) => String(item.id) === selectedId) ?? items[0];
  const isAdding = direction === 'add';

  const submitMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedQuantity = Number(quantity);
    if (!selectedItem) {
      setError(t('inventory.movement.choose_item'));
      return;
    }
    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      setError(t('inventory.movement.invalid_quantity'));
      return;
    }
    if (!isAdding && parsedQuantity > selectedItem.amount) {
      setError(
        t('inventory.movement.insufficient_stock', {
          amount: selectedItem.amount,
          unit: selectedItem.unit,
        })
      );
      return;
    }
    setError('');
    const saveError = await onSave(selectedItem.id, parsedQuantity);
    if (saveError) {
      setError(saveError);
      return;
    }
    setQuantity('');
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t(
        isAdding
          ? 'inventory.movement.add_title'
          : 'inventory.movement.withdraw_title',
        { section: sectionLabel }
      )}
      size="sm"
    >
      <form onSubmit={submitMovement} className="space-y-4">
        <label className="block text-sm font-bold text-primary dark:text-surface">
          {t('inventory.movement.choose_item')}
          <select
            required
            value={selectedItem ? String(selectedItem.id) : ''}
            onChange={(event) => setSelectedId(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-secondaryLighter bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800"
          >
            {items.length === 0 && (
              <option value="">{t('common.empty')}</option>
            )}
            {items.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        {selectedItem && (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {t('inventory.movement.current_stock')}:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {selectedItem.amount} {selectedItem.unit}
            </strong>
          </p>
        )}

        <label className="block text-sm font-bold text-primary dark:text-surface">
          {t('inventory.movement.quantity')} ({selectedItem?.unit ?? ''})
          <input
            required
            type="number"
            min={selectedItem?.unit === t('inventory.pieces') ? '1' : '0.001'}
            step={selectedItem?.unit === t('inventory.pieces') ? '1' : '0.001'}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-secondaryLighter bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800"
          />
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-error/10 p-3 text-sm text-error"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 dark:border-slate-600 dark:text-slate-200"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={!selectedItem || isSaving}
            className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-bold text-white disabled:opacity-50 ${
              isAdding
                ? 'bg-emerald-700 hover:bg-emerald-800'
                : 'bg-rose-700 hover:bg-rose-800'
            }`}
          >
            {isSaving
              ? 'جارٍ التحديث...'
              : t(
                  isAdding
                    ? 'inventory.movement.add_confirm'
                    : 'inventory.movement.withdraw_confirm'
                )}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default InventoryMovementModal;
