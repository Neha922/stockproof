import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Login from './Login'
import Products from './Products'
import './styles.css'

function App() {
  const [token, setToken] = useState(sessionStorage.getItem('token'))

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
        <button onClick={logout}>Log out</button>
      </header>
      <main>
        <Products />
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)