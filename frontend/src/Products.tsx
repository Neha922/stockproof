import { useEffect, useState, type FormEvent } from 'react';

type Product = { id: string; name: string; sku: string; price: number; minStock: number };

const empty = { name: '', sku: '', price: '', minStock: '0' };
const labels = { name: 'Naam', sku: 'SKU', price: 'Price', minStock: 'Min stock' };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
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

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/v1/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, price: Number(form.price), minStock: Number(form.minStock) }),
    });
    if (!res.ok) {
      setError(res.status === 409 ? 'Yeh SKU pehle se hai' : 'Save nahi hua, details check karo');
      return;
    }
    setForm(empty);
    load();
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
          <tr><th>Naam</th><th>SKU</th><th>Price</th><th>Min stock</th></tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td><td>{p.sku}</td><td>₹{p.price}</td><td>{p.minStock}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}