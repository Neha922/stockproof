import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Login from './Login'
import Products from './Products'
import Suppliers from './Suppliers'
import PurchaseOrders from './PurchaseOrders'
import Invoices from './Invoices'
import './styles.css'

const pages = { products: 'Products', suppliers: 'Suppliers', orders: 'Orders', invoices: 'Invoices' }

function App() {
  const [token, setToken] = useState(sessionStorage.getItem('token'))
  const [page, setPage] = useState<keyof typeof pages>('products')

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
          {(Object.keys(pages) as (keyof typeof pages)[]).map((key) => (
            <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}>{pages[key]}</button>
          ))}
        </nav>
        <button onClick={logout}>Log out</button>
      </header>
      <main>
        {page === 'products' && <Products />}
        {page === 'suppliers' && <Suppliers />}
        {page === 'orders' && <PurchaseOrders />}
        {page === 'invoices' && <Invoices />}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)