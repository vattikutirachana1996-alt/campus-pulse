import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AuthScreen from './AuthScreen.jsx'
import ReportForm from './ReportForm.jsx'
import IssueCard, { CATEGORY_LABELS } from './IssueCard.jsx'
import AdminAnalytics from './AdminAnalytics.jsx'
import { StudentDetailsDialog } from './StudentDetails.jsx'
import {
  CountUp, Drawer, EmptyState, Icon, Modal, Skeleton, STATUS_LABELS, Toasts,
  greeting, timeAgo, trackingId, useConfirm, useDismiss, useScrolled, useToasts,
} from './ui.jsx'

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '') + '/api'
const AUTH_TOKEN_KEY = 'campuspulse_auth_token'
const ROLE_STORAGE_KEY = 'campuspulse_role'
const USERNAME_STORAGE_KEY = 'campuspulse_username'
const ROLE_LABELS = { ADMIN: 'Administrator', STAFF: 'Staff', STUDENT: 'Student' }
const ROLE_ICONS = { ADMIN: 'shield-lock-fill', STAFF: 'person-workspace', STUDENT: 'mortarboard-fill' }
const DEFAULT_VIEW = { STUDENT: 'feed', STAFF: 'queue', ADMIN: 'overview' }
const PRIORITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }
const NOTIFICATION_META = {
  NEW_ISSUE: ['New complaint', 'plus-circle'],
  HIGH_PRIORITY_ISSUE: ['Priority alert', 'exclamation-octagon'],
  STATUS_CHANGED: ['Status update', 'arrow-repeat'],
  DUPLICATE_REPORT: ['Reported again', 'files'],
  STAFF_REQUEST: ['Staff request', 'person-plus'],
}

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

