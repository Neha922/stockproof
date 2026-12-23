import { useEffect, useState, type FormEvent } from 'react';

type Product = { id: string; name: string; sku: string; price: number; minStock: number; quantity: number };

const empty = { name: '', sku: '', price: '', minStock: '0' };
const labels = { name: 'Naam', sku: 'SKU', price: 'Price', minStock: 'Min stock' };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await fetch('/api/v1/products');
      if (!res.ok) throw new Error();
      setItems(await res.json());
    } catch {
      setError('Products load nahi hue');
    }
  }

  useEffect(() => { load(); }, []);

  async function send(url: string, body: object, conflict: string) {
    setError('');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError(res.status === 409 ? conflict : 'Save nahi hua, details check karo');
      return false;
    }
    await load();
    return true;
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const body = { ...form, price: Number(form.price), minStock: Number(form.minStock) };
    if (await send('/api/v1/products', body, 'Yeh SKU pehle se hai')) setForm(empty);
  }

  async function changeStock(id: string, sign: 1 | -1) {
    const amount = Number(amounts[id]);
    if (!Number.isInteger(amount) || amount <= 0) {
      setError('Sahi quantity daalo');
      return;
    }
    if (await send(`/api/v1/products/${id}/stock`, { change: sign * amount }, 'Itna stock nahi hai')) {
      setAmounts((a) => ({ ...a, [id]: '' }));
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
          <tr><th>Naam</th><th>SKU</th><th>Price</th><th>Min stock</th><th>Quantity</th><th>Stock IN / OUT</th></tr>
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
                <button onClick={() => changeStock(p.id, 1)}>IN</button>
                <button onClick={() => changeStock(p.id, -1)}>OUT</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}