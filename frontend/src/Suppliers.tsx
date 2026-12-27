import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

type Supplier = { id: string; name: string; phone: string; email: string };

const empty = { name: '', phone: '', email: '' };

export default function Suppliers() {
  const [items, setItems] = useState<Supplier[]>([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');

  async function load() {
    const res = await api('/api/v1/suppliers');
    if (res.ok) setItems(await res.json());
    else setError('Could not load suppliers');
  }

  useEffect(() => { load(); }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    const res = await api('/api/v1/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      setError(res.status === 409 ? 'This supplier already exists' : 'Could not save. Please check the details');
      return;
    }
    setForm(empty);
    load();
  }

  return (
    <>
      <form className="card add" onSubmit={save}>
        <label>Supplier name
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>Phone
          <input type="tel" maxLength={20} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        <label>Email
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <button type="submit">Add supplier</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="card scroll">
        <table>
          <thead><tr><th>Supplier</th><th>Phone</th><th>Email</th></tr></thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}><td><b>{s.name}</b></td><td>{s.phone}</td><td>{s.email}</td></tr>
            ))}
          </tbody>
        </table>
        {items.length === 0 && <p>No suppliers yet.</p>}
      </div>
    </>
  );
}