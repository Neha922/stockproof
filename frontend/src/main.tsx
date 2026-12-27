import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Login from './Login'
import Products from './Products'
import Suppliers from './Suppliers'
import './styles.css'

function App() {
  const [token, setToken] = useState(sessionStorage.getItem('token'))
  const [page, setPage] = useState<'products' | 'suppliers'>('products')

  function login(value: string) {
    sessionStorage.setItem('token', value)
    setToken(value)
  }

  function logout() {
    sessionStorage.removeItem('token')
    setToken(null)
  }

  if (!token) {
    return (
      <div className="auth">
        <div>
          <h1>StockProof</h1>
          <p>Every stock change, on record.</p>
        </div>
        <Login onLogin={login} />
      </div>
    )
  }

  return (
    <>
      <header>
        <h1>StockProof</h1>
        <nav>
          <button className={page === 'products' ? 'active' : ''} onClick={() => setPage('products')}>Products</button>
          <button className={page === 'suppliers' ? 'active' : ''} onClick={() => setPage('suppliers')}>Suppliers</button>
        </nav>
        <button onClick={logout}>Log out</button>
      </header>
      <main>{page === 'products' ? <Products /> : <Suppliers />}</main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)