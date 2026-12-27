import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

type Product = { id: string; name: string; sku: string; price: number; minStock: number; quantity: number };
type Movement = { id: string; change: number; quantityAfter: number; createdAt: string; changedBy?: string };

const empty = { name: '', sku: '', price: '', minStock: '0' };
const labels = { name: 'Name', sku: 'SKU', price: 'Price', minStock: 'Min stock' };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<{ name: string; rows: Movement[] } | null>(null);
  const [error, setError] = useState('');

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
    <section>
      <h2>Products</h2>
      <form onSubmit={save}>
        {(Object.keys(empty) as (keyof typeof empty)[]).map((key) => (
          <input
            key={key}
            placeholder={labels[key]}
            aria-label={labels[key]}
            type={key === 'price' || key === 'minStock' ? 'number' : 'text'}
            min="0"
            step={key === 'price' ? '0.01' : '1'}
            required
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        ))}
        <button type="submit">Add</button>
      </form>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <table cellPadding={8}>
        <thead>
          <tr><th>Name</th><th>SKU</th><th>Price</th><th>Min stock</th><th>Quantity</th><th>Stock IN / OUT</th></tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td><td>{p.sku}</td><td>₹{p.price}</td><td>{p.minStock}</td>
              <td style={{ color: p.quantity < p.minStock ? 'red' : undefined }}>{p.quantity}</td>
              <td>
                <input
                  type="number"
                  min="1"
                  aria-label={`${p.name} quantity`}
                  value={amounts[p.id] ?? ''}
                  onChange={(e) => setAmounts({ ...amounts, [p.id]: e.target.value })}
                />
                <button onClick={() => changeStock(p, 1)}>IN</button>
                <button onClick={() => changeStock(p, -1)}>OUT</button>
                <button onClick={() => showHistory(p)}>History</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {history && (
        <>
          <h3>History of {history.name}</h3>
          {history.rows.length === 0 && <p>No records yet</p>}
          <ul>
            {history.rows.map((m) => (
              <li key={m.id}>
                {new Date(m.createdAt).toLocaleString('en-IN')}: {m.change > 0 ? 'IN' : 'OUT'} {Math.abs(m.change)}, balance {m.quantityAfter}
                {m.changedBy && `, by ${m.changedBy}`}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}