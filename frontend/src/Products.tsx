import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

type Product = { id: string; name: string; sku: string; price: number; minStock: number; quantity: number };
type Movement = { id: string; change: number; quantityAfter: number; createdAt: string; changedBy?: string };

const empty = { name: '', sku: '', price: '', minStock: '0' };
const labels = { name: 'Product name', sku: 'SKU', price: 'Price (₹)', minStock: 'Minimum stock' };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<{ name: string; rows: Movement[] } | null>(null);
  const [error, setError] = useState('');

  const lowCount = items.filter((p) => p.quantity < p.minStock).length;
  const stockValue = items.reduce((sum, p) => sum + p.price * p.quantity, 0);

  async function load() {
    try {
      const res = await api('/api/v1/products');
      if (!res.ok) throw new Error();
      setItems(await res.json());
    } catch {
      setError('Could not load products');
    }
  }

  useEffect(() => { load(); }, []);

  async function showHistory(p: Product) {
    setError('');
    const res = await api(`/api/v1/products/${p.id}/history`);
    if (!res.ok) {
      setError('Could not load history');
      return;
    }
    setHistory({ name: p.name, rows: await res.json() });
  }

  async function send(url: string, body: object, conflict: string) {
    setError('');
    const res = await api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError(res.status === 409 ? conflict : 'Could not save. Please check the details');
      return false;
    }
    await load();
    return true;
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const body = { ...form, price: Number(form.price), minStock: Number(form.minStock) };
    if (await send('/api/v1/products', body, 'This SKU already exists')) setForm(empty);
  }

  async function changeStock(p: Product, sign: 1 | -1) {
    const amount = Number(amounts[p.id]);
    if (!Number.isInteger(amount) || amount <= 0) {
      setError('Enter a valid quantity');
      return;
    }
    if (await send(`/api/v1/products/${p.id}/stock`, { change: sign * amount }, 'Not enough stock')) {
      setAmounts((a) => ({ ...a, [p.id]: '' }));
      await showHistory(p);
    }
  }

  return (
    <>
      <div className="stats">
        <div className="card">Products<strong>{items.length}</strong></div>
        <div className="card">Stock value<strong>₹{stockValue.toLocaleString('en-IN')}</strong></div>
        <div className={lowCount ? 'card warn' : 'card'}>Low stock<strong>{lowCount}</strong></div>
      </div>

      <form className="card add" onSubmit={save}>
        {(Object.keys(empty) as (keyof typeof empty)[]).map((key) => (
          <label key={key}>
            {labels[key]}
            <input
              type={key === 'price' || key === 'minStock' ? 'number' : 'text'}
              min="0"
              step={key === 'price' ? '0.01' : '1'}
              required
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        <button type="submit" className="primary">Add product</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="card scroll">
        <table>
          <thead>
            <tr><th>Product</th><th>Price</th><th>Stock level</th><th>Status</th><th>Update stock</th></tr>
          </thead>
          <tbody>
            {items.map((p) => {
              const low = p.quantity < p.minStock;
              const full = Math.min(100, (p.quantity / Math.max(p.minStock * 2, 1)) * 100);
              return (
                <tr key={p.id}>
                  <td><b>{p.name}</b><small>{p.sku}</small></td>
                  <td>₹{p.price}</td>
                  <td>
                    {p.quantity} <small>minimum {p.minStock}</small>
                    <div className="bar"><i className={low ? 'low' : ''} style={{ width: `${full}%` }} /></div>
                  </td>
                  <td><span className={low ? 'badge low' : 'badge'}>{low ? 'Low stock' : 'In stock'}</span></td>
                  <td className="actions">
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      aria-label={`${p.name} quantity`}
                      value={amounts[p.id] ?? ''}
                      onChange={(e) => setAmounts({ ...amounts, [p.id]: e.target.value })}
                    />
                    <button className="primary" onClick={() => changeStock(p, 1)}>In</button>
                    <button onClick={() => changeStock(p, -1)}>Out</button>
                    <button className="link" onClick={() => showHistory(p)}>History</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {items.length === 0 && <p>No products yet. Add your first product above.</p>}
      </div>

      {history && (
        <div className="card">
          <h2>History of {history.name}</h2>
          {history.rows.length === 0 && <p>No records yet</p>}
          <ul>
            {history.rows.map((m) => (
              <li key={m.id}>
                <b className={m.change > 0 ? 'in' : 'out'}>{m.change > 0 ? '+' : ''}{m.change}</b>
                <span>Balance {m.quantityAfter}</span>
                <small>{new Date(m.createdAt).toLocaleString('en-IN')} {m.changedBy}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}