export default function App() {
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY) || '')
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_STORAGE_KEY) || '')
  const [username, setUsername] = useState(() => localStorage.getItem(USERNAME_STORAGE_KEY) || '')
  const [sessionError, setSessionError] = useState('')
  const [profile, setProfile] = useState(null)
  const [profileComplete, setProfileComplete] = useState(true)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const [issues, setIssues] = useState([])
  const [notifications, setNotifications] = useState([])
  const [staffRequests, setStaffRequests] = useState([])
  const [myVotes, setMyVotes] = useState(() => new Set())
  const [loading, setLoading] = useState(true)

  const [view, setView] = useState(() => DEFAULT_VIEW[localStorage.getItem(ROLE_STORAGE_KEY)] || 'feed')
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [photoIssue, setPhotoIssue] = useState(null)
  const [highlightId, setHighlightId] = useState(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const notificationMenuRef = useRef(null)
  const userMenuRef = useRef(null)
  const cardRefs = useRef(new Map())
  const { toasts, push: toast, dismiss: dismissToast } = useToasts()
  const [confirmDialog, confirm] = useConfirm()
  const scrolled = useScrolled(40)

  // Keep the maroon band exactly as tall as the hero, so the glass stats never spill
  // onto the light page when the hero stacks on narrow screens.
  const appRef = useRef(null)
  const heroObserver = useRef(null)
  const heroRef = useCallback(node => {
    heroObserver.current?.disconnect()
    if (!node || typeof ResizeObserver === 'undefined') return
    const fit = () => appRef.current?.style.setProperty('--band-h', `${node.offsetTop + node.offsetHeight + 32}px`)
    heroObserver.current = new ResizeObserver(fit)
    heroObserver.current.observe(node)
    fit()
  }, [])

  const admin = role === 'ADMIN' && Boolean(authToken)
  const canManage = (role === 'ADMIN' || role === 'STAFF') && Boolean(authToken)
  const showError = useCallback(message => toast({ tone: 'error', title: 'Something went wrong', message }), [toast])

  /* ---------- Data loading ---------- */
  const load = useCallback(async () => {
    try {
      const issueList = await api('/issues')
      setIssues(Array.isArray(issueList) ? issueList : [])
      dismissToast('load')
    } catch (err) {
      toast({
        key: 'load', tone: 'error', sticky: true, title: 'Cannot reach the server',
        message: err.message || 'Unable to reach the backend server.', action: { label: 'Retry', onClick: () => load() },
      })
    } finally {
      setLoading(false)
    }
  }, [toast, dismissToast])

  const loadNotifications = useCallback(async () => {
    if (!admin) return
    try {
      const items = await api('/notifications', { headers: { 'X-Auth-Token': authToken } })
      setNotifications(Array.isArray(items) ? items : [])
    } catch (err) {
      showError(err.message || 'Unable to load notifications')
    }
  }, [admin, authToken, showError])

  const loadStaffRequests = useCallback(async () => {
    if (!admin) return
    try {
      const items = await api('/admin/staff-requests', { headers: { 'X-Auth-Token': authToken } })
      setStaffRequests(Array.isArray(items) ? items : [])
    } catch (err) {
      showError(err.message || 'Unable to load staff requests')
    }
  }, [admin, authToken, showError])

  const loadMyVotes = useCallback(async () => {
    if (!authToken) {
      setMyVotes(new Set())
      return
    }
    try {
      const ids = await api('/votes/mine', { headers: { 'X-Auth-Token': authToken } })
      setMyVotes(new Set(Array.isArray(ids) ? ids : []))
    } catch {
      setMyVotes(new Set())
    }
  }, [authToken])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadMyVotes() }, [loadMyVotes])

  // Everyone gets a quiet background refresh; admins also get notifications and staff requests.
  useEffect(() => {
    if (!authToken) return
    const refresh = () => { load(); loadNotifications(); loadStaffRequests() }
    if (admin) { loadNotifications(); loadStaffRequests() }
    const timer = window.setInterval(refresh, 15000)
    return () => window.clearInterval(timer)
  }, [authToken, admin, load, loadNotifications, loadStaffRequests])

  useEffect(() => {
    if (!authToken) return
    api('/auth/verify', { headers: { 'X-Auth-Token': authToken } })
      .then(res => setProfileComplete(res?.profileComplete !== false))
      .catch(() => {
        clearSession()
        setSessionError('Session expired. Please sign in again.')
      })
  }, [authToken]) // eslint-disable-line react-hooks/exhaustive-deps

  // Students: load their college details (shown in the user menu, asked for if missing).
  useEffect(() => {
    if (!authToken || role !== 'STUDENT') return
    api('/me/profile', { headers: { 'X-Auth-Token': authToken } })
      .then(res => {
        setProfile(res)
        if (res && typeof res.profileComplete === 'boolean') setProfileComplete(res.profileComplete)
      })
      .catch(() => {})
  }, [authToken, role])

  const closeNotifications = useCallback(() => setNotificationsOpen(false), [])
  const closeUserMenu = useCallback(() => setUserMenuOpen(false), [])
  useDismiss(notificationMenuRef, notificationsOpen, closeNotifications)
  useDismiss(userMenuRef, userMenuOpen, closeUserMenu)

  // Scroll to and flash a card (after reporting, or when opened from a notification).
  useEffect(() => {
    if (highlightId == null) return
    const t = setTimeout(() => cardRefs.current.get(highlightId)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150)
    const clear = setTimeout(() => setHighlightId(null), 2600)
    return () => { clearTimeout(t); clearTimeout(clear) }
  }, [highlightId])

  /* ---------- Session ---------- */
  const clearSession = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(ROLE_STORAGE_KEY)
    localStorage.removeItem(USERNAME_STORAGE_KEY)
    setAuthToken('')
    setRole('')
    setUsername('')
    setProfile(null)
    setProfileComplete(true)
    setDetailsOpen(false)
    setNotifications([])
    setStaffRequests([])
    setMyVotes(new Set())
    setNotificationsOpen(false)
    setUserMenuOpen(false)
    setReportOpen(false)
  }

  const onAuthenticated = res => {
    localStorage.setItem(AUTH_TOKEN_KEY, res.token)
    localStorage.setItem(ROLE_STORAGE_KEY, res.role)
    localStorage.setItem(USERNAME_STORAGE_KEY, res.username)
    setSessionError('')
    setAuthToken(res.token)
    setRole(res.role)
    setUsername(res.username)
    setProfileComplete(res.profileComplete !== false)
    setView(DEFAULT_VIEW[res.role] || 'feed')
    setFilter('ALL')
    setSearch('')
    window.scrollTo({ top: 0 })
  }

  const logout = () => {
    if (authToken) api('/auth/logout', { method: 'POST', headers: { 'X-Auth-Token': authToken } }).catch(() => {})
    clearSession()
    setSessionError('')
  }

  const saveDetails = async details => {
    const res = await api('/me/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Auth-Token': authToken },
      body: JSON.stringify(details),
    })
    const firstTime = !profileComplete
    setProfile(res)
    setProfileComplete(true)
    setDetailsOpen(false)
    toast({ tone: 'success', title: firstTime ? 'You are all set' : 'Details updated', message: firstTime ? 'Thanks! You can now report and support issues.' : 'Your college details were saved.' })
  }

  /* ---------- Actions ---------- */
  const goTo = (next, opts = {}) => {
    setView(next)
    setFilter('ALL')
    setSearch(opts.search || '')
    if (opts.highlight != null) setHighlightId(opts.highlight)
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onReported = issue => {
    setReportOpen(false)
    toast({
      tone: 'success',
      title: issue.merged ? 'Added to an existing report' : 'Issue reported',
      message: `Tracking ID ${trackingId(issue.id)} · ${CATEGORY_LABELS[issue.category] || issue.category} · ${issue.priority} priority`
        + (issue.merged ? '. Someone already reported this at the same place, so your report counts as support for it.' : ''),
      duration: 8000,
    })
    Promise.all([load(), loadMyVotes()]).then(() => goTo('mine', { highlight: issue.id }))
  }

  const upvote = async id => {
    try {
      await api(`/issues/${id}/upvote`, { method: 'POST', headers: { 'X-Auth-Token': authToken } })
      toast({ tone: 'success', title: 'Thanks for your support', message: `${trackingId(id)} moves up the priority list.`, duration: 3000 })
      await Promise.all([load(), loadMyVotes()])
    } catch (err) {
      showError(err.message || 'Failed to upvote issue')
    }
  }

  const setStatus = async (id, value) => {
    try {
      await api(`/issues/${id}/status?value=${encodeURIComponent(value)}`, { method: 'PATCH', headers: { 'X-Auth-Token': authToken } })
      toast({ tone: 'success', title: 'Status updated', message: `${trackingId(id)} is now ${STATUS_LABELS[value]}.`, duration: 3000 })
      await Promise.all([load(), loadNotifications()])
    } catch (err) {
      showError(err.message || 'Failed to update status')
    }
  }

  const remove = async id => {
    const ok = await confirm({ title: `Delete ${trackingId(id)}?`, message: 'This removes the report and its notifications. This cannot be undone.', confirmLabel: 'Delete report', tone: 'danger', icon: 'trash' })
    if (!ok) return
    try {
      await api(`/issues/${id}`, { method: 'DELETE', headers: { 'X-Auth-Token': authToken } })
      toast({ tone: 'success', title: 'Report deleted', message: trackingId(id), duration: 3000 })
      await Promise.all([load(), loadNotifications()])
    } catch (err) {
      showError(err.message || 'Failed to delete issue')
    }
  }

  const decideStaffRequest = async (request, action) => {
    if (action === 'reject') {
      const ok = await confirm({ title: `Reject ${request.username}?`, message: 'They will not be able to sign in as staff.', confirmLabel: 'Reject request', tone: 'danger', icon: 'person-x' })
      if (!ok) return
    }
    try {
      await api(`/admin/staff-requests/${request.id}/${action}`, { method: 'POST', headers: { 'X-Auth-Token': authToken } })
      setStaffRequests(items => items.filter(item => item.id !== request.id))
      toast({ tone: 'success', title: action === 'approve' ? 'Staff account approved' : 'Request rejected', message: action === 'approve' ? `${request.username} can now sign in as staff.` : request.username, duration: 3500 })
    } catch (err) {
      showError(err.message || 'Unable to update the staff request')
      loadStaffRequests()
    }
  }

  const markNotificationRead = async notification => {
    try {
      const updated = await api(`/notifications/${notification.id}/read`, { method: 'PATCH', headers: { 'X-Auth-Token': authToken } })
      setNotifications(items => items.map(item => item.id === updated.id ? updated : item))
    } catch (err) {
      showError(err.message || 'Unable to mark notification as read')
    }
  }

  const openNotification = async notification => {
    await markNotificationRead(notification)
    setNotificationsOpen(false)
    if (notification.issueId == null) goTo('staff')
    else goTo('reports', { search: trackingId(notification.issueId), highlight: notification.issueId })
  }

  const markAllNotificationsRead = async () => {
    try {
      await api('/notifications/read-all', { method: 'PATCH', headers: { 'X-Auth-Token': authToken } })
      setNotifications(items => items.map(item => ({ ...item, read: true })))
    } catch (err) {
      showError(err.message || 'Unable to mark notifications as read')
    }
  }

  /* ---------- Derived data ---------- */
  const analytics = useMemo(() => {
    const now = new Date()
    const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const trend = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now)
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - (6 - index))
      return { key: dayKey(date), label: date.toLocaleDateString(undefined, { weekday: 'short' }), count: 0 }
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
          ageHours: createdAt && Number.isFinite(createdAt.getTime()) ? Math.max(0, (now.getTime() - createdAt.getTime()) / 3600000) : null,
        })
      }
    })

    const byPriority = [...activeIssues].sort((a, b) =>
      (PRIORITY_RANK[b.issue.priority] || 0) - (PRIORITY_RANK[a.issue.priority] || 0) || (b.issue.score || 0) - (a.issue.score || 0))
    const resolved = statusCounts.RESOLVED
    return {
      total: issues.length,
      open: statusCounts.OPEN,
      inProgress: statusCounts.IN_PROGRESS,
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
      topLocations: Object.entries(locationCounts).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 5),
      urgentIssues: byPriority.filter(({ issue }) => ['CRITICAL', 'HIGH'].includes(issue.priority)).slice(0, 5),
      agingIssues: [...activeIssues].filter(item => item.ageHours != null).sort((a, b) => b.ageHours - a.ageHours).slice(0, 5),
    }
  }, [issues])

  const isMine = useCallback(i => Boolean(username) && (i.reportedBy || '').toLowerCase() === username.toLowerCase(), [username])
  const myReports = issues.filter(isMine)
  const myTracked = issues.filter(i => isMine(i) || myVotes.has(i.id))
  const supportedCount = issues.filter(i => myVotes.has(i.id) && !isMine(i)).length
  const queue = issues.filter(i => i.status !== 'RESOLVED')

  const baseList = view === 'mine' ? myTracked : view === 'queue' ? queue : issues
  const statusTabs = view === 'queue' ? ['ALL', 'OPEN', 'IN_PROGRESS'] : ['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED']
  const statusCounts = Object.fromEntries(statusTabs.map(s => [s, s === 'ALL' ? baseList.length : baseList.filter(i => i.status === s).length]))
  const query = search.trim().toLowerCase()
  const shown = baseList.filter(i => {
    const statusOk = filter === 'ALL' || i.status === filter
    const searchOk = !query
      || (i.location || '').toLowerCase().includes(query)
      || (i.title || '').toLowerCase().includes(query)
      || (i.reportedBy || '').toLowerCase().includes(query)
      || trackingId(i.id).toLowerCase().includes(query)
      || String(i.id).includes(query)
    return statusOk && searchOk
  })
  const unreadCount = notifications.filter(item => !item.read).length

  /* ---------- Sign-in ---------- */
  if (!role) {
    return (
      <>
        <AuthScreen api={api} onAuthenticated={onAuthenticated} initialError={sessionError} key={sessionError} />
        <Toasts toasts={toasts} dismiss={dismissToast} />
      </>
    )
  }

  const roleLabel = ROLE_LABELS[role] || role
  const tabs = role === 'ADMIN'
    ? [
        { id: 'overview', label: 'Overview', icon: 'speedometer2' },
        { id: 'reports', label: 'Reports', icon: 'list-ul', count: issues.length },
        { id: 'staff', label: 'Staff requests', icon: 'person-plus', count: staffRequests.length, alert: staffRequests.length > 0 },
      ]
    : role === 'STAFF'
      ? [
          { id: 'queue', label: 'Work queue', icon: 'list-task', count: queue.length },
          { id: 'feed', label: 'All reports', icon: 'grid-3x3-gap' },
          { id: 'mine', label: 'My reports', icon: 'person-lines-fill', count: myTracked.length },
        ]
      : [
          { id: 'feed', label: 'Campus feed', icon: 'grid-3x3-gap' },
          { id: 'mine', label: 'My reports', icon: 'person-lines-fill', count: myTracked.length },
        ]

  const hero = admin
    ? {
        title: 'Campus issue management',
        text: 'Review incoming reports, move them through to resolution and remove duplicates or inappropriate posts.',
        actions: [
          { label: 'Review reports', icon: 'list-ul', primary: true, onClick: () => goTo('reports') },
          { label: staffRequests.length ? `Staff requests (${staffRequests.length})` : 'Staff requests', icon: 'person-plus', onClick: () => goTo('staff') },
        ],
        stats: [
          { label: 'Active', value: analytics.active, icon: 'activity' },
          { label: 'Critical', value: analytics.critical, icon: 'exclamation-octagon', tone: analytics.critical ? 'hot' : '' },
          { label: 'Pending staff', value: staffRequests.length, icon: 'person-plus' },
        ],
      }
    : role === 'STAFF'
      ? {
          title: 'Keep the campus running',
          text: 'Report issues you notice and update the status of complaints as they are handled.',
          actions: [
            { label: 'Open work queue', icon: 'list-task', primary: true, onClick: () => goTo('queue') },
            { label: 'Report an issue', icon: 'plus-lg', onClick: () => setReportOpen(true) },
          ],
          stats: [
            { label: 'Open', value: analytics.open, icon: 'inbox' },
            { label: 'In progress', value: analytics.inProgress, icon: 'tools' },
            { label: 'Critical', value: analytics.critical, icon: 'exclamation-octagon', tone: analytics.critical ? 'hot' : '' },
          ],
        }
      : {
          title: 'Spotted a problem on campus?',
          text: 'Report it in under a minute and track it until it is fixed. Support existing reports to raise their priority.',
          actions: [
            { label: 'Report an issue', icon: 'plus-lg', primary: true, onClick: () => setReportOpen(true) },
            { label: 'Track my reports', icon: 'person-lines-fill', onClick: () => goTo('mine') },
          ],
          stats: [
            { label: 'Your reports', value: myReports.length, icon: 'file-earmark-text' },
            { label: 'Resolved for you', value: myReports.filter(i => i.status === 'RESOLVED').length, icon: 'check2-circle' },
            { label: 'You supported', value: supportedCount, icon: 'hand-thumbs-up' },
          ],
        }

  const feedTitle = { feed: role === 'STAFF' ? 'All reports' : 'Campus reports', mine: 'My reports', queue: 'Work queue', reports: 'Manage reports' }[view]
  const feedHint = {
    feed: 'Sorted by priority score',
    mine: 'Reports you filed or supported',
    queue: 'Unresolved issues, most urgent first',
    reports: 'Sorted by priority score',
  }[view]

  /* ---------- App ---------- */
  return (
    <div className="app" ref={appRef}>
      <div className="hero-band" aria-hidden="true"><span className="ring r1" /><span className="ring r2" /></div>

      <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={() => goTo(DEFAULT_VIEW[role])} aria-label="Campus Pulse home">
            <img src="/sist-logo.png" alt="" />
            <span>
              <strong>Campus Pulse{admin && <span className="brand-tag">Admin</span>}</strong>
              <small>Sathyabama Institute of Science and Technology</small>
            </span>
          </button>

          <nav className="tabs" aria-label="Sections">
            {tabs.map(t => (
              <button key={t.id} type="button" className={view === t.id ? 'on' : ''} aria-current={view === t.id ? 'page' : undefined} onClick={() => goTo(t.id)}>
                <Icon name={t.icon} />{t.label}
                {t.count != null && t.count > 0 && <span className={`tab-count ${t.alert ? 'alert' : ''}`}>{t.count}</span>}
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            {admin && (
              <div className="menu" ref={notificationMenuRef}>
                <button type="button" className="icon-btn bell" aria-label={`Notifications, ${unreadCount} unread`}
                  aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(open => !open)}>
                  <Icon name="bell" />
                  {unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
                </button>
                <section className={`popover notification-panel ${notificationsOpen ? 'open' : ''}`} aria-label="Admin notifications" aria-hidden={!notificationsOpen}>
                  <div className="popover-head">
                    <h2>Notifications</h2>
                    <button type="button" className="link" disabled={!unreadCount} onClick={markAllNotificationsRead}>Mark all read</button>
                  </div>
                  {notifications.length === 0 ? (
                    <EmptyState icon="bell-slash" title="You're all caught up" />
                  ) : (
                    <ul className="notification-list">
                      {notifications.map(item => {
                        const [label, icon] = NOTIFICATION_META[item.type] || ['Update', 'info-circle']
                        return (
                          <li key={item.id}>
                            <button type="button" className={`notification-item ${item.read ? 'read' : 'unread'}`} onClick={() => openNotification(item)}>
                              <span className={`n-icon t-${item.type}`}><Icon name={icon} /></span>
                              <span className="n-body">
                                <span className={`notification-type t-${item.type}`}>{label}</span>
                                <span>{item.message}</span>
                                <small>{timeAgo(item.createdAt)}</small>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              </div>
            )}

            <div className="menu" ref={userMenuRef}>
              <button type="button" className="user-chip" aria-expanded={userMenuOpen} onClick={() => setUserMenuOpen(open => !open)}>
                <span className="avatar" aria-hidden="true">{(username || roleLabel).slice(0, 1).toUpperCase()}</span>
                <span className="user-meta"><b>{username || roleLabel}</b><small>{roleLabel}</small></span>
                <Icon name="chevron-down" className="chev" />
              </button>
              <div className={`popover user-menu ${userMenuOpen ? 'open' : ''}`} aria-hidden={!userMenuOpen}>
                <div className="user-menu-head">
                  <span className="avatar lg" aria-hidden="true">{(username || roleLabel).slice(0, 1).toUpperCase()}</span>
                  <div><b>{username || roleLabel}</b><small><Icon name={ROLE_ICONS[role]} />{roleLabel}</small></div>
                </div>
                {role === 'STUDENT' && profile?.profileComplete && (
                  <dl className="user-details">
                    <div><dt><Icon name="mortarboard" />Department</dt><dd>{profile.department}</dd></div>
                    <div><dt><Icon name="people" />Section</dt><dd>{profile.section}</dd></div>
                    <div><dt><Icon name="person-vcard" />Roll no.</dt><dd>{profile.rollNumber}</dd></div>
                    <div><dt><Icon name="building" />Block</dt><dd>{profile.block}</dd></div>
                    <div><dt><Icon name="layers" />Floor</dt><dd>{profile.floor}</dd></div>
                    <div><dt><Icon name="phone" />Mobile</dt><dd>{profile.mobile}</dd></div>
                  </dl>
                )}
                {role === 'STUDENT' && (
                  <button type="button" className="menu-item" onClick={() => { setUserMenuOpen(false); setDetailsOpen(true) }}>
                    <Icon name="pencil-square" />Edit my details
                  </button>
                )}
                <button type="button" className="menu-item danger" onClick={logout}><Icon name="logout" />Log out</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="hero" ref={heroRef}>
        <div className="hero-text">
          <p className="eyebrow">{greeting()}, {username || roleLabel}</p>
          <h1>{hero.title}</h1>
          <p>{hero.text}</p>
          <div className="hero-actions">
            {hero.actions.map(a => (
              <button key={a.label} type="button" className={`btn ${a.primary ? 'btn-accent' : 'btn-glass'} btn-lg`} onClick={a.onClick}>
                <Icon name={a.icon} />{a.label}
              </button>
            ))}
          </div>
        </div>
        <div className="hero-stats">
          {hero.stats.map((s, idx) => (
            <div key={s.label} className={`glass-stat ${s.tone || ''}`} style={{ '--d': `${150 + idx * 80}ms` }}>
              <span className="glass-icon"><Icon name={s.icon} /></span>
              <strong><CountUp value={s.value} /></strong>
              <small>{s.label}</small>
            </div>
          ))}
        </div>
        <img className="hero-crest" src="/sist-logo.png" alt="" aria-hidden="true" />
      </section>

      <main className="page">
        <section className="kpis" aria-label="Report summary">
          <Kpi label="Total reports" value={analytics.total} icon="collection" />
          <Kpi label="Open" value={analytics.open} icon="inbox" />
          <Kpi label="In progress" value={analytics.inProgress} icon="tools" />
          <Kpi label="Resolved" value={analytics.resolved} icon="check2-circle" sub={`${analytics.resolutionRate}% resolution rate`} />
          <Kpi label="Critical active" value={analytics.critical} icon="exclamation-octagon" tone={analytics.critical ? 'critical' : undefined} />
        </section>

        {admin && view === 'overview' && (
          <>
            {staffRequests.length > 0 && (
              <button type="button" className="callout" onClick={() => goTo('staff')}>
                <span className="callout-icon"><Icon name="person-plus" /></span>
                <span><b>{staffRequests.length} staff account request{staffRequests.length === 1 ? '' : 's'} waiting</b><small>Staff can sign in once you approve them.</small></span>
                <span className="callout-go">Review<Icon name="arrow-right" /></span>
              </button>
            )}
            <AdminAnalytics analytics={analytics} onOpenIssue={id => goTo('reports', { search: trackingId(id), highlight: id })} />
          </>
        )}

        {admin && view === 'staff' && (
          <section className="card staff-requests view-enter" id="staff-requests" aria-labelledby="staff-requests-title">
            <div className="section-head">
              <div>
                <h2 id="staff-requests-title">Staff account requests{staffRequests.length > 0 && <span className="count-pill">{staffRequests.length}</span>}</h2>
                <p className="muted">Students can register freely. Staff need your approval before they can sign in.</p>
              </div>
            </div>
            {staffRequests.length === 0 ? (
              <EmptyState icon="person-check" title="No pending requests">New staff sign-ups will appear here.</EmptyState>
            ) : (
              <ul className="request-list">
                {staffRequests.map((request, idx) => (
                  <li key={request.id} style={{ '--d': `${idx * 50}ms` }}>
                    <span className="avatar" aria-hidden="true">{request.username.slice(0, 1).toUpperCase()}</span>
                    <div className="request-who">
                      <b>{request.username}</b>
                      <small>Requested staff access{request.requestedAt ? ` · ${timeAgo(request.requestedAt)}` : ''}</small>
                    </div>
                    <div className="request-actions">
                      <button type="button" className="btn btn-sm btn-approve" onClick={() => decideStaffRequest(request, 'approve')}><Icon name="check" />Approve</button>
                      <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => decideStaffRequest(request, 'reject')}><Icon name="x" />Reject</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {['feed', 'mine', 'queue', 'reports'].includes(view) && (
          <section className="feed view-enter" key={view} aria-labelledby="feed-title">
            <div className="section-head">
              <div>
                <h2 id="feed-title">{feedTitle}</h2>
                <p className="muted">{feedHint}</p>
              </div>
              {!admin && (
                <button type="button" className="btn btn-primary" onClick={() => setReportOpen(true)}><Icon name="plus-lg" />Report an issue</button>
              )}
            </div>

            <div className="toolbar">
              <div className="filters" role="tablist" aria-label="Filter by status">
                {statusTabs.map(s => (
                  <button key={s} role="tab" aria-selected={filter === s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>
                    {s === 'ALL' ? 'All' : STATUS_LABELS[s]}<span>{statusCounts[s]}</span>
                  </button>
                ))}
              </div>
              <label className="search">
                <Icon name="search" />
                <input type="search" placeholder="Search ID, place or reporter" value={search}
                  onChange={e => setSearch(e.target.value)} aria-label="Search reports" />
                {search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch('')}><Icon name="x" /></button>}
              </label>
            </div>

            <div className="issue-list">
              {loading && <><Skeleton /><Skeleton lines={2} /><Skeleton /></>}
              {!loading && !shown.length && (
                <EmptyState icon={view === 'mine' ? 'person-lines-fill' : view === 'queue' ? 'check2-all' : 'inbox'}
                  title={baseList.length ? 'No reports match this filter'
                    : view === 'mine' ? 'You have not reported or supported anything yet'
                      : view === 'queue' ? 'Queue is clear' : 'No reports yet'}>
                  {baseList.length ? 'Try another status or clear the search.'
                    : view === 'queue' ? 'Every report is resolved. Nice work!'
                      : admin ? 'New reports will appear here.' : 'Use “Report an issue” to tell us about a campus problem.'}
                </EmptyState>
              )}
              {!loading && shown.map((i, idx) => (
                <IssueCard key={i.id} issue={i} index={idx} apiBase={API_BASE}
                  ref={el => { if (el) cardRefs.current.set(i.id, el); else cardRefs.current.delete(i.id) }}
                  admin={admin} canManage={canManage} voted={myVotes.has(i.id)} mine={isMine(i)} highlight={highlightId === i.id}
                  onUpvote={upvote} onStatus={setStatus} onDelete={remove} onPhoto={setPhotoIssue} />
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <img src="/sist-logo.png" alt="" aria-hidden="true" />
        <span>Campus Pulse · Sathyabama Institute of Science and Technology, Chennai</span>
      </footer>

      {/* Mobile bottom navigation */}
      <nav className="bottom-nav" aria-label="Sections">
        {tabs.map(t => (
          <button key={t.id} type="button" className={view === t.id ? 'on' : ''} onClick={() => goTo(t.id)}>
            <span className="bn-icon"><Icon name={t.icon} />{t.alert && <i className="dot" />}</span>
            <small>{t.label}</small>
          </button>
        ))}
      </nav>

      {!admin && (
        <button type="button" className="fab" onClick={() => setReportOpen(true)} aria-label="Report an issue">
          <Icon name="plus-lg" /><span>Report</span>
        </button>
      )}

      {!admin && (
        <Drawer open={reportOpen} onClose={() => setReportOpen(false)} title="Report an issue" subtitle="Four quick steps. Your draft is kept if you close this.">
          <ReportForm api={api} authToken={authToken} onSubmitted={onReported} onError={showError} />
        </Drawer>
      )}

      {role === 'STUDENT' && (!profileComplete || detailsOpen) && (
        <StudentDetailsDialog
          key={`${profileComplete}-${profile ? 'loaded' : 'empty'}`}
          open
          required={!profileComplete}
          initial={profile}
          username={username}
          onSave={saveDetails}
          onClose={() => setDetailsOpen(false)}
          onLogout={logout}
        />
      )}

      <Modal open={Boolean(photoIssue)} onClose={() => setPhotoIssue(null)} className="lightbox" label="Issue photo">
        {photoIssue && (
          <>
            <img src={`${API_BASE}/issues/${photoIssue.id}/photo`} alt={photoIssue.photoName || 'Issue photo'} />
            <div className="lightbox-bar">
              <span><b>{photoIssue.title}</b><small>{trackingId(photoIssue.id)} · {photoIssue.location}</small></span>
              <a className="btn btn-sm btn-ghost" href={`${API_BASE}/issues/${photoIssue.id}/photo`} target="_blank" rel="noreferrer"><Icon name="box-arrow-up-right" />Open full size</a>
              <button type="button" className="icon-btn" onClick={() => setPhotoIssue(null)} aria-label="Close"><Icon name="x" /></button>
            </div>
          </>
        )}
      </Modal>

      {confirmDialog}
      <Toasts toasts={toasts} dismiss={dismissToast} />
    </div>
  )
}

function Kpi({ label, value, sub, tone, icon }) {
  return (
    <div className={`card kpi ${tone ? `kpi-${tone}` : ''}`}>
      <span className="kpi-icon"><Icon name={icon} /></span>
      <span className="kpi-label">{label}</span>
      <strong><CountUp value={value} /></strong>
      {sub && <small>{sub}</small>}
    </div>
  )
}
