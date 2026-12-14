import { useState } from 'react'
import { Icon } from './ui.jsx'
import { EMPTY_DETAILS, StudentDetailsFields, checkDetails } from './StudentDetails.jsx'

const PORTALS = [
  { id: 'STUDENT', label: 'Student', icon: 'mortarboard-fill' },
  { id: 'STAFF', label: 'Staff', icon: 'person-workspace' },
  { id: 'ADMIN', label: 'Admin', icon: 'shield-lock-fill' },
]

const COPY = {
  STUDENT: {
    LOGIN: ['Welcome back', 'Sign in to report issues and follow them to resolution.'],
    REGISTER: ['Create your student account', 'Two quick steps, then you can start reporting right away.'],
    DETAILS: ['Your college details', 'Staff use these to reach you about the issues you report.'],
  },
  STAFF: {
    LOGIN: ['Staff sign in', 'Sign in to pick up issues and update their status.'],
    REGISTER: ['Request staff access', 'Your request goes to the administrator. You can sign in once it is approved.'],
  },
  ADMIN: {
    LOGIN: ['Admin sign in', 'Use the administrator credentials configured on the backend.'],
  },
}

export default function AuthScreen({ api, onAuthenticated, initialError = '' }) {
  const [portal, setPortal] = useState('STUDENT')
  const [mode, setMode] = useState('LOGIN')
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(initialError)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [details, setDetails] = useState(EMPTY_DETAILS)
  const [step, setStep] = useState(1)

  const choosePortal = id => {
    setPortal(id)
    setMode('LOGIN')
    setStep(1)
    setError('')
    setNotice('')
  }
  const switchMode = next => {
    setMode(next)
    setStep(1)
    setError('')
    setNotice('')
  }

  const studentSignup = portal === 'STUDENT' && mode === 'REGISTER'

  const submit = async e => {
    e.preventDefault()
    setError('')
    setNotice('')
    // Student sign-up: step 1 = account, step 2 = college details.
    if (studentSignup && step === 1) {
      setStep(2)
      return
    }
    if (studentSignup) {
      const problem = checkDetails(details)
      if (problem) { setError(problem); return }
    }
    setBusy(true)
    try {
      const registering = mode === 'REGISTER'
      const res = await api(registering ? '/auth/register' : '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registering
          ? { username: form.username.trim(), password: form.password, role: portal, ...(studentSignup ? { profile: details } : {}) }
          : { username: form.username.trim(), password: form.password }),
      })
      if (res && res.pending) {
        setMode('LOGIN')
        setForm({ username: res.username, password: '' })
        setNotice(res.message)
        return
      }
      if (!registering && ((portal === 'ADMIN') !== (res.role === 'ADMIN'))) {
        await api('/auth/logout', { method: 'POST', headers: { 'X-Auth-Token': res.token } })
        throw new Error(portal === 'ADMIN'
          ? 'These credentials are not an administrator account.'
          : 'Administrators must use Admin sign-in.')
      }
      setForm({ username: '', password: '' })
      setDetails(EMPTY_DETAILS)
      setStep(1)
      onAuthenticated(res)
    } catch (err) {
      const message = err.message || 'Authentication failed'
      // Account problems (e.g. username taken) are fixed on step 1.
      if (studentSignup && /username|password/i.test(message)) setStep(1)
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  const showDetails = studentSignup && step === 2
  const [title, lead] = (showDetails ? COPY.STUDENT.DETAILS : COPY[portal][mode]) || COPY[portal].LOGIN
  const submitLabel = mode === 'REGISTER'
    ? (portal === 'STAFF' ? 'Send request' : step === 1 ? 'Continue' : 'Create account')
    : 'Sign in'

  return (
    <div className="auth">
      <main className="auth-body">
        <section className="auth-card" aria-label="Sign in">
          <div className="auth-brand">
            <img src="/sist-logo.png" alt="Sathyabama Institute of Science and Technology logo" />
            <h1>Campus Pulse</h1>
            <p>Sathyabama Institute of Science and Technology</p>
          </div>

          <div className="auth-role">
          <p className="auth-label" id="role-label">I am a</p>
          <div className="role-switch" role="radiogroup" aria-labelledby="role-label">
            {PORTALS.map(p => (
              <button key={p.id} type="button" role="radio" aria-checked={portal === p.id}
                className={portal === p.id ? 'on' : ''} onClick={() => choosePortal(p.id)}>
                <Icon name={p.icon} />{p.label}
              </button>
            ))}
          </div>
          </div>

          <form className="auth-form" onSubmit={submit} key={`${portal}-${mode}`} noValidate={showDetails}>
            {studentSignup && (
              <ol className="signup-steps" aria-label="Sign-up steps">
                <li className={step === 1 ? 'on' : 'done'}><span>{step > 1 ? <Icon name="check2" /> : 1}</span>Account</li>
                <li className={step === 2 ? 'on' : ''}><span>2</span>College details</li>
              </ol>
            )}
            <div className="auth-form-head">
              <h2>{title}</h2>
              <p className="muted">{lead}</p>
            </div>

            {showDetails ? (
              <StudentDetailsFields value={details} onChange={next => { setDetails(next); setError('') }} />
            ) : (<>
            <label className="field">
              <span className="field-label">Username</span>
              <span className="input-wrap">
                <Icon name="person" />
                <input required autoFocus minLength={3} autoComplete="username"
                  placeholder={portal === 'STUDENT' ? 'e.g. your register number' : 'Your username'}
                  value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
              </span>
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <span className="input-wrap">
                <Icon name="lock" />
                <input required type={showPassword ? 'text' : 'password'} minLength={8}
                  autoComplete={mode === 'REGISTER' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'REGISTER' ? 'At least 8 characters' : 'Your password'}
                  value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                <button type="button" className="input-action" onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'}>
                  <Icon name={showPassword ? 'eye-slash' : 'eye'} />
                </button>
              </span>
            </label>
            </>)}

            {notice && <p className="form-notice" role="status"><Icon name="hourglass-split" />{notice}</p>}
            {error && <p className="form-error" role="alert"><Icon name="alert" />{error}</p>}

            <div className="auth-submit">
              {showDetails && (
                <button type="button" className="btn btn-ghost btn-lg" onClick={() => { setStep(1); setError('') }}>
                  <Icon name="arrow-left" />Back
                </button>
              )}
              <button type="submit" className="btn btn-accent btn-block btn-lg" disabled={busy}>
                {busy ? <span className="spinner sm" /> : null}
                {busy ? 'Please wait…' : submitLabel}
                {!busy && <Icon name="arrow-right" className="arrow" />}
              </button>
            </div>
          </form>

          <p className="auth-switch">
            {portal === 'ADMIN'
              ? <><Icon name="info-circle" />Admin accounts are set up on the server.</>
              : mode === 'LOGIN'
                ? <>{portal === 'STAFF' ? 'New staff member?' : 'New to Campus Pulse?'}{' '}
                    <button type="button" onClick={() => switchMode('REGISTER')}>{portal === 'STAFF' ? 'Request access' : 'Create an account'}</button></>
                : <>Already have an account?{' '}<button type="button" onClick={() => switchMode('LOGIN')}>Sign in</button></>}
          </p>
        </section>
      </main>

    </div>
  )
}
