import { useEffect, useState } from 'react';
import { Field, fmtMoney } from '../../components.jsx';
import { inventoryApi } from '../../services/inventoryApi.js';

const lineKey = (type, id) => `${type === 'variant' ? 'v' : 'a'}${id}`;

export default function ItemPicker({ takenKeys, onPick }) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);

  useEffect(() => {
    let active = true;
    inventoryApi.getItems({ q: query })
      .then((result) => {
        if (active) setItems(result.data);
      })
      .catch(() => {
        if (active) setItems([]);
      });

    return () => { active = false; };
  }, [query]);

  return (
    <div className="picker">
      <Field
        label="Tìm mặt hàng để thêm vào phiếu"
        name="itemSearch"
        value={query}
        placeholder="Tên cây, SKU hoặc phụ kiện"
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="picker-list">
        {items.length === 0 && <span className="muted">Không có mặt hàng phù hợp.</span>}
        {items.map((item) => {
          const key = lineKey(item.itemType, item.itemId);
          return (
            <button
              type="button"
              className="pick"
              key={key}
              disabled={takenKeys.has(key)}
              onClick={() => onPick(item)}
            >
              <span>{item.name} <small>{item.sku || item.unit}</small></span>
              <small>{fmtMoney(item.price)}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
