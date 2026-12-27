import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import Receive from './Receive';

type Option = { id: string; name: string };
type Order = { id: string; poNumber: string; supplierName: string; status: string; total: number; items: string };

const blank = { productId: '', quantity: '', unitPrice: '' };

export default function PurchaseOrders() {
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [lines, setLines] = useState([blank]);
  const [error, setError] = useState('');
  const [receiving, setReceiving] = useState<Order | null>(null);

  const total = lines.reduce((sum, l) => sum + Number(l.quantity) * Number(l.unitPrice), 0);

  async function get(url: string, set: (data: any) => void) {
    const res = await api(url);
    if (res.ok) set(await res.json());
    else setError('Could not load data');
  }

  useEffect(() => {
    get('/api/v1/suppliers', setSuppliers);
    get('/api/v1/products', setProducts);
    get('/api/v1/purchase-orders', setOrders);
  }, []);

  function change(index: number, field: keyof typeof blank, value: string) {
    setLines(lines.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    const res = await api('/api/v1/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supplierId, lines }),
    });
    if (!res.ok) {
      setError(`Could not save (error ${res.status})`);
      return;
    }
    setSupplierId('');
    setLines([blank]);
    get('/api/v1/purchase-orders', setOrders);
  }

  return (
    <>
      <form className="card po" onSubmit={save}>
        <select required aria-label="Supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          <option value="">Choose supplier</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>

        {lines.map((l, i) => (
          <div className="add" key={i}>
            <label>Product
              <select required value={l.productId} onChange={(e) => change(i, 'productId', e.target.value)}>
                <option value="">Choose product</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label>Quantity
              <input type="number" min="1" required value={l.quantity} onChange={(e) => change(i, 'quantity', e.target.value)} />
            </label>
            <label>Unit price (₹)
              <input type="number" min="0" step="0.01" required value={l.unitPrice} onChange={(e) => change(i, 'unitPrice', e.target.value)} />
            </label>
            {lines.length > 1 && (
              <button type="button" onClick={() => setLines(lines.filter((_, n) => n !== i))}>Remove</button>
            )}
          </div>
        ))}

        <div className="add">
          <button type="button" onClick={() => setLines([...lines, blank])}>Add another product</button>
          <b>Total: ₹{total.toLocaleString('en-IN')}</b>
          <button type="submit">Create order</button>
        </div>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      {receiving && (
        <Receive key={receiving.id} poId={receiving.id} poNumber={receiving.poNumber}
          onDone={() => { setReceiving(null); get('/api/v1/purchase-orders', setOrders); }} />
      )}

      <div className="card scroll">
        <table>
          <thead><tr><th>PO number</th><th>Supplier</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><b>{o.poNumber}</b></td><td>{o.supplierName}</td><td>{o.items}</td>
                <td>₹{o.total.toLocaleString('en-IN')}</td>
                <td>
                  <span className="badge">{o.status}</span>{' '}
                  {o.status !== 'RECEIVED' && <button onClick={() => setReceiving(o)}>Receive</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p>No purchase orders yet.</p>}
      </div>
    </>
  );
}