import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info, Mail } from 'lucide-react'
import { Check } from './kit/parts/Check'
import { Spinner } from './kit/parts/Spinner'
import { copy, languages, type Language } from './account-copy'
import './account.css'
import { AccountDemo, demoLabel } from './account-demo/AccountDemo'

type Account = { id: string; email: string }
type Mode = 'signin' | 'signup'
type Session = { account: Account | null; error?: string }

const logo = new URL('../../flutter_app/assets/images/medvaani_logo.png', import.meta.url).href
const address = new URL(window.location.href)
const requestedLanguage = address.searchParams.get('lang')
const language: Language = languages.find(code => code === requestedLanguage) ?? 'en'
const t = copy[language]
const walkthrough = address.searchParams.has('demo')
const enteredFromApp = address.searchParams.get('from') === 'app'
const demoHref = `/account?demo=1&lang=${language}`

function announceSessionChange() {
  try { localStorage.setItem('medvaani-session-change', String(Date.now())) } catch {}
}
document.documentElement.lang = language

async function request(action: 'session' | Mode | 'signout', credentials?: { email: string; password: string }): Promise<Session> {
  const response = await fetch(`/api/auth/${action}`, {
    method: action === 'session' ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    ...(credentials && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials) }),
  })
  if (response.status === 204) return { account: null }
  const data: Session = await response.json()
  return response.ok ? data : { account: null, error: data.error || 'request_failed' }
}

function AccountPage() {
  const [mode, setMode] = useState<Mode>(address.searchParams.get('mode') === 'signup' ? 'signup' : 'signin')
  const [account, setAccount] = useState<Account | null>(null)
  const [availability, setAvailability] = useState<'checking' | 'available' | 'unavailable'>('checking')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const creating = mode === 'signup'

  useEffect(() => {
    let disposed = false
    request('session').then(result => {
      if (disposed) return
      setAccount(result.account)
      setAvailability(result.error ? 'unavailable' : 'available')
    }, () => {
      if (!disposed) setAvailability('unavailable')
    })
    return () => { disposed = true }
  }, [])

  const title = account ? t.signedIn : creating ? t.create : t.signIn
  useEffect(() => { document.title = `MedVaani · ${title}` }, [title])

  function switchMode() {
    const next = creating ? 'signin' : 'signup'
    address.searchParams.set('mode', next)
    window.history.replaceState(null, '', address)
    setMode(next)
    setPassword('')
    setVisible(false)
    setError('')
    heading.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || availability !== 'available') return
    setBusy(true)
    setError('')
    try {
      const result = await request(mode, { email: email.trim(), password })
      if (!result.account) {
        setError(result.error ?? 'request_failed')
        return
      }
      announceSessionChange()
      if (enteredFromApp) {
        window.location.replace('/')
        return
      }
      setAccount(result.account)
      setPassword('')
      setVisible(false)
      heading.current?.focus()
    } catch {
      setError('request_failed')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await request('signout')
      if (result.error) {
        setError(result.error)
        return
      }
      announceSessionChange()
      setAccount(null)
      setEmail('')
      heading.current?.focus()
    } catch {
      setError('request_failed')
    } finally {
      setBusy(false)
    }
  }

  const errorText = error ? t.errors[error] ?? t.errors.request_failed : ''
  const disabled = availability !== 'available' || busy
  return (
    <main className="account-shell">
      {account && <a href="/" className="back-link"><ArrowLeft aria-hidden size={18} />{t.back}</a>}
      <div className="account-layout">
        <div className="brand-panel">
          <img src={logo} width={1254} height={1254} alt="MedVaani" className="brand-logo" />
        </div>
        <div className="form-panel">
          {account && <Check className="signed-check" on size={38} aria-hidden />}
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          <p className="description">{account ? t.signedInAs : creating ? t.createDescription : t.signInDescription}</p>

          {account ? (
            <div className="signed-state">
              <div className="account-email"><Mail aria-hidden size={20} /><span>{account.email}</span></div>
              <div className="feedback" aria-live="polite">{errorText}</div>
              <a className="primary-button" href="/">{t.open}<ArrowRight aria-hidden size={18} /></a>
              <button type="button" className="quiet-button" onClick={signOut} disabled={busy}>
                {busy && <Spinner size={16} />}{busy ? t.working : t.signOut}
              </button>
            </div>
          ) : (
            <>
              {availability === 'unavailable' && (
                <div className="account-notice" role="status">
                  <Info aria-hidden size={19} /><span>{t.preview}</span>
                </div>
              )}
              <form onSubmit={submit} aria-busy={busy}>
                <div className="field">
                  <label htmlFor="account-email">{t.email}</label>
                  <input id="account-email" type="email" name="email" autoComplete="username" required
                    maxLength={254} value={email} disabled={availability === 'unavailable'} onChange={event => { setEmail(event.target.value); setError('') }} />
                </div>
                <div className="field password-field">
                  <label htmlFor="account-password">{t.password}</label>
                  <div className="password-control">
                    <input id="account-password" type={visible ? 'text' : 'password'} name="password"
                      autoComplete={creating ? 'new-password' : 'current-password'} required
                      disabled={availability === 'unavailable'}
                      minLength={creating ? 12 : undefined} maxLength={128} value={password}
                      aria-describedby={creating ? 'password-hint' : undefined}
                      onChange={event => { setPassword(event.target.value); setError('') }} />
                    <button className="password-toggle" type="button" disabled={availability === 'unavailable'}
                      onClick={() => setVisible(!visible)}
                      aria-label={visible ? t.hidePassword : t.showPassword} title={visible ? t.hidePassword : t.showPassword}>
                      {visible ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
                    </button>
                  </div>
                  {creating && <div className="hint" id="password-hint">{t.hint}</div>}
                </div>
                <div className="feedback" aria-live="polite">{errorText}</div>
                <button className="primary-button" type="submit" disabled={disabled}>
                  {busy && <Spinner size={16} />}
                  {availability === 'checking' || busy ? t.working : creating ? t.create : t.signIn}
                </button>
              </form>
              <div className="form-footer">
                <span>{creating ? t.haveAccount : t.newHere}</span>
                <button type="button" className="inline-link" onClick={switchMode} disabled={busy}>
                  {creating ? t.signIn : t.create}
                </button>
              </div>
              <a href={demoHref} className="account-demo-link">{demoLabel(language)}</a>
            </>
          )}
        </div>
      </div>
    </main>
  )
}

if (walkthrough) document.title = 'MedVaani · ' + demoLabel(language)
createRoot(document.getElementById('root')!).render(
  walkthrough ? <AccountDemo language={language} logo={logo} /> : <AccountPage />,
)
