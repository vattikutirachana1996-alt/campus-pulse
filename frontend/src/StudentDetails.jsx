import { useState } from 'react'
import { Icon, Modal } from './ui.jsx'
import { SATHYABAMA_PLACE_GROUPS } from './sathyabamaPlaces.js'

export const DEPARTMENTS = [
  'Computer Science and Engineering',
  'Computer Science and Engineering (AI & ML)',
  'Computer Science and Engineering (Data Science)',
  'Computer Science and Engineering (Cyber Security)',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Electronics and Instrumentation Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Aeronautical Engineering',
  'Chemical Engineering',
  'Biotechnology',
  'Biomedical Engineering',
  'Architecture',
  'Fashion Design',
  'Visual Communication',
  'Management Studies (MBA / BBA)',
  'Law',
  'Pharmacy',
  'Dental Sciences',
  'Nursing',
  'Arts and Science',
]
const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
const FLOORS = ['Ground floor', '1st floor', '2nd floor', '3rd floor', '4th floor', '5th floor', '6th floor']
const BLOCK_GROUPS = SATHYABAMA_PLACE_GROUPS.filter(g => g.requiresClassNumber)

export const EMPTY_DETAILS = { department: '', section: '', block: '', floor: '', rollNumber: '', mobile: '' }

/** Fills the form from a profile returned by the API (null fields become ''). */
export function toDetails(profile) {
  const d = { ...EMPTY_DETAILS }
  for (const k of Object.keys(d)) d[k] = profile?.[k] || ''
  return d
}

/** Client-side check that mirrors the backend rules; returns an error message or ''. */
export function checkDetails(d) {
  if (!d.department) return 'Choose your department.'
  if (!d.section) return 'Choose your section.'
  if (!d.block) return 'Choose your block.'
  if (!d.floor) return 'Choose your floor.'
  if (!/^[A-Za-z0-9]{5,15}$/.test(d.rollNumber.replace(/\s+/g, ''))) return 'Roll number should be 5 to 15 letters or digits.'
  const mobile = d.mobile.replace(/[\s-]/g, '').replace(/^\+91/, '').replace(/^0(?=\d{10}$)/, '')
  if (!/^[6-9]\d{9}$/.test(mobile)) return 'Enter a valid 10-digit mobile number.'
  return ''
}

/** The six student detail fields. Controlled: pass value and onChange(nextValue). */
export function StudentDetailsFields({ value, onChange }) {
  const set = key => e => onChange({ ...value, [key]: e.target.value })
  const sectionOptions = value.section && !SECTIONS.includes(value.section) ? [value.section, ...SECTIONS] : SECTIONS
  const floorOptions = value.floor && !FLOORS.includes(value.floor) ? [value.floor, ...FLOORS] : FLOORS
  const knownBlock = BLOCK_GROUPS.some(g => g.places.includes(value.block))
  const knownDept = DEPARTMENTS.includes(value.department)

  return (
    <div className="details-grid">
      <label className="field span-2">
        <span className="field-label">Department</span>
        <span className="input-wrap select-wrap">
          <Icon name="mortarboard" />
          <select required value={value.department} onChange={set('department')}>
            <option value="" disabled>Select your department</option>
            {!knownDept && value.department && <option value={value.department}>{value.department}</option>}
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </span>
      </label>

      <label className="field">
        <span className="field-label">Section</span>
        <span className="input-wrap select-wrap">
          <Icon name="people" />
          <select required value={value.section} onChange={set('section')}>
            <option value="" disabled>Section</option>
            {sectionOptions.map(s => <option key={s} value={s}>Section {s}</option>)}
          </select>
        </span>
      </label>

      <label className="field">
        <span className="field-label">Roll number</span>
        <span className="input-wrap">
          <Icon name="person-vcard" />
          <input required minLength={5} maxLength={15} autoComplete="off" placeholder="e.g. 42110123"
            value={value.rollNumber} onChange={set('rollNumber')} />
        </span>
      </label>

      <label className="field span-2">
        <span className="field-label">Block</span>
        <span className="input-wrap select-wrap">
          <Icon name="building" />
          <select required value={value.block} onChange={set('block')}>
            <option value="" disabled>Select your class block</option>
            {!knownBlock && value.block && <option value={value.block}>{value.block}</option>}
            {BLOCK_GROUPS.map(g => (
              <optgroup key={g.zone} label={g.zone}>
                {g.places.map(p => <option key={p} value={p}>{p}</option>)}
              </optgroup>
            ))}
          </select>
        </span>
      </label>

      <label className="field">
        <span className="field-label">Floor</span>
        <span className="input-wrap select-wrap">
          <Icon name="layers" />
          <select required value={value.floor} onChange={set('floor')}>
            <option value="" disabled>Floor</option>
            {floorOptions.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </span>
      </label>

      <label className="field">
        <span className="field-label">Mobile number</span>
        <span className="input-wrap">
          <Icon name="phone" />
          <input required type="tel" inputMode="tel" maxLength={16} autoComplete="tel-national" placeholder="10-digit number"
            value={value.mobile} onChange={set('mobile')} />
        </span>
      </label>
    </div>
  )
}

/**
 * Asks a student for their college details. `required` = first sign-in with missing details:
 * it cannot be dismissed (only signed out of). Otherwise it is an "Edit my details" dialog.
 */
export function StudentDetailsDialog({ open, required, initial, username, onSave, onClose, onLogout }) {
  const [details, setDetails] = useState(() => toDetails(initial))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault()
    const problem = checkDetails(details)
    if (problem) { setError(problem); return }
    setBusy(true)
    setError('')
    try {
      await onSave(details)
    } catch (err) {
      setError(err.message || 'Could not save your details')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={required ? () => {} : onClose} className="details-modal" label="Your college details">
      <form onSubmit={submit} noValidate>
        <div className="details-head">
          <span className="details-icon"><Icon name="person-vcard" /></span>
          <div>
            <h3>{required ? `Welcome${username ? `, ${username}` : ''}! Tell us about you` : 'Your college details'}</h3>
            <p className="muted">
              {required
                ? 'Staff use these details to reach you about the issues you report. You only need to do this once.'
                : 'Keep these up to date so staff can reach you about your reports.'}
            </p>
          </div>
          {!required && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x-lg" /></button>
          )}
        </div>

        <StudentDetailsFields value={details} onChange={next => { setDetails(next); setError('') }} />

        {error && <p className="form-error" role="alert"><Icon name="alert" />{error}</p>}

        <div className="details-actions">
          {required
            ? <button type="button" className="btn btn-ghost" onClick={onLogout}><Icon name="logout" />Sign out</button>
            : <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <span className="spinner sm" /> : <Icon name="check2" />}
            {busy ? 'Saving…' : required ? 'Save and continue' : 'Save details'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
