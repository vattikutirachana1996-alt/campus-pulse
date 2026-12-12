import { forwardRef } from 'react'
import { PROBLEM_TYPES } from './sathyabamaPlaces.js'
import { Icon, PriorityBadge, StatusBadge, StatusTrack, STATUS_LABELS, STATUS_ORDER, timeAgo, trackingId } from './ui.jsx'

export const CATEGORY_LABELS = Object.fromEntries(PROBLEM_TYPES.map(pt => [pt.id, pt.label]))
export const CATEGORY_ICONS = Object.fromEntries(PROBLEM_TYPES.map(pt => [pt.id, pt.icon]))

const IssueCard = forwardRef(function IssueCard(
  { issue: i, index = 0, apiBase, admin, canManage, voted, mine, highlight, onUpvote, onStatus, onDelete, onPhoto }, ref) {
  return (
    <article ref={ref} className={`card issue p-${i.priority} ${highlight ? 'flash' : ''}`} style={{ '--d': `${Math.min(index, 8) * 45}ms` }}>
      <div className="issue-main">
        <div className="issue-tags">
          <PriorityBadge priority={i.priority} score={i.score ?? 0} />
          <StatusBadge status={i.status} />
          <code className="tracking-id">{trackingId(i.id)}</code>
          {mine && <span className="mine-tag"><Icon name="person-check" />Your report</span>}
        </div>
        <h3>{i.title}</h3>
        <p className="issue-desc">{i.description}</p>
        <ul className="meta">
          <li><Icon name="pin" />{i.location}</li>
          <li><Icon name={CATEGORY_ICONS[i.category] || 'tag'} />{CATEGORY_LABELS[i.category] || i.category}</li>
          {i.reportedBy && <li><Icon name="user" />{i.reportedBy}</li>}
          {i.createdAt && <li title={new Date(i.createdAt).toLocaleString()}><Icon name="clock" />{timeAgo(i.createdAt)}</li>}
        </ul>
      </div>

      {i.hasPhoto && (
        <button type="button" className="issue-photo" onClick={() => onPhoto(i)} aria-label="View photo">
          <img loading="lazy" src={`${apiBase}/issues/${i.id}/photo`} alt={i.photoName || 'Photo attached to this issue'} />
          <span className="photo-zoom"><Icon name="arrows-fullscreen" /></span>
        </button>
      )}

      <div className="issue-foot">
        <StatusTrack status={i.status} />
        <div className="issue-actions">
          {!admin && mine ? (
            <span className="support-count mine"><Icon name="people" />{i.upvotes} supporter{i.upvotes === 1 ? '' : 's'}</span>
          ) : !admin ? (
            <button type="button" className={`support ${voted ? 'voted' : ''}`} onClick={() => onUpvote(i.id)} disabled={voted}
              title={voted ? 'You have already reported or supported this issue' : 'Support this issue to raise its priority'}>
              <Icon name={voted ? 'check' : 'thumbs'} />{voted ? 'Supported' : 'Support'}<span>{i.upvotes}</span>
            </button>
          ) : (
            <span className="support-count"><Icon name="thumbs" />{i.upvotes} supporter{i.upvotes === 1 ? '' : 's'}</span>
          )}

          {canManage && (
            <div className="status-switch" role="radiogroup" aria-label={`Status of ${trackingId(i.id)}`}>
              {STATUS_ORDER.map(s => (
                <button key={s} type="button" role="radio" aria-checked={i.status === s}
                  className={`s-${s} ${i.status === s ? 'on' : ''}`} onClick={() => i.status !== s && onStatus(i.id, s)}>
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          )}

          {admin && (
            <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => onDelete(i.id)}><Icon name="trash" />Delete</button>
          )}
        </div>
      </div>
    </article>
  )
})

export default IssueCard
