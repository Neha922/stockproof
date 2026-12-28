import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

type Order = { id: string; poNumber: string; supplierName: string };
type Item = { id: string; name: string; ordered: number; received: number };
type Invoice = { id: string; invoiceNumber: string; poNumber: string; total: number; status: string; issues: string; note?: string; resolvedBy?: string };

export default function Invoices() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [poId, setPoId] = useState('');
  const [number, setNumber] = useState('');
  const [total, setTotal] = useState('');
  const [values, setValues] = useState<Record<string, { quantity?: string; unitPrice?: string }>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  async function get(url: string, set: (data: any) => void) {
    const res = await api(url);
    if (res.ok) set(await res.json());
    else setError(`Could not load data (error ${res.status})`);
  }

  async function post(url: string, body: object) {
    setError('');
    const res = await api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) {
      setError(res.status === 409 ? 'Duplicate invoice number or already resolved' : `Could not save (error ${res.status})`);
      return false;
    }
    await get('/api/v1/invoices', setInvoices);
    return true;
  }

  useEffect(() => {
    get('/api/v1/purchase-orders', setOrders);
    get('/api/v1/invoices', setInvoices);
  }, []);

  function choose(id: string) {
    setPoId(id);
    setItems([]);
    setValues({});
    if (id) get(`/api/v1/purchase-orders/${id}/items`, setItems);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const lines = items.map((i) => ({
      itemId: i.id,
      quantity: Number(values[i.id]?.quantity || 0),
      unitPrice: Number(values[i.id]?.unitPrice || 0),
    }));
    if (await post('/api/v1/invoices', { poId, invoiceNumber: number, total: Number(total), lines })) {
      setNumber('');
      setTotal('');
      choose('');
    }
  }

  function decide(id: string, status: string) {
    if (!notes[id]?.trim()) {
      setError('Write a reason first');
      return;
    }
    post(`/api/v1/invoices/${id}/decision`, { status, note: notes[id] });
  }

  return (
    <>
      <form className="card po" onSubmit={save}>
        <select required aria-label="Purchase order" value={poId} onChange={(e) => choose(e.target.value)}>
          <option value="">Choose purchase order</option>
          {orders.map((o) => <option key={o.id} value={o.id}>{o.poNumber} - {o.supplierName}</option>)}
        </select>
        <div className="add">
          <label>Invoice number
            <input required maxLength={50} value={number} onChange={(e) => setNumber(e.target.value)} />
          </label>
          <label>Invoice total (₹)
            <input type="number" min="0" step="0.01" required value={total} onChange={(e) => setTotal(e.target.value)} />
          </label>
        </div>
        {items.map((i) => (
          <div className="add" key={i.id}>
            <b>{i.name} (received {i.received})</b>
            {(['quantity', 'unitPrice'] as const).map((field) => (
              <label key={field}>{field === 'quantity' ? 'Billed quantity' : 'Billed unit price (₹)'}
                <input type="number" min="0" step={field === 'quantity' ? '1' : '0.01'} required
                  value={values[i.id]?.[field] ?? ''}
                  onChange={(e) => setValues({ ...values, [i.id]: { ...values[i.id], [field]: e.target.value } })} />
              </label>
            ))}
          </div>
        ))}
        <button type="submit">Match invoice</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      {invoices.map((v) => (
        <div className="card" key={v.id}>
          <h2>{v.invoiceNumber} <span className={v.status === 'MATCHED' || v.status === 'APPROVED' ? 'badge' : 'badge low'}>{v.status}</span></h2>
          <small>{v.poNumber}, ₹{v.total.toLocaleString('en-IN')}</small>
          {v.issues && <ul>{v.issues.split('; ').map((issue) => <li key={issue}>{issue}</li>)}</ul>}
          {v.status === 'MISMATCHED' && (
            <div className="add">
              <input placeholder="Reason" aria-label="Reason" maxLength={300} value={notes[v.id] ?? ''}
                onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })} />
              <button onClick={() => decide(v.id, 'APPROVED')}>Approve</button>
              <button onClick={() => decide(v.id, 'REJECTED')}>Reject</button>
            </div>
          )}
          {v.resolvedBy && <p>{v.note} <small>by {v.resolvedBy}</small></p>}
        </div>
      ))}
    </>
  );
}