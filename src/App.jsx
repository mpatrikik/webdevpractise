import { useState } from 'react'
import './App.css'
import Weather from './weather.jsx'

export default function App() {
  const [page, setPage] = useState('landing')

  if (page === 'weather') {
    return <Weather onBack={() => setPage('landing')} />
  }

  return (
    <main className="landing-shell">
      <section className="landing-card">
        <div className="landing-header">
          <span className="landing-badge">Bárakarmi</span>
          <h1>Heloszia ez itt egy ilyen üdvözlő cím izé</h1>
          <p>Válassz egyet. Egyelőre az időjárás rész működik, a többi később bővíthető.</p>
        </div>

        <div className="landing-grid">
          <button type="button" className="landing-tile" onClick={() => setPage('weather')}>
            <div>
              <h2>Időjárás</h2>
              <p>Keresd meg bármely város időjárását, és nézd meg az aktuális adatokat.</p>
            </div>
          </button>

          <button type="button" className="landing-tile landing-tile--disabled" disabled>
            <div>
              <h2>Jövőbeli panel</h2>
              <p>Itt majd valami új funkció jelenik meg.</p>
            </div>
          </button>

          <button type="button" className="landing-tile landing-tile--disabled" disabled>
            <div>
              <h2>Másik ötlet</h2>
              <p>Ez a terület később bővülhet további alkalmazásokkal.</p>
            </div>
          </button>
        </div>
      </section>
    </main>
  )
}
