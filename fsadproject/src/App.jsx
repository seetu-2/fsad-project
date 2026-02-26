import { useEffect, useMemo, useState } from 'react'
import { UserButton, useUser } from '@clerk/clerk-react'
import './App.css'

const ROLES = ['Citizen', 'Politician', 'Moderator', 'Admin']

const STORAGE_KEY = 'fsad-platform-state-v1'

function loadInitialState() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}

function createEmptyState() {
  return {
    issues: [],
    updates: [],
    users: [
      { id: 'citizen-1', name: 'Alice Citizen', role: 'Citizen' },
      { id: 'citizen-2', name: 'Bob Citizen', role: 'Citizen' },
      { id: 'politician-1', name: 'Jane Politician', role: 'Politician' },
      { id: 'moderator-1', name: 'Mike Moderator', role: 'Moderator' },
      { id: 'admin-1', name: 'Super Admin', role: 'Admin' },
    ],
  }
}

function usePlatformState() {
  const [state, setState] = useState(() => loadInitialState() ?? createEmptyState())

  useEffect(() => {
    saveState(state)
  }, [state])

  const addIssue = (issue) => {
    setState((prev) => ({
      ...prev,
      issues: [
        {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          status: 'Open',
          responses: [],
          ...issue,
        },
        ...prev.issues,
      ],
    }))
  }

  const addUpdate = (update) => {
    setState((prev) => ({
      ...prev,
      updates: [
        {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          ...update,
        },
        ...prev.updates,
      ],
    }))
  }

  const respondToIssue = (issueId, response) => {
    setState((prev) => ({
      ...prev,
      issues: prev.issues.map((issue) =>
        issue.id === issueId
          ? {
              ...issue,
              status: response.closes ? 'Closed' : issue.status,
              responses: [
                {
                  id: crypto.randomUUID(),
                  createdAt: new Date().toISOString(),
                  ...response,
                },
                ...(issue.responses ?? []),
              ],
            }
          : issue,
      ),
    }))
  }

  const moderateContent = ({ type, id, action, reason }) => {
    setState((prev) => {
      if (type === 'issue') {
        return {
          ...prev,
          issues: prev.issues.map((issue) =>
            issue.id === id
              ? {
                  ...issue,
                  moderated: true,
                  moderationAction: action,
                  moderationReason: reason,
                }
              : issue,
          ),
        }
      }

      if (type === 'update') {
        return {
          ...prev,
          updates: prev.updates.map((update) =>
            update.id === id
              ? {
                  ...update,
                  moderated: true,
                  moderationAction: action,
                  moderationReason: reason,
                }
              : update,
          ),
        }
      }

      return prev
    })
  }

  const addUser = (user) => {
    setState((prev) => ({
      ...prev,
      users: [
        ...prev.users,
        {
          id: crypto.randomUUID(),
          ...user,
        },
      ],
    }))
  }

  const removeUser = (id) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== id),
    }))
  }

  const value = useMemo(
    () => ({
      state,
      addIssue,
      addUpdate,
      respondToIssue,
      moderateContent,
      addUser,
      removeUser,
    }),
    [state],
  )

  return value
}

function RoleBadge({ role }) {
  return <span className={`role-badge role-${role.toLowerCase()}`}>{role}</span>
}

function Header({ currentUser, onLogout }) {
  return (
    <header className="app-header">
      <div>
        <h1 className="app-title">Citizen–Representative Platform</h1>
        <p className="app-subtitle">Improve interaction between citizens and politicians</p>
      </div>
      <div className="user-summary">
        {currentUser ? (
          <>
            <div>
              <div className="user-name">{currentUser.name}</div>
              <RoleBadge role={currentUser.role} />
            </div>
            <div className="user-controls">
              <button className="btn secondary" onClick={onLogout} type="button">
                Switch role
              </button>
              <UserButton afterSignOutUrl="/" />
            </div>
          </>
        ) : (
          <div className="muted">Signed in via Clerk – choose a role below.</div>
        )}
      </div>
    </header>
  )
}

