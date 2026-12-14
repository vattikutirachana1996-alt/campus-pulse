import { useCallback, useEffect, useRef, useState } from 'react'

/* ---------- Formatting helpers ---------- */
export const trackingId = id => `CP-${String(id).padStart(6, '0')}`
export const STATUS_LABELS = { OPEN: 'Open', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' }
export const STATUS_ORDER = ['OPEN', 'IN_PROGRESS', 'RESOLVED']

export function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function timeAgo(value) {
  const t = new Date(value).getTime()
  if (!Number.isFinite(t)) return ''
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return days < 7 ? `${days} d ago` : new Date(t).toLocaleDateString()
}

/* ---------- Icons (Bootstrap Icons) ---------- */
// Short names used in the app -> Bootstrap Icons (https://icons.getbootstrap.com).
// Any other name is passed straight through, e.g. <Icon name="wifi" />.
const ICONS = {
  pin: 'geo-alt',
  tag: 'tag',
  user: 'person',
  clock: 'clock',
  thumbs: 'hand-thumbs-up',
  bell: 'bell',
  logout: 'box-arrow-right',
  search: 'search',
  trash: 'trash3',
  camera: 'camera',
  check: 'check-lg',
  alert: 'exclamation-triangle',
  x: 'x-lg',
  shield: 'shield-check',
}

export function Icon({ name, className = '' }) {
  return <i className={`bi bi-${ICONS[name] || name} icon ${className}`} aria-hidden="true" />
}

/* ---------- Hooks ---------- */
/** Calls onClose on a pointer-down outside `ref`, or on Escape, while `open` is true. */
export function useDismiss(ref, open, onClose) {
  useEffect(() => {
    if (!open) return
    const onPointerDown = e => { if (ref.current && !ref.current.contains(e.target)) onClose() }
    const onKeyDown = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [ref, open, onClose])
}

/** Animates a number from its previous value to `value`. */
export function useCountUp(value, duration = 700) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (start === value || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      from.current = value
      setShown(value)
      return
    }
    let raf
    const t0 = performance.now()
    const tick = now => {
      const p = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(start + (value - start) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return shown
}

export function CountUp({ value, suffix = '' }) {
  return <>{useCountUp(value)}{suffix}</>
}

/** Becomes true once the page has scrolled past `offset` pixels. */
export function useScrolled(offset = 24) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > offset)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [offset])
  return scrolled
}

/* ---------- Badges ---------- */
export function PriorityBadge({ priority, score }) {
  return (
    <span className={`prio prio-${priority}`}>
      <i aria-hidden="true" />{priority}
      {score != null && <em>{Math.round(score)}</em>}
    </span>
  )
}

export function StatusBadge({ status }) {
  return <span className={`status s-${status}`}>{STATUS_LABELS[status] || status}</span>
}

/** Open → In progress → Resolved tracker. */
export function StatusTrack({ status }) {
  const current = Math.max(0, STATUS_ORDER.indexOf(status))
  return (
    <ol className="track" aria-label={`Status: ${STATUS_LABELS[status] || status}`}>
      {STATUS_ORDER.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''}>
          <span className="track-dot">{i < current || (i === current && s === 'RESOLVED') ? <Icon name="check" /> : null}</span>
          <span className="track-label">{STATUS_LABELS[s]}</span>
        </li>
      ))}
    </ol>
  )
}

/* ---------- Overlays ---------- */
function useLockScroll(open) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])
}

function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
}

/** Slide-in panel from the right. Children stay mounted while closed, so drafts survive. */
export function Drawer({ open, onClose, title, subtitle, children }) {
  useLockScroll(open)
  useEscape(open, onClose)
  return (
    <div className={`drawer-root ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  )
}

export function Modal({ open, onClose, children, className = '', label }) {
  useLockScroll(open)
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="modal-root" role="dialog" aria-modal="true" aria-label={label}>
      <div className="modal-backdrop" onClick={onClose} />
      <div className={`modal ${className}`}>{children}</div>
    </div>
  )
}

/** Promise-based confirm dialog: const [dialog, confirm] = useConfirm(); if (await confirm({...})) ... */
export function useConfirm() {
  const [state, setState] = useState(null)
  const confirm = useCallback(opts => new Promise(resolve => setState({ ...opts, resolve })), [])
  const close = result => { state?.resolve(result); setState(null) }
  const dialog = (
    <Modal open={Boolean(state)} onClose={() => close(false)} className="confirm" label={state?.title}>
      {state && (
        <>
          <span className={`confirm-icon ${state.tone || ''}`}><Icon name={state.icon || 'alert'} /></span>
          <h3>{state.title}</h3>
          {state.message && <p>{state.message}</p>}
          <div className="confirm-actions">
            <button type="button" className="btn btn-ghost" onClick={() => close(false)}>Cancel</button>
            <button type="button" className={`btn ${state.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} autoFocus onClick={() => close(true)}>
              {state.confirmLabel || 'Confirm'}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
  return [dialog, confirm]
}

/* ---------- Toasts ---------- */
export function useToasts() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())
  const dismiss = useCallback(id => {
    setToasts(list => list.filter(t => t.id !== id))
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
  }, [])
  const push = useCallback(toast => {
    const id = toast.key || Math.random().toString(36).slice(2)
    setToasts(list => [...list.filter(t => t.id !== id), { ...toast, id }].slice(-4))
    clearTimeout(timers.current.get(id))
    if (!toast.sticky) timers.current.set(id, setTimeout(() => dismiss(id), toast.duration || 5000))
    return id
  }, [dismiss])
  return { toasts, push, dismiss }
}

export function Toasts({ toasts, dismiss }) {
  return (
    <div className="toasts" role="region" aria-label="Notifications" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.tone || 'info'}`} role={t.tone === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon"><Icon name={t.icon || (t.tone === 'error' ? 'alert' : t.tone === 'success' ? 'check' : 'info-circle')} /></span>
          <div className="toast-body">
            {t.title && <b>{t.title}</b>}
            {t.message && <span>{t.message}</span>}
            {t.action && <button type="button" className="link" onClick={() => { t.action.onClick(); dismiss(t.id) }}>{t.action.label}</button>}
          </div>
          <button type="button" className="icon-btn sm" aria-label="Dismiss" onClick={() => dismiss(t.id)}><Icon name="x" /></button>
        </div>
      ))}
    </div>
  )
}

export function Skeleton({ lines = 3 }) {
  return (
    <div className="card skeleton" aria-hidden="true">
      <div className="sk sk-row"><span className="sk sk-pill" /><span className="sk sk-pill" /><span className="sk sk-pill" /></div>
      <span className="sk sk-title" />
      {Array.from({ length: lines }, (_, i) => <span key={i} className="sk sk-line" style={{ width: `${90 - i * 18}%` }} />)}
    </div>
  )
}

export function EmptyState({ icon = 'inbox', title, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} /></span>
      <b>{title}</b>
      {children && <small>{children}</small>}
    </div>
  )
}
