import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useFormSubmit } from '../hooks.js';
import { useStore } from '../store.jsx';
import { useToast } from '../toast.jsx';
import { inventoryApi } from '../services/inventoryApi.js';

const lineKey = (type, id) => `${type === 'variant' ? 'v' : 'a'}${id}`;

const toLine = (item) => ({
  key: item.variantId ? lineKey('variant', item.variantId) : lineKey('accessory', item.accessoryId),
  variantId: item.variantId,
  accessoryId: item.accessoryId,
  name: item.name,
  sku: item.sku,
  unit: item.unit,
  quantity: String(item.quantity),
  unitCost: String(item.unitCost),
});

const snapshotOf = (supplier, note, lines) => JSON.stringify([
  supplier,
  note,
  lines.map((line) => [line.key, line.quantity, line.unitCost]),
]);

export default function useReceiptEditor(id) {
  const isNew = !id;
  const navigate = useNavigate();
  const { me, canStore } = useAuth();
  const { storeId, store } = useStore();
  const toast = useToast();
  const form = useFormSubmit();

  const [receipt, setReceipt] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [supplier, setSupplier] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([]);

  const allowed = isNew ? canStore('inventory:import') : canStore('inventory:read');
  const canConfirm = canStore('inventory:confirm');

  const fill = useCallback((data) => {
    setReceipt(data);
    setSupplier(data.supplier || '');
    setNote(data.note || '');
    setLines(data.items.map(toLine));
  }, []);

  useEffect(() => {
    if (!allowed || !storeId) return undefined;

    let active = true;
    setLoadError('');
    setReceipt(null);

    if (isNew) {
      setSupplier('');
      setNote('');
      setLines([]);
      return () => { active = false; };
    }

    inventoryApi.getReceipt(id)
      .then((result) => {
        if (active) fill(result.data);
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      });

    return () => { active = false; };
  }, [allowed, storeId, id, isNew, fill]);

  const isDraft = isNew || receipt?.status === 'draft';
  const isMine = !isNew && receipt?.createdBy === me?.account?.id;
  const editable = isDraft && (
    isNew
      ? canStore('inventory:import')
      : canConfirm || (canStore('inventory:import') && isMine)
  );

  const dirty = isNew
    ? lines.length > 0
    : Boolean(receipt) && snapshotOf(supplier, note, lines)
      !== snapshotOf(receipt.supplier || '', receipt.note || '', receipt.items.map(toLine));

  const totalQuantity = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  const totalAmount = lines.reduce(
    (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitCost) || 0),
    0
  );
  const takenKeys = new Set(lines.map((line) => line.key));

  const addLine = (item) => setLines((current) => [...current, {
    key: lineKey(item.itemType, item.itemId),
    variantId: item.itemType === 'variant' ? item.itemId : null,
    accessoryId: item.itemType === 'accessory' ? item.itemId : null,
    name: item.name,
    sku: item.sku,
    unit: item.unit,
    quantity: '1',
    unitCost: '',
  }]);

  const updateLine = (key, field, value) => {
    setLines((current) => current.map((line) => (
      line.key === key ? { ...line, [field]: value } : line
    )));
  };

  const removeLine = (key) => setLines((current) => current.filter((line) => line.key !== key));

  const save = () => form.run(async () => {
    const body = {
      supplier,
      note,
      items: lines.map((line) => ({
        ...(line.variantId ? { variantId: line.variantId } : { accessoryId: line.accessoryId }),
        quantity: Number(line.quantity),
        unitCost: line.unitCost === '' ? 0 : Number(line.unitCost),
      })),
    };

    if (isNew) {
      const result = await inventoryApi.createReceipt(body);
      toast('Đã lưu phiếu nháp');
      navigate(`/inventory/receipts/${result.data.id}`);
      return;
    }

    const result = await inventoryApi.updateReceipt(id, body);
    fill(result.data);
    toast('Đã lưu phiếu nháp');
  });

  const confirm = async () => {
    if (!window.confirm('Xác nhận nhập kho? Tồn kho sẽ được cộng ngay và phiếu không sửa được nữa.')) return;
    try {
      const result = await inventoryApi.confirmReceipt(id);
      fill(result.data);
      toast('Đã nhập kho');
    } catch (error) {
      toast(error.message);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Xóa phiếu nháp ${receipt.code}?`)) return;
    try {
      await inventoryApi.deleteReceipt(id);
      toast('Đã xóa phiếu');
      navigate('/inventory/receipts');
    } catch (error) {
      toast(error.message);
    }
  };

  return {
    isNew,
    receipt,
    loadError,
    supplier,
    note,
    lines,
    allowed,
    canConfirm,
    editable,
    isDraft,
    dirty,
    totalQuantity,
    totalAmount,
    takenKeys,
    form,
    store,
    setSupplier,
    setNote,
    addLine,
    updateLine,
    removeLine,
    save,
    confirm,
    remove,
  };
}
