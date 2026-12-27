import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import Login from './Login'
import Products from './Products'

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

  return (
    <main style={{ fontFamily: 'system-ui', padding: 32 }}>
      <h1>StockProof</h1>
      {token ? (
        <>
          <button onClick={logout}>Log out</button>
          <Products />
        </>
      ) : (
        <Login onLogin={login} />
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)