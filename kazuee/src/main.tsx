import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { AuthProvider } from './lib/auth'
import { SettingsProvider } from './lib/settings'
import { VehiclesProvider } from './lib/vehicles'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary><AuthProvider><SettingsProvider><VehiclesProvider><App /></VehiclesProvider></SettingsProvider></AuthProvider></ErrorBoundary>
  </React.StrictMode>,
)