function LoginScreen({ users, onLogin, suggestedName = '' }) {
  const [selectedRole, setSelectedRole] = useState('Citizen')
  const [name, setName] = useState(suggestedName)

  const filteredUsers = users.filter((u) => u.role === selectedRole)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (filteredUsers.length > 0) {
      const user = filteredUsers[0]
      onLogin(user)
      return
    }

    if (!name.trim()) return
    onLogin({ id: `temp-${Date.now()}`, name: name.trim(), role: selectedRole })
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <h2>Select your role</h2>
        <p className="muted">Pick a role and enter the name to use inside the platform.</p>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field">
            <span>Role</span>
            <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Name for this session</span>
            <input
              type="text"
              placeholder="This will appear on issues and updates"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <button type="submit" className="btn primary full-width">
            Continue as {selectedRole}
          </button>
        </form>
      </div>
    </div>
  )
}

function CitizenDashboard({ currentUser, issues, updates, onAddIssue }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Infrastructure')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return
    onAddIssue({
      title: title.trim(),
      description: description.trim(),
      category,
      createdBy: currentUser.name,
      createdById: currentUser.id,
    })
    setTitle('')
    setDescription('')
  }

  return (
    <div className="layout-two-column">
      <section className="panel">
        <h2>Report an issue or provide feedback</h2>
        <p className="muted">
          Describe your concern or suggestion. Your representatives and moderators will be able to
          see and respond.
        </p>
        <form onSubmit={handleSubmit} className="stack gap-md">
          <label className="field">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option>Infrastructure</option>
              <option>Public safety</option>
              <option>Health</option>
              <option>Education</option>
              <option>Environment</option>
              <option>Other</option>
            </select>
          </label>

          <label className="field">
            <span>Title</span>
            <input
              type="text"
              placeholder="Short summary of the issue"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Details</span>
            <textarea
              rows={4}
              placeholder="Explain what is happening, where, and how it affects you."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <button type="submit" className="btn primary align-start">
            Submit issue
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Latest updates from politicians</h2>
        {updates.length === 0 ? (
          <p className="muted">No updates have been posted yet.</p>
        ) : (
          <ul className="item-list">
            {updates.map((update) => (
              <li key={update.id} className="item-card">
                <div className="item-header">
                  <div>
                    <h3>{update.title}</h3>
                    <p className="muted">
                      By {update.createdBy} ·{' '}
                      {new Date(update.createdAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                </div>
                <p>{update.body}</p>
                {update.moderated && (
                  <p className="badge muted">
                    Moderated: {update.moderationAction} – {update.moderationReason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function PoliticianDashboard({ currentUser, issues, updates, onAddUpdate, onRespond }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim() || !body.trim()) return
    onAddUpdate({
      title: title.trim(),
      body: body.trim(),
      createdBy: currentUser.name,
      createdById: currentUser.id,
    })
    setTitle('')
    setBody('')
  }

  const openIssues = issues.filter((i) => i.status === 'Open')

  return (
    <div className="layout-two-column">
      <section className="panel">
        <h2>Post an update</h2>
        <p className="muted">
          Share progress on initiatives, responses to issues, or general announcements for citizens.
        </p>
        <form onSubmit={handleSubmit} className="stack gap-md">
          <label className="field">
            <span>Title</span>
            <input
              type="text"
              placeholder="Update headline"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Message</span>
            <textarea
              rows={4}
              placeholder="Write a clear, respectful update."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>

          <button type="submit" className="btn primary align-start">
            Publish update
          </button>
        </form>

        {updates.length > 0 && (
          <>
            <h3 className="section-subtitle">Your recent updates</h3>
            <ul className="item-list compact">
              {updates
                .filter((u) => u.createdById === currentUser.id)
                .map((update) => (
                  <li key={update.id} className="item-card">
                    <h4>{update.title}</h4>
                    <p className="muted">
                      {new Date(update.createdAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </li>
                ))}
            </ul>
          </>
        )}
      </section>

      <section className="panel">
        <h2>Citizen concerns</h2>
        {openIssues.length === 0 ? (
          <p className="muted">There are no open issues right now.</p>
        ) : (
          <ul className="item-list">
            {openIssues.map((issue) => (
              <IssueResponseCard
                key={issue.id}
                issue={issue}
                currentUser={currentUser}
                onRespond={onRespond}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function IssueResponseCard({ issue, currentUser, onRespond }) {
  const [message, setMessage] = useState('')
  const [close, setClose] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!message.trim()) return
    onRespond(issue.id, {
      from: currentUser.name,
      fromRole: currentUser.role,
      message: message.trim(),
      closes: close,
    })
    setMessage('')
    setClose(false)
  }

  return (
    <li className="item-card">
      <div className="item-header">
        <div>
          <h3>{issue.title}</h3>
          <p className="muted">
            {issue.category} · Reported by {issue.createdBy} ·{' '}
            {new Date(issue.createdAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </p>
        </div>
        <span className={`badge status-${issue.status.toLowerCase()}`}>{issue.status}</span>
      </div>
      <p>{issue.description}</p>
      {issue.responses && issue.responses.length > 0 && (
        <div className="responses">
          <h4>Previous responses</h4>
          <ul className="responses-list">
            {issue.responses.map((r) => (
              <li key={r.id}>
                <strong>
                  {r.from} ({r.fromRole})
                </strong>
                <span className="muted">
                  {' '}
                  ·{' '}
                  {new Date(r.createdAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
                <p>{r.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form onSubmit={handleSubmit} className="stack gap-sm response-form">
        <label className="field">
          <span>Your response</span>
          <textarea
            rows={3}
            placeholder="Reply respectfully and clearly."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={close}
            onChange={(e) => setClose(e.target.checked)}
          />
          <span>Mark issue as resolved</span>
        </label>
        <button type="submit" className="btn secondary align-start">
          Post response
        </button>
      </form>
    </li>
  )
}

function ModeratorDashboard({ issues, updates, onModerate }) {
  const [filter, setFilter] = useState('All')
  const [reason, setReason] = useState('')

  const filteredIssues =
    filter === 'Flagged' ? issues.filter((i) => i.moderated) : issues.slice(0, 50)

  const filteredUpdates =
    filter === 'Flagged' ? updates.filter((u) => u.moderated) : updates.slice(0, 50)

  const act = (type, id, action) => {
    if (!reason.trim()) return
    onModerate({ type, id, action, reason: reason.trim() })
    setReason('')
  }

  return (
    <div className="layout-two-column">
      <section className="panel">
        <h2>Moderation queue</h2>
        <p className="muted">
          Review issues and updates to ensure respectful communication and resolve conflicts.
        </p>
        <div className="toolbar">
          <label className="field inline">
            <span>View</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option>All</option>
              <option>Flagged</option>
            </select>
          </label>
          <label className="field flex-1">
            <span>Moderation note</span>
            <input
              type="text"
              placeholder="Reason (e.g. off-topic, disrespectful)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </div>

        <h3 className="section-subtitle">Issues</h3>
        {filteredIssues.length === 0 ? (
          <p className="muted">No issues to review.</p>
        ) : (
          <ul className="item-list compact">
            {filteredIssues.map((issue) => (
              <li key={issue.id} className="item-card">
                <div className="item-header">
                  <div>
                    <h4>{issue.title}</h4>
                    <p className="muted">
                      {issue.category} · by {issue.createdBy}
                    </p>
                  </div>
                  <span className={`badge status-${issue.status.toLowerCase()}`}>
                    {issue.status}
                  </span>
                </div>
                <p>{issue.description}</p>
                {issue.moderated && (
                  <p className="badge muted">
                    Moderated: {issue.moderationAction} – {issue.moderationReason}
                  </p>
                )}
                <div className="button-row">
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={() => act('issue', issue.id, 'Hidden')}
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={() => act('issue', issue.id, 'Edited')}
                  >
                    Mark as edited
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Updates</h2>
        {filteredUpdates.length === 0 ? (
          <p className="muted">No updates to review.</p>
        ) : (
          <ul className="item-list compact">
            {filteredUpdates.map((update) => (
              <li key={update.id} className="item-card">
                <div className="item-header">
                  <div>
                    <h4>{update.title}</h4>
                    <p className="muted">
                      by {update.createdBy} ·{' '}
                      {new Date(update.createdAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                </div>
                <p>{update.body}</p>
                {update.moderated && (
                  <p className="badge muted">
                    Moderated: {update.moderationAction} – {update.moderationReason}
                  </p>
                )}
                <div className="button-row">
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={() => act('update', update.id, 'Hidden')}
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={() => act('update', update.id, 'Edited')}
                  >
                    Mark as edited
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function AdminDashboard({ users, onAddUser, onRemoveUser }) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('Citizen')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onAddUser({ name: name.trim(), role })
    setName('')
  }

  const grouped = ROLES.reduce((acc, r) => {
    acc[r] = users.filter((u) => u.role === r)
    return acc
  }, {})

  return (
    <div className="layout-two-column">
      <section className="panel">
        <h2>Manage users and roles</h2>
        <p className="muted">
          Add or remove platform accounts and ensure each person has the correct role.
        </p>
        <form onSubmit={handleSubmit} className="stack gap-md">
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              placeholder="Person’s full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Role</span>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn primary align-start">
            Add user
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Current users</h2>
        {ROLES.map((r) => (
          <div key={r} className="role-group">
            <h3>
              <RoleBadge role={r} /> ({grouped[r].length})
            </h3>
            {grouped[r].length === 0 ? (
              <p className="muted">No users with this role.</p>
            ) : (
              <ul className="item-list compact">
                {grouped[r].map((u) => (
                  <li key={u.id} className="item-card compact-row">
                    <span>{u.name}</span>
                    <button
                      type="button"
                      className="btn subtle danger"
                      onClick={() => onRemoveUser(u.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}

function App() {
  const { state, addIssue, addUpdate, respondToIssue, moderateContent, addUser, removeUser } =
    usePlatformState()
  const [currentUser, setCurrentUser] = useState(null)
  const { user } = useUser()

  const handleLogout = () => {
    setCurrentUser(null)
  }

  const effectiveUser = currentUser

  let dashboard = null
  if (!effectiveUser) {
    const suggestedName =
      user?.fullName || user?.primaryEmailAddress?.emailAddress || user?.username || ''
    dashboard = (
      <LoginScreen
        users={state.users}
        onLogin={(u) =>
          setCurrentUser({
            ...u,
            clerkUserId: user?.id ?? null,
          })
        }
        suggestedName={suggestedName}
      />
    )
  } else if (effectiveUser.role === 'Citizen') {
    dashboard = (
      <CitizenDashboard
        currentUser={effectiveUser}
        issues={state.issues}
        updates={state.updates}
        onAddIssue={addIssue}
      />
    )
  } else if (effectiveUser.role === 'Politician') {
    dashboard = (
      <PoliticianDashboard
        currentUser={effectiveUser}
        issues={state.issues}
        updates={state.updates}
        onAddUpdate={addUpdate}
        onRespond={respondToIssue}
      />
    )
  } else if (effectiveUser.role === 'Moderator') {
    dashboard = (
      <ModeratorDashboard
        issues={state.issues}
        updates={state.updates}
        onModerate={moderateContent}
      />
    )
  } else if (effectiveUser.role === 'Admin') {
    dashboard = (
      <AdminDashboard users={state.users} onAddUser={addUser} onRemoveUser={removeUser} />
    )
  }

  return (
    <div className="app-shell">
      <Header currentUser={effectiveUser} onLogout={handleLogout} />
      <main className="app-main">{dashboard}</main>
      <footer className="app-footer">
        <span>FSAD-PS08 · Interaction between citizens and politicians</span>
      </footer>
    </div>
  )
}

export default App
