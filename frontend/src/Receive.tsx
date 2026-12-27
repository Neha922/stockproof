import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

type Item = { id: string; name: string; ordered: number; received: number };

export default function Receive({ poId, poNumber, onDone }: { poId: string; poNumber: string; onDone: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [values, setValues] = useState<Record<string, { accepted?: string; rejected?: string }>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/v1/purchase-orders/${poId}/items`)
      .then(async (res) => (res.ok ? setItems(await res.json()) : setError('Could not load items')));
  }, [poId]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const lines = items.map((i) => ({
      itemId: i.id,
      accepted: Number(values[i.id]?.accepted || 0),
      rejected: Number(values[i.id]?.rejected || 0),
    }));
    if (lines.every((l) => l.accepted + l.rejected === 0)) {
      setError('Enter at least one quantity');
      return;
    }
    const res = await api(`/api/v1/purchase-orders/${poId}/receipts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines }),
    });
    if (res.ok) onDone();
    else setError(res.status === 409 ? 'Accepted quantity is more than pending' : `Could not save (error ${res.status})`);
  }

  return (
    <form className="card po" onSubmit={save}>
      <h2>Receive goods for {poNumber}</h2>
      {items.map((i) => (
        <div className="add" key={i.id}>
          <b>{i.name} (pending {i.ordered - i.received} of {i.ordered})</b>
          {(['accepted', 'rejected'] as const).map((field) => (
            <label key={field}>{field === 'accepted' ? 'Accepted' : 'Damaged / rejected'}
              <input type="number" min="0" max={field === 'accepted' ? i.ordered - i.received : undefined}
                value={values[i.id]?.[field] ?? ''}
                onChange={(e) => setValues({ ...values, [i.id]: { ...values[i.id], [field]: e.target.value } })} />
            </label>
          ))}
        </div>
      ))}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit">Save receipt</button>
    </form>
  );
}