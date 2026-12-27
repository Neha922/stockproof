import { useState, type FormEvent } from 'react';

export default function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [isNew, setIsNew] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  function post(path: string, body: object) {
    return fetch(`/api/v1/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    if (isNew) {
      const res = await post('register', { businessName, email, password });
      setMessage(res.ok ? 'Account created. Please log in' : 'Could not register. Email may already exist');
      if (res.ok) setIsNew(false);
      return;
    }
    const res = await post('login', { email, password });
    if (!res.ok) {
      setMessage('Wrong email or password');
      return;
    }
    onLogin((await res.json()).token);
  }

  return (
    <form onSubmit={submit}>
      <h2>{isNew ? 'Create account' : 'Log in'}</h2>
      {isNew && <input placeholder="Business name" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />}
      <input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Password (min 8)" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">{isNew ? 'Register' : 'Log in'}</button>
      <button type="button" onClick={() => setIsNew(!isNew)}>{isNew ? 'I have an account' : 'New business'}</button>
      {message && <p>{message}</p>}
    </form>
  );
}