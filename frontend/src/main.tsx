import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Products from './Products'

function App() {
  const [status, setStatus] = useState('Checking...')
  useEffect(() => {
    fetch('/api/v1/health')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => setStatus(d.status))
      .catch(() => setStatus('Backend not reachable. Start it on port 8080.'))
  }, [])
  return (
    <main style={{ fontFamily: 'system-ui', padding: 32 }}>
      <h1>StockProof</h1>
      <p>Backend: {status}</p>
      <Products />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)