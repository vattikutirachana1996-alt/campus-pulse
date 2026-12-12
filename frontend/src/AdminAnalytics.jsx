import { CountUp, Icon, PriorityBadge, STATUS_LABELS, trackingId } from './ui.jsx'
import { CATEGORY_LABELS } from './IssueCard.jsx'

function BarList({ items, max, labelFor = l => l }) {
  return (
    <div className="bar-list">
      {items.map((item, idx) => (
        <div className="bar-row" key={item.label} title={`${labelFor(item.label)}: ${item.count}`}>
          <span>{labelFor(item.label)}</span>
          <div className="bar-track"><i style={{ width: `${max ? (item.count / max) * 100 : 0}%`, '--d': `${idx * 60}ms` }} /></div>
          <b>{item.count}</b>
        </div>
      ))}
    </div>
  )
}

function Panel({ title, icon, className = '', children }) {
  return (
    <section className={`card chart-panel ${className}`}>
      <h3><span className="panel-icon"><Icon name={icon} /></span>{title}</h3>
      {children}
    </section>
  )
}

export default function AdminAnalytics({ analytics, onOpenIssue }) {
  return (
    <section className="analytics" aria-label="Analytics">
      <div className="analytics-grid">
        <Panel title="Reports in the last 7 days" icon="bar-chart-line" className="wide">
          <div className="trend-chart">
            {analytics.trend.map((day, idx) => (
              <div className="trend-day" key={day.key} title={`${day.label}: ${day.count} report${day.count === 1 ? '' : 's'}`}>
                <b>{day.count || ''}</b>
                <div className="trend-track">
                  <span style={{ height: `${day.count ? Math.max(6, (day.count / analytics.maxTrend) * 100) : 0}%`, '--d': `${idx * 50}ms` }} />
                </div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Priority of all reports" icon="speedometer2">
          <div className="priority-grid">
            {analytics.priorities.map(item => (
              <div className={`priority-cell prio-${item.label}`} key={item.label}>
                <PriorityBadge priority={item.label} />
                <strong><CountUp value={item.count} /></strong>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="By status" icon="kanban">
          <BarList items={analytics.statuses} max={analytics.total} labelFor={l => STATUS_LABELS[l.replace(' ', '_')] || l} />
        </Panel>

        <Panel title="By category" icon="grid">
          {analytics.categories.length
            ? <BarList items={analytics.categories} max={analytics.maxCategory} labelFor={l => CATEGORY_LABELS[l] || l} />
            : <p className="panel-empty">No reports yet.</p>}
        </Panel>

        <Panel title="Most reported places" icon="geo-alt">
          {analytics.topLocations.length ? (
            <ol className="rank-list">
              {analytics.topLocations.map(item => <li key={item.label}><span>{item.label}</span><b>{item.count}</b></li>)}
            </ol>
          ) : <p className="panel-empty">No location data yet.</p>}
        </Panel>

        <Panel title="Needs attention" icon="fire">
          {analytics.urgentIssues.length ? (
            <ul className="mini-issues">
              {analytics.urgentIssues.map(({ issue }) => (
                <li key={issue.id}>
                  <button type="button" onClick={() => onOpenIssue(issue.id)}>
                    <div><b>{issue.title}</b><small>{trackingId(issue.id)} · {issue.location}</small></div>
                    <PriorityBadge priority={issue.priority} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="panel-empty">No high-priority reports open</p>}
        </Panel>

        <Panel title="Waiting the longest" icon="hourglass-split" className="wide">
          {analytics.agingIssues.length ? (
            <ul className="mini-issues">
              {analytics.agingIssues.map(({ issue, ageHours }) => (
                <li key={issue.id}>
                  <button type="button" onClick={() => onOpenIssue(issue.id)}>
                    <div><b>{issue.title}</b><small>{trackingId(issue.id)} · {STATUS_LABELS[issue.status] || issue.status}</small></div>
                    <span className="age">{ageHours < 1 ? '<1 h' : ageHours < 24 ? `${Math.floor(ageHours)} h` : `${Math.floor(ageHours / 24)} d`}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="panel-empty">Nothing unresolved.</p>}
        </Panel>
      </div>
    </section>
  )
}
