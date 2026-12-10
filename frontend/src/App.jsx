import { useEffect, useState, useCallback, useMemo } from 'react'
import { SATHYABAMA_PLACE_GROUPS, COMMON_ROOM_SUGGESTIONS, isClassPlace, PROBLEM_TYPES } from './sathyabamaPlaces.js'

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '') + '/api'
const AUTH_TOKEN_KEY = 'campuspulse_auth_token'
const ROLE_STORAGE_KEY = 'campuspulse_role'
const USERNAME_STORAGE_KEY = 'campuspulse_username'
const ROLES = [
  { id: 'STUDENT', label: '🎓 Student' },
  { id: 'STAFF', label: '👨‍🏫 Staff' },
  { id: 'ADMIN', label: '🛡️ Admin' },
]

async function api(path, options) {
  const res = await fetch(API_BASE + path, options)
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  if (!res.ok) {
    const message = (data && (data.error || data.message)) || `Request failed (${res.status})`
    throw new Error(message)
  }
  return data
}

const COLORS = { CRITICAL: '#dc2626', HIGH: '#ea580c', MEDIUM: '#ca8a04', LOW: '#16a34a' }
const PRIORITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }
const trackingId = id => `CP-${String(id).padStart(6, '0')}`

export default function App() {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY) || '')
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_STORAGE_KEY) || '')
  const [username, setUsername] = useState(() => localStorage.getItem(USERNAME_STORAGE_KEY) || '')
  const [authMode, setAuthMode] = useState('LOGIN')
  const [loginType, setLoginType] = useState('USER')
  const [authForm, setAuthForm] = useState({ username: '', password: '', role: 'STUDENT' })
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const [issues, setIssues] = useState([])
  const [stats, setStats] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [filter, setFilter] = useState('ALL')
  const [locationFilter, setLocationFilter] = useState('')
  const [form, setForm] = useState({ problemType: '', title: '', description: '', place: '', customPlace: '', room: '', photoDataUrl: '', photoName: '' })
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [connected, setConnected] = useState(false)

  const admin = role === 'ADMIN' && Boolean(authToken)
  const canManage = (role === 'ADMIN' || role === 'STAFF') && Boolean(authToken)

  const load = useCallback(async () => {
    try {
      const [issueList, statData] = await Promise.all([api('/issues'), api('/stats')])
      setIssues(Array.isArray(issueList) ? issueList : [])
      setStats(statData)
      setConnected(true)
      setError('')
    } catch (err) {
      setConnected(false)
      setError(err.message || 'Unable to reach backend server on port 8080')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadNotifications = useCallback(async () => {
    if (!admin) return
    try {
      const items = await api('/notifications', { headers: { 'X-Auth-Token': authToken } })
      setNotifications(Array.isArray(items) ? items : [])
    } catch (err) {
      setError(err.message || 'Unable to load notifications')
    }
  }, [admin, authToken])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!admin) {
      setNotifications([])
      setNotificationsOpen(false)
      return
    }
    loadNotifications()
    const timer = window.setInterval(loadNotifications, 15000)
    return () => window.clearInterval(timer)
  }, [admin, loadNotifications])

  useEffect(() => {
    if (authToken) {
      api('/auth/verify', { headers: { 'X-Auth-Token': authToken } }).catch(() => {
        localStorage.removeItem(AUTH_TOKEN_KEY)
        localStorage.removeItem(ROLE_STORAGE_KEY)
        localStorage.removeItem(USERNAME_STORAGE_KEY)
        setAuthToken('')
        setRole('')
        setUsername('')
        setLoginError('Session expired. Please sign in again.')
      })
    }
  }, [authToken])

  const submitAuth = async e => {
    e.preventDefault()
    setLoggingIn(true)
    setLoginError('')
    try {
      const path = authMode === 'REGISTER' ? '/auth/register' : '/auth/login'
      const body = authMode === 'REGISTER'
        ? { username: authForm.username.trim(), password: authForm.password, role: authForm.role }
        : { username: authForm.username.trim(), password: authForm.password }
      const res = await api(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (authMode === 'LOGIN' && ((loginType === 'ADMIN') !== (res.role === 'ADMIN'))) {
        await api('/auth/logout', { method: 'POST', headers: { 'X-Auth-Token': res.token } })
        throw new Error(loginType === 'ADMIN'
          ? 'These credentials are not an administrator account.'
          : 'Administrators must use Admin sign-in.')
      }
      localStorage.setItem(AUTH_TOKEN_KEY, res.token)
      localStorage.setItem(ROLE_STORAGE_KEY, res.role)
      localStorage.setItem(USERNAME_STORAGE_KEY, res.username)
      setAuthToken(res.token)
      setRole(res.role)
      setUsername(res.username)
      setAuthForm({ username: '', password: '', role: 'STUDENT' })
      setError('')
    } catch (err) {
      setLoginError(err.message || 'Authentication failed')
    } finally {
      setLoggingIn(false)
    }
  }

  const logout = async () => {
    if (authToken) {
      api('/auth/logout', { method: 'POST', headers: { 'X-Auth-Token': authToken } }).catch(() => {})
    }
    localStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(ROLE_STORAGE_KEY)
    localStorage.removeItem(USERNAME_STORAGE_KEY)
    setAuthToken('')
    setRole('')
    setUsername('')
    setNotifications([])
    setNotificationsOpen(false)
    setLoginError('')
    setMsg('')
    setError('')
    setForm({ problemType: '', title: '', description: '', place: '', customPlace: '', room: '', photoDataUrl: '', photoName: '' })
  }

  const markNotificationRead = async notification => {
    try {
      const updated = await api(`/notifications/${notification.id}/read`, {
        method: 'PATCH',
        headers: { 'X-Auth-Token': authToken },
      })
      setNotifications(items => items.map(item => item.id === updated.id ? updated : item))
    } catch (err) {
      setError(err.message || 'Unable to mark notification as read')
    }
  }

  const openNotification = async notification => {
    await markNotificationRead(notification)
    setFilter('ALL')
    setLocationFilter(trackingId(notification.issueId))
    setNotificationsOpen(false)
  }

  const markAllNotificationsRead = async () => {
    try {
      await api('/notifications/read-all', {
        method: 'PATCH',
        headers: { 'X-Auth-Token': authToken },
      })
      setNotifications(items => items.map(item => ({ ...item, read: true })))
    } catch (err) {
      setError(err.message || 'Unable to mark notifications as read')
    }
  }

  const selectedProblem = PROBLEM_TYPES.find(p => p.id === form.problemType) || null
  const needsClassNumber = isClassPlace(form.place)

  const submit = async e => {
    e.preventDefault()
    if (!role) {
      setError('Please select your role (Student, Staff, or Admin) first.')
      return
    }
    if (!form.problemType) {
      setError('Please select a Problem Type first.')
      return
    }
    const basePlace = form.place === 'OTHER' ? form.customPlace.trim() : form.place.trim()
    const rawRoom = form.room.trim()
    if (!form.title.trim() || !basePlace || !form.description.trim()) {
      setError('Title, Sathyabama campus place, and description are required.')
      return
    }
    if (needsClassNumber && !rawRoom) {
      setError(`Please enter the class number for ${basePlace}.`)
      return
    }
    const formattedRoom = needsClassNumber && /^\d+[A-Za-z]?$/.test(rawRoom) ? `Class ${rawRoom}` : rawRoom
    const location = formattedRoom ? `${basePlace} — ${formattedRoom}` : basePlace
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      location,
      category: form.problemType,
      reportedBy: role,
      photoDataUrl: form.photoDataUrl,
      photoName: form.photoName,
    }
    setSubmitting(true)
    setError('')
    try {
      const i = await api('/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Auth-Token': authToken },
        body: JSON.stringify(payload),
      })
      setMsg(`Tracking ID: ${trackingId(i.id)} • Reported (${i.category}) • Priority ${i.priority}`
        + (i.upvotes > 0 ? ' (merged with existing report)' : ''))
      setForm({ problemType: '', title: '', description: '', place: '', customPlace: '', room: '', photoDataUrl: '', photoName: '' })
      await load()
    } catch (err) {
      setError(err.message || 'Failed to submit issue')
    } finally {
      setSubmitting(false)
    }
  }

  const upvote = async id => {
    try {
      await api(`/issues/${id}/upvote`, {
        method: 'POST',
        headers: { 'X-Auth-Token': authToken },
      })
      await load()
    } catch (err) {
      setError(err.message || 'Failed to upvote issue')
    }
  }

  const setStatus = async (id, v) => {
    try {
      await api(`/issues/${id}/status?value=${encodeURIComponent(v)}`, {
        method: 'PATCH',
        headers: { 'X-Auth-Token': authToken },
      })
      await Promise.all([load(), loadNotifications()])
    } catch (err) {
      setError(err.message || 'Failed to update status')
    }
  }

  const remove = async id => {
    try {
      await api(`/issues/${id}`, {
        method: 'DELETE',
        headers: { 'X-Auth-Token': authToken },
      })
      await Promise.all([load(), loadNotifications()])
    } catch (err) {
      setError(err.message || 'Failed to delete issue')
    }
  }

  const locQuery = locationFilter.trim().toLowerCase()
  const shown = issues.filter(i => {
    const statusOk = filter === 'ALL' || i.status === filter
    const locOk = !locQuery
      || (i.location || '').toLowerCase().includes(locQuery)
      || (i.title || '').toLowerCase().includes(locQuery)
      || (i.reportedBy || '').toLowerCase().includes(locQuery)
      || trackingId(i.id).toLowerCase().includes(locQuery)
      || String(i.id).includes(locQuery)
    return statusOk && locOk
  })

  const analytics = useMemo(() => {
    const now = new Date()
    const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const trend = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now)
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - (6 - index))
      return {
        key: dayKey(date),
        label: date.toLocaleDateString(undefined, { weekday: 'short' }),
        count: 0,
      }
    })
    const trendByDay = new Map(trend.map(day => [day.key, day]))
    const statusCounts = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 }
    const categoryCounts = {}
    const priorityCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 }
    const locationCounts = {}
    const activeIssues = []

    issues.forEach(issue => {
      const status = (issue.status || 'OPEN').toUpperCase()
      if (Object.prototype.hasOwnProperty.call(statusCounts, status)) statusCounts[status] += 1
      const category = issue.category || 'GENERAL'
      categoryCounts[category] = (categoryCounts[category] || 0) + 1
      const priority = priorityCounts[issue.priority] == null ? 'LOW' : issue.priority
      priorityCounts[priority] += 1
      const location = (issue.location || 'Unspecified').split('—')[0].trim() || 'Unspecified'
      locationCounts[location] = (locationCounts[location] || 0) + 1

      const createdAt = issue.createdAt ? new Date(issue.createdAt) : null
      if (createdAt && Number.isFinite(createdAt.getTime())) {
        const trendDay = trendByDay.get(dayKey(createdAt))
        if (trendDay) trendDay.count += 1
      }
      if (status !== 'RESOLVED') {
        activeIssues.push({
          issue,
          ageHours: createdAt && Number.isFinite(createdAt.getTime())
            ? Math.max(0, (now.getTime() - createdAt.getTime()) / 3600000)
            : null,
        })
      }
    })

    const byPriority = [...activeIssues].sort((a, b) =>
      (PRIORITY_RANK[b.issue.priority] || 0) - (PRIORITY_RANK[a.issue.priority] || 0)
      || (b.issue.score || 0) - (a.issue.score || 0))
    const resolved = statusCounts.RESOLVED
    return {
      total: issues.length,
      active: activeIssues.length,
      resolved,
      resolutionRate: issues.length ? Math.round((resolved / issues.length) * 100) : 0,
      critical: activeIssues.filter(({ issue }) => issue.priority === 'CRITICAL').length,
      trend,
      maxTrend: Math.max(1, ...trend.map(day => day.count)),
      statuses: Object.entries(statusCounts).map(([label, count]) => ({ label: label.replace('_', ' '), count })),
      categories: Object.entries(categoryCounts).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
      priorities: Object.entries(priorityCounts).map(([label, count]) => ({ label, count })),
      maxCategory: Math.max(1, ...Object.values(categoryCounts)),
      topLocations: Object.entries(locationCounts).map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count).slice(0, 5),
      urgentIssues: byPriority.filter(({ issue }) => ['CRITICAL', 'HIGH'].includes(issue.priority)).slice(0, 5),
      agingIssues: [...activeIssues].filter(item => item.ageHours != null)
        .sort((a, b) => b.ageHours - a.ageHours).slice(0, 5),
    }
  }, [issues])

  if (!role) {
    return (
      <div className="wrap login-wrap">
        <div className="card login-card">
          <h1 className="brand"><img src="/sist-logo.png" alt="Sathyabama Institute logo" /> Campus Pulse</h1>
          <small>Sathyabama Institute of Science and Technology</small>
          <div className="auth-tabs" role="tablist" aria-label="Sign-in type">
            <button type="button" className={loginType === 'USER' ? 'on' : ''} onClick={() => { setLoginType('USER'); setAuthMode('LOGIN'); setLoginError('') }}>
              Student / Staff
            </button>
            <button type="button" className={loginType === 'ADMIN' ? 'on' : ''} onClick={() => { setLoginType('ADMIN'); setAuthMode('LOGIN'); setLoginError('') }}>
              Admin
            </button>
          </div>
          <form className="admin-login-form" onSubmit={submitAuth}>
            <h2>{authMode === 'REGISTER' ? 'Create Account' : loginType === 'ADMIN' ? 'Admin Sign In' : 'Sign In'}</h2>
            <p className="muted">
              {authMode === 'REGISTER'
                ? 'Register as a Student or Staff member.'
                : loginType === 'ADMIN'
                  ? 'Sign in with the administrator credentials configured on the backend.'
                  : 'Sign in with your Student or Staff account.'}
            </p>
            <input
              required
              autoFocus
              minLength={3}
              placeholder="Username"
              value={authForm.username}
              onChange={e => setAuthForm({ ...authForm, username: e.target.value })}
            />
            <input
              required
              type="password"
              minLength={8}
              placeholder="Password"
              value={authForm.password}
              onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
            />
            {authMode === 'REGISTER' && (
              <select
                required
                value={authForm.role}
                onChange={e => setAuthForm({ ...authForm, role: e.target.value })}
              >
                <option value="STUDENT">🎓 Student</option>
                <option value="STAFF">👨‍🏫 Staff</option>
              </select>
            )}
            {loginError && <p className="error-text" role="alert">{loginError}</p>}
            <button type="submit" disabled={loggingIn}>
              {loggingIn ? 'Please wait...' : authMode === 'REGISTER' ? 'Create Account' : 'Sign In'}
            </button>
            {loginType === 'USER' && (authMode === 'LOGIN' || authMode === 'REGISTER') && <button
              type="button"
              className="ghost"
              onClick={() => {
                setAuthMode(authMode === 'REGISTER' ? 'LOGIN' : 'REGISTER')
                setLoginError('')
              }}
            >
              {authMode === 'REGISTER' ? 'Already have an account? Sign in' : 'New user? Create an account'}
            </button>}
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="wrap">
      <header>
        <div>
          <div className="row">
            <h1 className="brand"><img src="/sist-logo.png" alt="Sathyabama Institute logo" /> {admin ? 'Admin Console' : 'Campus Pulse'}</h1>
            <span className={`status-pill ${connected ? 'ok' : 'down'}`}>
              {connected ? 'Backend connected' : 'Backend offline'}
            </span>
          </div>
          <small>{admin ? 'Campus issue management dashboard' : 'Sathyabama Institute of Science and Technology — Campus Issue Tracker'}</small>
        </div>
        <div className="row">
          {admin && (
            <div className="notification-menu">
              <button
                type="button"
                className="notification-trigger"
                aria-label={`Notifications, ${notifications.filter(item => !item.read).length} unread`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen(open => !open)}
              >
                <span aria-hidden="true">🔔</span>
                <span>Notifications</span>
                {notifications.some(item => !item.read) && (
                  <span className="notification-count">
                    {notifications.filter(item => !item.read).length}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <section className="notification-panel" aria-label="Admin notifications">
                  <div className="notification-panel-header">
                    <h2>Notifications</h2>
                    <button
                      type="button"
                      className="ghost"
                      disabled={!notifications.some(item => !item.read)}
                      onClick={markAllNotificationsRead}
                    >
                      Mark all read
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="notifications-empty">No notifications yet.</p>
                  ) : (
                    <ul className="notification-list">
                      {notifications.map(item => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`notification-item ${item.read ? 'read' : 'unread'}`}
                            onClick={() => openNotification(item)}
                          >
                            <span className="notification-type">
                              {item.type === 'STATUS_CHANGED' ? 'Status update'
                                : item.type === 'HIGH_PRIORITY_ISSUE' ? 'Priority alert'
                                  : 'New complaint'}
                            </span>
                            <span>{item.message}</span>
                            <small>{new Date(item.createdAt).toLocaleString()}</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}
          <span className="role-badge">
            {ROLES.find(r => r.id === role)?.label || role}
            {username ? ` · ${username}` : ''}
          </span>
          <button type="button" className="ghost" onClick={logout}>Logout</button>
        </div>
      </header>

      {error && (
        <div className="error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={load}>Retry</button>
        </div>
      )}

      {admin && (
        <section className="admin-welcome">
          <div>
            <h2>Issue Management</h2>
            <p>Review reports, update their status, and remove inappropriate or duplicate issues.</p>
          </div>
          <span className={`status-pill ${connected ? 'ok' : 'down'}`}>
            {connected ? 'System online' : 'System offline'}
          </span>
        </section>
      )}

      {stats && !admin && (
        <section className="stats">
          {[['Total', stats.total], ['Open', stats.open], ['In progress', stats.inProgress], ['Resolved', stats.resolved], ['Critical', stats.critical]]
            .map(([k, v]) => <div key={k} className="stat"><b>{v}</b><span>{k}</span></div>)}
        </section>
      )}

      {admin && (
        <section className="analytics-dashboard" aria-labelledby="analytics-title">
          <div className="analytics-heading">
            <div>
              <h2 id="analytics-title">Analytics overview</h2>
              <p>Live insights from all campus reports</p>
            </div>
            <span>{issues.length} total reports</span>
          </div>
          <div className="analytics-kpis">
            <div className="analytics-kpi"><span>Total reports</span><strong>{analytics.total}</strong></div>
            <div className="analytics-kpi"><span>Active reports</span><strong>{analytics.active}</strong></div>
            <div className="analytics-kpi"><span>Resolved</span><strong>{analytics.resolved}</strong></div>
            <div className="analytics-kpi"><span>Resolution rate</span><strong>{analytics.resolutionRate}%</strong></div>
            <div className="analytics-kpi urgent"><span>Critical active</span><strong>{analytics.critical}</strong></div>
          </div>

          <div className="analytics-grid">
            <section className="analytics-panel">
              <h3>Report volume · last 7 days</h3>
              <div className="trend-chart">
                {analytics.trend.map(day => (
                  <div className="trend-day" key={day.key}>
                    <strong>{day.count}</strong>
                    <div className="trend-track">
                      <span style={{ height: `${day.count ? Math.max(8, (day.count / analytics.maxTrend) * 100) : 0}%` }} />
                    </div>
                    <small>{day.label}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="analytics-panel">
              <h3>Status breakdown</h3>
              <div className="analytics-bars">
                {analytics.statuses.map(item => (
                  <div className="analytics-bar-row" key={item.label}>
                    <span>{item.label}</span>
                    <div className="analytics-bar-track">
                      <i style={{ width: `${analytics.total ? (item.count / analytics.total) * 100 : 0}%` }} />
                    </div>
                    <b>{item.count}</b>
                  </div>
                ))}
              </div>
            </section>

            <section className="analytics-panel">
              <h3>Reports by category</h3>
              {analytics.categories.length ? (
                <div className="analytics-bars">
                  {analytics.categories.map(item => (
                    <div className="analytics-bar-row" key={item.label}>
                      <span>{item.label}</span>
                      <div className="analytics-bar-track">
                        <i style={{ width: `${(item.count / analytics.maxCategory) * 100}%` }} />
                      </div>
                      <b>{item.count}</b>
                    </div>
                  ))}
                </div>
              ) : <p className="analytics-empty">No reports yet.</p>}
            </section>

            <section className="analytics-panel">
              <h3>Priority distribution</h3>
              <div className="priority-summary">
                {analytics.priorities.map(item => (
                  <div className="priority-summary-item" key={item.label}>
                    <span className="priority-dot" style={{ background: COLORS[item.label] }} />
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="analytics-panel">
              <h3>Top reported locations</h3>
              {analytics.topLocations.length ? (
                <ol className="analytics-rank-list">
                  {analytics.topLocations.map(item => (
                    <li key={item.label}><span>{item.label}</span><strong>{item.count}</strong></li>
                  ))}
                </ol>
              ) : <p className="analytics-empty">No location data yet.</p>}
            </section>

            <section className="analytics-panel">
              <h3>High-priority active reports</h3>
              {analytics.urgentIssues.length ? (
                <ul className="analytics-issue-list">
                  {analytics.urgentIssues.map(({ issue }) => (
                    <li key={issue.id}>
                      <div><strong>{issue.title}</strong><small>{trackingId(issue.id)} · {issue.location}</small></div>
                      <span className="analytics-priority" style={{ color: COLORS[issue.priority] }}>{issue.priority}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="analytics-empty">No high-priority active reports.</p>}
            </section>

            <section className="analytics-panel aging-panel">
              <h3>Oldest unresolved reports</h3>
              {analytics.agingIssues.length ? (
                <ul className="analytics-issue-list">
                  {analytics.agingIssues.map(({ issue, ageHours }) => (
                    <li key={issue.id}>
                      <div><strong>{issue.title}</strong><small>{trackingId(issue.id)} · {(issue.status || 'OPEN').replace('_', ' ')}</small></div>
                      <span>{ageHours < 1 ? '<1h' : ageHours < 24 ? `${Math.floor(ageHours)}h` : `${Math.floor(ageHours / 24)}d`}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="analytics-empty">No unresolved reports.</p>}
            </section>
          </div>
        </section>
      )}

      {!admin && <form className="card" onSubmit={submit}>
        <div className="row">
          <h2>Report a campus issue</h2>
          {form.problemType && (
            <button
              type="button"
              className="ghost"
              onClick={() => setForm({ ...form, problemType: '', title: '' })}
            >
              Change problem type
            </button>
          )}
        </div>

        <label className="step-label">1. Select Problem Type</label>
        <div className="type-grid">
          {PROBLEM_TYPES.map(pt => (
            <button
              type="button"
              key={pt.id}
              className={`type-btn ${form.problemType === pt.id ? 'active' : ''}`}
              onClick={() => setForm({ ...form, problemType: pt.id })}
            >
              {pt.label}
            </button>
          ))}
        </div>

        {selectedProblem ? (
          <>
            <label className="step-label">2. Quick Issue Options (optional — or type your own below)</label>
            <div className="preset-row">
              {selectedProblem.presets.map(preset => (
                <button
                  type="button"
                  key={preset}
                  className={`chip ${form.title === preset ? 'active' : ''}`}
                  onClick={() => setForm({ ...form, title: preset })}
                >
                  {preset}
                </button>
              ))}
            </div>

            <input
              required
              placeholder="Issue Title"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
            />

            <div className="loc-grid">
              <select required value={form.place} onChange={e => setForm({ ...form, place: e.target.value })}>
                <option value="">Select Sathyabama Block / Hostel / Wi-Fi Zone...</option>
                {SATHYABAMA_PLACE_GROUPS.map(g => (
                  <optgroup key={g.zone} label={g.zone}>
                    {g.places.map(p => <option key={p} value={p}>{p}</option>)}
                  </optgroup>
                ))}
                <option value="OTHER">Other / Custom Campus Place...</option>
              </select>
              <input
                className={needsClassNumber && !form.room.trim() ? 'need-class' : ''}
                required={needsClassNumber}
                list="sathyabama-rooms"
                placeholder={needsClassNumber ? 'Enter Class Number * (e.g. 204, Lab 2)' : 'Room / Floor / Wing (optional)'}
                value={form.room}
                onChange={e => setForm({ ...form, room: e.target.value })}
              />
              <datalist id="sathyabama-rooms">
                {COMMON_ROOM_SUGGESTIONS.map(r => <option key={r} value={r} />)}
              </datalist>
            </div>
            {needsClassNumber && (
              <small className="hint">Class number is required for {form.place} (e.g. 204, Room 302, Lab 1).</small>
            )}
            {form.place === 'OTHER' && (
              <input
                required
                placeholder="Enter specific Sathyabama block, lab, or area name"
                value={form.customPlace}
                onChange={e => setForm({ ...form, customPlace: e.target.value })}
              />
            )}
            <textarea required rows="3" placeholder="Describe the problem" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            <div className="photo-field">
              <label htmlFor="issue-photo">Photo (optional)</label>
              <input
                id="issue-photo"
                type="file"
                accept="image/*"
                onChange={e => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  if (!file.type.startsWith('image/')) {
                    setError('Please select an image file.')
                    e.target.value = ''
                    return
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    setError('Photo must be smaller than 2 MB.')
                    e.target.value = ''
                    return
                  }
                  const reader = new FileReader()
                  reader.onload = () => setForm(prev => ({
                    ...prev,
                    photoDataUrl: typeof reader.result === 'string' ? reader.result : '',
                    photoName: file.name,
                  }))
                  reader.readAsDataURL(file)
                }}
              />
              {form.photoDataUrl && (
                <div className="photo-preview">
                  <img src={form.photoDataUrl} alt={form.photoName || 'Issue photo preview'} />
                  <button type="button" className="ghost" onClick={() => setForm({ ...form, photoDataUrl: '', photoName: '' })}>
                    Remove photo
                  </button>
                </div>
              )}
            </div>
            <button disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Issue'}</button>
          </>
        ) : (
          <p className="muted">Choose a problem type above to enter your issue details.</p>
        )}
        {msg && <p className="msg">{msg}</p>}
      </form>}

      <div className="filter-bar">
        {admin && <strong>Manage reports</strong>}
        <div className="tabs">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map(s =>
            <button key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>{s.replace('_', ' ')}</button>)}
        </div>
        <input
          className="search"
          type="search"
          placeholder="Search tracking ID, block, room, Wi-Fi, or role..."
          value={locationFilter}
          onChange={e => setLocationFilter(e.target.value)}
        />
      </div>

      {loading && <p className="empty">Loading issues...</p>}

      {!loading && shown.map(i => (
        <article key={i.id} className="card issue" style={{ borderLeft: `6px solid ${COLORS[i.priority] || '#6b7280'}` }}>
          <div className="row">
            <h3>{i.title}</h3>
            <span className="badge" style={{ background: COLORS[i.priority] || '#6b7280' }}>{i.priority} · {Math.round(i.score ?? 0)}</span>
          </div>
          <span className="tracking-id">Tracking ID: {trackingId(i.id)}</span>
          <p>{i.description}</p>
          {i.photoDataUrl && (
            <img className="issue-photo" src={i.photoDataUrl} alt={i.photoName || 'Photo attached to this issue'} />
          )}
          <small>
            📍 {i.location} · 🏷 {i.category} · {(i.status || 'OPEN').replace('_', ' ')}
            {i.reportedBy ? ` · 👤 ${i.reportedBy}` : ''}
            {i.createdAt ? ` · ${new Date(i.createdAt).toLocaleString()}` : ''}
          </small>
          <div className="row actions">
            {!admin && <button onClick={() => upvote(i.id)}>👍 {i.upvotes}</button>}
            {canManage && (
              <select value={i.status} onChange={e => setStatus(i.id, e.target.value)}>
                <option>OPEN</option><option>IN_PROGRESS</option><option>RESOLVED</option>
              </select>
            )}
            {admin && <>
              <button className="danger" onClick={() => remove(i.id)}>Delete</button>
            </>}
          </div>
        </article>
      ))}
      {!loading && !shown.length && <p className="empty">No issues here.</p>}
    </div>
  )
}
