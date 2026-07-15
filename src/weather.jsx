import { useEffect, useRef, useState } from 'react'
import './weather.css'

function getWeatherInfo(code) {
  switch (code) {
    case 0:
      return { description: 'Tiszta ég', emoji: '☀️' }
    case 1:
    case 2:
    case 3:
      return { description: 'Felhős', emoji: '⛅' }
    case 45:
    case 48:
      return { description: 'Ködös', emoji: '🌫️' }
    case 51:
    case 53:
    case 55:
      return { description: 'Szitálás', emoji: '🌦️' }
    case 61:
    case 63:
    case 65:
      return { description: 'Eső', emoji: '🌧️' }
    case 71:
    case 73:
    case 75:
      return { description: 'Havazás', emoji: '❄️' }
    case 95:
    case 96:
    case 99:
      return { description: 'Vihar', emoji: '⛈️' }
    default:
      return { description: 'Időjárás', emoji: '🌈' }
  }
}

function getBestLocationName(reverseData) {
  const address = reverseData?.address || {}

  return (
    address.city ||
    address.town ||
    address.village ||
    address.hamlet ||
    address.suburb ||
    address.county ||
    reverseData?.name ||
    'Budapest'
  )
}

export default function Weather({ onBack }) {
  const [query, setQuery] = useState('Budapest')
  const [weather, setWeather] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recentCities, setRecentCities] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [suppressSuggestions, setSuppressSuggestions] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const blurTimerRef = useRef(null)

  useEffect(() => {
    async function loadInitialLocation() {
      const fallbackToBudapest = async () => {
        setQuery('Budapest')
        await fetchWeather('Budapest')
      }

      if (!('geolocation' in navigator)) {
        await fallbackToBudapest()
        return
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords
            const reverseResponse = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=hu&zoom=18`,
            )
            const reverseData = await reverseResponse.json()
            const detectedCity = getBestLocationName(reverseData)

            setQuery(detectedCity)
            await fetchWeather(detectedCity, { latitude, longitude })
          } catch {
            await fallbackToBudapest()
          }
        },
        async () => {
          await fallbackToBudapest()
        },
        { enableHighAccuracy: true, timeout: 10000 },
      )
    }

    void loadInitialLocation()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const queryValue = query.trim()

    if (queryValue.length < 2 || suppressSuggestions || !inputFocused) {
      setSuggestions([])
      setSuppressSuggestions(false)
      return
    }

    async function fetchSuggestions() {
      try {
        const response = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            queryValue,
          )}&count=5&language=hu&format=json`,
          { signal: controller.signal },
        )
        const data = await response.json()
        const items = (data.results || [])
          .map((item) => {
            const label = item.name
            const country = item.country || ''
            return {
              query: label,
              display: `${label}${country ? `, ${country}` : ''}`,
            }
          })
          .filter((item) => item.display)
        setSuggestions(items)
      } catch {
        setSuggestions([])
      }
    }

    void fetchSuggestions()
    return () => controller.abort()
  }, [query, suppressSuggestions, inputFocused])

  async function refreshFromCurrentLocation() {
    if (!('geolocation' in navigator)) {
      setQuery('Budapest')
      await fetchWeather('Budapest')
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords
          const reverseResponse = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=hu&zoom=18`,
          )
          const reverseData = await reverseResponse.json()
          const detectedCity = getBestLocationName(reverseData)

          setQuery(detectedCity)
          await fetchWeather(detectedCity, { latitude, longitude })
        } catch {
          setQuery('Budapest')
          await fetchWeather('Budapest')
        }
      },
      async () => {
        setQuery('Budapest')
        await fetchWeather('Budapest')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  function saveRecentCity(cityName) {
    const cleanedName = cityName?.trim()
    if (!cleanedName) {
      return
    }

    setRecentCities((current) => {
      const next = [cleanedName, ...current.filter((item) => item !== cleanedName)]
      return next.slice(0, 3)
    })
  }

  async function fetchWeather(cityName, coordinates = null) {
    if (!cityName?.trim() && !coordinates) {
      setError('Írj be egy várost!')
      return
    }

    setLoading(true)
    setError('')

    try {
      let latitude
      let longitude
      let cityLabel = cityName
      let country = ''

      if (coordinates) {
        latitude = coordinates.latitude
        longitude = coordinates.longitude
      } else {
        const geoResponse = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`,
        )
        const geoData = await geoResponse.json()

        if (!geoData.results?.length) {
          setWeather(null)
          setError(`Nem találtam ilyen várost: ${cityName}`)
          return
        }

        ;({ latitude, longitude, name: cityLabel, country } = geoData.results[0])
        cityLabel = `${cityLabel}, ${country}`
      }

      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`,
      )
      const weatherData = await weatherResponse.json()

      const current = weatherData.current
      const info = getWeatherInfo(current.weather_code)

      saveRecentCity(cityLabel)

      setWeather({
        city: cityLabel,
        temperature: current.temperature_2m,
        windSpeed: current.wind_speed_10m,
        description: info.description,
        emoji: info.emoji,
        time: new Date().toLocaleTimeString('hu-HU', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
    } catch {
      setWeather(null)
      setError('Nem sikerült betölteni az időjárást. Próbáld újra.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    void fetchWeather(query)
  }

  return (
    <main className="weather-shell">
      <div className="header-row">
        <button type="button" className="back-button" onClick={onBack}>
          <span className="back-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" role="img">
              <path d="M12 3.2 4 9.5V20a1 1 0 0 0 1 1h4.5v-5.2h5V21H19a1 1 0 0 0 1-1V9.5L12 3.2Z" />
            </svg>
          </span>
        </button>
        <h1>Időjárás</h1>
      </div>

      <section className="weather-card">
        <p className="subtitle">
          Írd be a város nevét, és nézd meg az aktuális időjárást.
        </p>

        <div className="search-wrapper">
          <form className="search-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => {
                if (blurTimerRef.current) {
                  clearTimeout(blurTimerRef.current)
                }
                setInputFocused(true)
              }}
              onBlur={() => {
                blurTimerRef.current = window.setTimeout(() => {
                  setInputFocused(false)
                }, 150)
              }}
              placeholder="pl. Budapest"
              autoComplete="off"
            />
            <button type="submit" disabled={loading}>
              {loading ? 'Betöltés...' : 'Keresés'}
            </button>
          </form>

          {suggestions.length > 0 && inputFocused ? (
            <div className="suggestions-box">
              <ul>
                {suggestions.map((item) => (
                  <li key={item.display}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        if (blurTimerRef.current) {
                          clearTimeout(blurTimerRef.current)
                        }
                      }}
                      onClick={() => {
                        setQuery(item.display)
                        setSuggestions([])
                        setSuppressSuggestions(true)
                        setInputFocused(false)
                        void fetchWeather(item.query)
                      }}
                    >
                      {item.display}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {recentCities.length > 0 ? (
          <div className="recent-cities" aria-label="Legutóbbi városok">
            <p>Legutóbbi városok</p>
            <ul>
              {recentCities.map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(city)
                      void fetchWeather(city)
                    }}
                  >
                    {city}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <button
          type="button"
          className="location-button"
          onClick={() => {
            void refreshFromCurrentLocation()
          }}
          disabled={loading}
        >
          {loading ? 'Frissítés...' : 'Aktuális hely'}
        </button>

        {error ? <p className="error">{error}</p> : null}

        {weather ? (
          <div className="weather-result">
            <div className="weather-main">
              <div className="emoji" aria-hidden="true">
                {weather.emoji}
              </div>
              <div>
                <h2>{weather.city}</h2>
                <p className="temperature">{Math.round(weather.temperature)}°C</p>
                <p>{weather.description}</p>
              </div>
            </div>

            <div className="details">
              <p>Szél: {Math.round(weather.windSpeed)} km/h</p>
              <p>Frissítve: {weather.time}</p>
            </div>
          </div>
        ) : (
          !loading && <p className="hint">Válassz egy várost a kereséshez.</p>
        )}
      </section>
    </main>
  )
}
