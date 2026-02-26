import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ClerkProvider,
  SignedIn,
  SignedOut,
  SignInButton,
  SignUpButton,
} from '@clerk/clerk-react'
import './index.css'
import App from './App.jsx'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in your environment.')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <SignedIn>
        <App />
      </SignedIn>
      <SignedOut>
        <div className="auth-shell">
          <div className="auth-card">
            <h2>Welcome to the citizen platform</h2>
            <p className="muted">
              Please sign in with Clerk to continue and then choose a role inside the app.
            </p>
            <SignInButton mode="modal">
              <button className="btn primary full-width" type="button">
                Sign in
              </button>
            </SignInButton>
            <div style={{ marginTop: '0.75rem' }}>
              <SignUpButton mode="modal">
                <button className="btn subtle full-width" type="button">
                  Create an account
                </button>
              </SignUpButton>
            </div>
          </div>
        </div>
      </SignedOut>
    </ClerkProvider>
  </StrictMode>,
)
