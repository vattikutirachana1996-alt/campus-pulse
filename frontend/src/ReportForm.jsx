import { useState } from 'react'
import { SATHYABAMA_PLACE_GROUPS, COMMON_ROOM_SUGGESTIONS, isClassPlace, PROBLEM_TYPES } from './sathyabamaPlaces.js'
import { Icon } from './ui.jsx'

const EMPTY = { problemType: '', title: '', description: '', place: '', customPlace: '', room: '', photoDataUrl: '', photoName: '' }
const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

function Step({ n, title, done, optional }) {
  return (
    <div className={`step ${done ? 'done' : ''}`}>
      <span className="step-n">{done ? <Icon name="check" /> : n}</span>
      <span>{title}</span>
      {optional && <small>optional</small>}
    </div>
  )
}

export default function ReportForm({ api, authToken, onSubmitted, onError }) {
  const [form, setForm] = useState(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [dragging, setDragging] = useState(false)

  const selectedProblem = PROBLEM_TYPES.find(p => p.id === form.problemType) || null
  const needsClassNumber = isClassPlace(form.place)
  const placeDone = Boolean((form.place === 'OTHER' ? form.customPlace.trim() : form.place) && (!needsClassNumber || form.room.trim()))

  const readPhoto = file => {
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return onError('Please select a PNG, JPEG, GIF or WebP image.')
    if (file.size > 2 * 1024 * 1024) return onError('Photo must be smaller than 2 MB.')
    const reader = new FileReader()
    reader.onload = () => setForm(prev => ({
      ...prev,
      photoDataUrl: typeof reader.result === 'string' ? reader.result : '',
      photoName: file.name,
    }))
    reader.readAsDataURL(file)
  }

  const submit = async e => {
    e.preventDefault()
    if (!form.problemType) return onError('Please select a Problem Type first.')
    const basePlace = form.place === 'OTHER' ? form.customPlace.trim() : form.place.trim()
    const rawRoom = form.room.trim()
    if (!form.title.trim() || !basePlace || !form.description.trim()) {
      return onError('Title, Sathyabama campus place, and description are required.')
    }
    if (needsClassNumber && !rawRoom) return onError(`Please enter the class number for ${basePlace}.`)
    const formattedRoom = needsClassNumber && /^\d+[A-Za-z]?$/.test(rawRoom) ? `Class ${rawRoom}` : rawRoom
    const location = formattedRoom ? `${basePlace} — ${formattedRoom}` : basePlace
    setSubmitting(true)
    try {
      const issue = await api('/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Auth-Token': authToken },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          location,
          category: form.problemType,
          photoDataUrl: form.photoDataUrl,
          photoName: form.photoName,
        }),
      })
      setForm(EMPTY)
      onSubmitted(issue)
    } catch (err) {
      onError(err.message || 'Failed to submit issue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="report-form" onSubmit={submit}>
      <Step n="1" title="What kind of problem?" done={Boolean(selectedProblem)} />
      <div className="type-grid">
        {PROBLEM_TYPES.map(pt => (
          <button type="button" key={pt.id} className={`type-btn t-${pt.id} ${form.problemType === pt.id ? 'active' : ''}`}
            onClick={() => setForm({ ...form, problemType: pt.id })} aria-pressed={form.problemType === pt.id}>
            <span className="type-icon"><Icon name={pt.icon} /></span>
            <span>{pt.label}</span>
          </button>
        ))}
      </div>

      <div className={`reveal ${selectedProblem ? 'shown' : ''}`}>
        {selectedProblem ? (
          <>
            <Step n="2" title="Describe it" done={Boolean(form.title.trim() && form.description.trim())} />
            <p className="hint-line">Tap a common issue or write your own.</p>
            <div className="preset-row">
              {selectedProblem.presets.map(preset => (
                <button type="button" key={preset} className={`chip ${form.title === preset ? 'active' : ''}`}
                  onClick={() => setForm({ ...form, title: preset })}>{preset}</button>
              ))}
            </div>
            <label className="field">
              <span className="field-label">Title</span>
              <input required placeholder="Short summary, e.g. Fan not working" value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">Details</span>
              <textarea required rows="3" placeholder="What is wrong, since when, how bad is it?" value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>

            <Step n="3" title="Where is it?" done={placeDone} />
            <label className="field">
              <span className="field-label">Block, hostel or Wi-Fi zone</span>
              <select required value={form.place} onChange={e => setForm({ ...form, place: e.target.value })}>
                <option value="">Select a campus place…</option>
                {SATHYABAMA_PLACE_GROUPS.map(g => (
                  <optgroup key={g.zone} label={g.zone}>
                    {g.places.map(p => <option key={p} value={p}>{p}</option>)}
                  </optgroup>
                ))}
                <option value="OTHER">Other / custom place…</option>
              </select>
            </label>
            {form.place === 'OTHER' && (
              <label className="field">
                <span className="field-label">Place name</span>
                <input required placeholder="Block, lab or area name" value={form.customPlace}
                  onChange={e => setForm({ ...form, customPlace: e.target.value })} />
              </label>
            )}
            <label className="field">
              <span className="field-label">{needsClassNumber ? 'Class number (required)' : 'Room / floor / wing (optional)'}</span>
              <input className={needsClassNumber && !form.room.trim() ? 'need-class' : ''} required={needsClassNumber}
                list="sathyabama-rooms" placeholder={needsClassNumber ? 'e.g. 204, Room 302, Lab 1' : 'e.g. 2nd Floor'}
                value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} />
              <datalist id="sathyabama-rooms">
                {COMMON_ROOM_SUGGESTIONS.map(r => <option key={r} value={r} />)}
              </datalist>
            </label>

            <Step n="4" title="Add a photo" optional done={Boolean(form.photoDataUrl)} />
            {form.photoDataUrl ? (
              <div className="photo-preview">
                <img src={form.photoDataUrl} alt={form.photoName || 'Issue photo preview'} />
                <div>
                  <b>{form.photoName}</b>
                  <button type="button" className="link danger-link" onClick={() => setForm({ ...form, photoDataUrl: '', photoName: '' })}>
                    <Icon name="trash" /> Remove photo
                  </button>
                </div>
              </div>
            ) : (
              <label className={`dropzone ${dragging ? 'over' : ''}`}
                onDragOver={e => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); readPhoto(e.dataTransfer.files?.[0]) }}>
                <span className="dropzone-icon"><Icon name="camera" /></span>
                <span><b>Choose or drop a photo</b><small>PNG, JPEG, GIF or WebP · up to 2 MB</small></span>
                <input type="file" accept={PHOTO_TYPES.join(',')} onChange={e => { readPhoto(e.target.files?.[0]); e.target.value = '' }} />
              </label>
            )}

            <button className="btn btn-accent btn-block btn-lg submit-btn" disabled={submitting}>
              {submitting ? <><span className="spinner sm" />Submitting…</> : <><Icon name="send-fill" />Submit report</>}
            </button>
          </>
        ) : (
          <p className="hint-box"><Icon name="hand-index" /> Choose a problem type to continue.</p>
        )}
      </div>
    </form>
  )
}
