import { useCallback, useEffect, useState } from 'react'
import { Check, LoaderCircle, Search, Shield, UserMinus, UserPlus, Users } from 'lucide-react'
import { messagingRequest } from '../../lib/messaging.js'
import Avatar from '../../components/ui/Avatar.jsx'
import GlassDialog from '../../components/ui/GlassDialog.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/i

export function GroupCreateDialog({ onClose, onCreated }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [username, setUsername] = useState('')
  const [candidate, setCandidate] = useState(null)
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function searchUser(event) {
    event?.preventDefault()
    const term = username.trim()
    if (!USERNAME_PATTERN.test(term)) {
      setError('Enter an exact username with 3 to 32 letters, numbers, or underscores.')
      return
    }
    setLoading(true)
    setError('')
    setCandidate(null)
    try {
      const result = await messagingRequest(`/groups/users/lookup?username=${encodeURIComponent(term)}`)
      setCandidate(result)
    } catch (lookupError) {
      setError(lookupError.message)
    } finally {
      setLoading(false)
    }
  }

  function addCandidate() {
    if (!candidate || members.some((member) => member.user_id === candidate.user_id)) return
    setMembers((current) => [...current, candidate])
    setCandidate(null)
    setUsername('')
  }

  async function createGroup(event) {
    event.preventDefault()
    if (members.length < 1) {
      setError('Add at least one other Textovert user to create a group.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await messagingRequest('/groups', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          avatarUrl: avatarUrl.trim() || null,
          memberIds: members.map((member) => member.user_id),
        }),
      })
      onCreated(result.conversationId)
      onClose()
    } catch (createError) {
      setError(createError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <GlassDialog
      open
      onClose={onClose}
      titleId="create-group-title"
      eyebrow="GROUP CHAT"
      title="Bring people together."
      description="Choose a name and add existing Textovert users by their exact username."
      closeLabel="Close group creation"
      disableClose={saving}
    >
      <form className="group-form" onSubmit={createGroup}>
        <label className="field">
          <span>Group name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            required
            data-autofocus
          />
        </label>
        <label className="field">
          <span>Description <small>Optional</small></span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            rows={2}
          />
        </label>
        <label className="field">
          <span>Avatar image URL <small>Optional · HTTPS</small></span>
          <input
            type="url"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            placeholder="https://…"
          />
        </label>
        <div className="group-member-search">
          <label className="field">
            <span>Add members</span>
            <span className="input-wrap">
              <Search size={16} aria-hidden="true" />
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9_]{3,32}"
                autoComplete="off"
                placeholder="Search username"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    searchUser()
                  }
                }}
              />
            </span>
          </label>
          <button type="button" className="btn btn-quiet" disabled={loading} onClick={searchUser}>
            {loading ? <LoaderCircle className="loading-icon" size={14} /> : <Search size={14} />}
            Search
          </button>
        </div>
        {candidate && (
          <div className="group-candidate glass-tint">
            <Avatar url={candidate.avatar_url} name={candidate.display_name || candidate.username} size="md" />
            <span className="lookup-copy">
              <strong>{candidate.display_name || candidate.username}</strong>
              <small>@{candidate.username}</small>
            </span>
            <button
              type="button"
              className="lookup-action"
              onClick={addCandidate}
              disabled={members.some((item) => item.user_id === candidate.user_id)}
            >
              {members.some((item) => item.user_id === candidate.user_id) ? 'Added' : 'Add'}
            </button>
          </div>
        )}
        {members.length > 0 && (
          <div className="group-selected-members" aria-label="Selected group members">
            {members.map((member) => (
              <span className="group-member-chip" key={member.user_id}>
                {member.display_name || member.username}
                <button
                  type="button"
                  onClick={() => setMembers((current) => current.filter((entry) => entry.user_id !== member.user_id))}
                  aria-label={`Remove ${member.username}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {error && <p className="form-notice" role="alert">{error}</p>}
        <footer className="group-dialog-actions">
          <small>{members.length} member{members.length === 1 ? '' : 's'} selected · You’ll be the admin</small>
          <button className="btn btn-primary" type="submit" disabled={saving || members.length < 1}>
            {saving && <LoaderCircle className="loading-icon" size={15} aria-hidden="true" />}
            {saving ? 'Creating…' : 'Create group'}
          </button>
        </footer>
      </form>
    </GlassDialog>
  )
}

export function GroupDetailsPanel({
  conversation,
  onClose,
  onChanged,
  onLeft,
  onMembersChange,
}) {
  const [members, setMembers] = useState([])
  const [name, setName] = useState(conversation.title || '')
  const [description, setDescription] = useState(conversation.description || '')
  const [avatarUrl, setAvatarUrl] = useState(conversation.avatar_url || '')
  const [username, setUsername] = useState('')
  const [candidate, setCandidate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmState, setConfirmState] = useState(null)
  const isAdmin = conversation.my_role === 'admin'

  const loadMembers = useCallback(async () => {
    try {
      const result = await messagingRequest(`/groups/${conversation.id}/members`)
      const nextMembers = result.members || []
      setMembers(nextMembers)
      onMembersChange(conversation.id, nextMembers)
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoading(false)
    }
  }, [conversation.id, onMembersChange])

  useEffect(() => {
    let cancelled = false
    messagingRequest(`/groups/${conversation.id}/members`)
      .then((result) => {
        if (cancelled) return
        const nextMembers = result.members || []
        setMembers(nextMembers)
        onMembersChange(conversation.id, nextMembers)
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [conversation.id, onMembersChange])

  async function searchUser(event) {
    event.preventDefault()
    const term = username.trim()
    if (!USERNAME_PATTERN.test(term)) {
      setError('Enter an exact username with 3 to 32 letters, numbers, or underscores.')
      return
    }
    setBusy(true)
    setError('')
    setCandidate(null)
    try {
      setCandidate(await messagingRequest(`/groups/users/lookup?username=${encodeURIComponent(term)}`))
    } catch (lookupError) {
      setError(lookupError.message)
    } finally {
      setBusy(false)
    }
  }

  async function addMember() {
    if (!candidate || members.some((member) => member.user_id === candidate.user_id)) return
    setBusy(true)
    setError('')
    try {
      await messagingRequest(`/groups/${conversation.id}/members`, {
        method: 'POST',
        body: JSON.stringify({ memberIds: [candidate.user_id] }),
      })
      setCandidate(null)
      setUsername('')
      await loadMembers()
      onChanged()
    } catch (addError) {
      setError(addError.message)
    } finally {
      setBusy(false)
    }
  }

  async function saveDetails(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await messagingRequest(`/groups/${conversation.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, description, avatarUrl: avatarUrl.trim() || null }),
      })
      onChanged()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setBusy(false)
    }
  }

  async function executeMemberChange(member, action) {
    setBusy(true)
    setError('')
    try {
      await messagingRequest(
        action === 'promote'
          ? `/groups/${conversation.id}/members/${member.user_id}/promote`
          : `/groups/${conversation.id}/members/${member.user_id}`,
        { method: action === 'promote' ? 'POST' : 'DELETE' },
      )
      setConfirmState(null)
      await loadMembers()
      onChanged()
    } catch (memberError) {
      setError(memberError.message)
      setConfirmState(null)
    } finally {
      setBusy(false)
    }
  }

  async function toggleMute() {
    setBusy(true)
    setError('')
    try {
      await messagingRequest(`/groups/${conversation.id}/mute`, {
        method: 'PATCH',
        body: JSON.stringify({ muted: !conversation.muted }),
      })
      onChanged()
    } catch (muteError) {
      setError(muteError.message)
    } finally {
      setBusy(false)
    }
  }

  async function executeLeaveGroup() {
    setBusy(true)
    setError('')
    try {
      await messagingRequest(`/groups/${conversation.id}/leave`, { method: 'POST' })
      setConfirmState(null)
      onLeft()
    } catch (leaveError) {
      setError(leaveError.message)
      setConfirmState(null)
      setBusy(false)
    }
  }

  return (
    <>
      <GlassDialog
        open
        variant="drawer"
        onClose={onClose}
        titleId="group-details-title"
        eyebrow="GROUP INFORMATION"
        title="Group details"
        closeLabel="Close group details"
        disableClose={Boolean(confirmState)}
      >
        <div className="group-details-summary glass-tint">
          <Avatar url={conversation.avatar_url} name={conversation.title} size="lg" />
          <span>
            <strong>{conversation.title}</strong>
            {conversation.description && <small>{conversation.description}</small>}
            <small>{members.length} member{members.length === 1 ? '' : 's'} · You are {conversation.my_role}</small>
          </span>
        </div>

        <button className="group-mute-button" type="button" onClick={toggleMute} disabled={busy}>
          {conversation.muted ? 'Unmute group notifications' : 'Mute group notifications'}
        </button>

        {isAdmin && (
          <form className="group-form group-edit-form" onSubmit={saveDetails}>
            <label className="field">
              <span>Group name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={2} />
            </label>
            <label className="field">
              <span>Avatar image URL <small>Optional · HTTPS</small></span>
              <input type="url" value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} />
            </label>
            <button className="btn btn-quiet" type="submit" disabled={busy}>
              Save group details
            </button>
          </form>
        )}

        {isAdmin && (
          <form className="group-member-search" onSubmit={searchUser}>
            <label className="field">
              <span>Add a member</span>
              <span className="input-wrap">
                <Search size={16} aria-hidden="true" />
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  minLength={3}
                  maxLength={32}
                  pattern="[a-zA-Z0-9_]{3,32}"
                  placeholder="Exact username"
                />
              </span>
            </label>
            <button className="btn btn-quiet" type="submit" disabled={busy}>
              <Search size={14} aria-hidden="true" /> Search
            </button>
          </form>
        )}

        {candidate && (
          <div className="group-candidate glass-tint">
            <Avatar url={candidate.avatar_url} name={candidate.display_name || candidate.username} size="md" />
            <span className="lookup-copy">
              <strong>{candidate.display_name || candidate.username}</strong>
              <small>@{candidate.username}</small>
            </span>
            <button
              className="lookup-action"
              type="button"
              disabled={busy || members.some((member) => member.user_id === candidate.user_id)}
              onClick={addMember}
            >
              <UserPlus size={14} aria-hidden="true" />
              {members.some((member) => member.user_id === candidate.user_id) ? 'Member' : 'Add'}
            </button>
          </div>
        )}

        <div className="group-members-heading">
          <Users size={16} aria-hidden="true" />
          <strong>Members</strong>
          <span>{members.length}</span>
        </div>

        <div className="group-members-list">
          {loading ? (
            <p className="list-status">
              <LoaderCircle className="loading-icon" size={15} aria-hidden="true" /> Loading members…
            </p>
          ) : members.map((member) => (
            <div className="group-member-row" key={member.user_id}>
              <Avatar url={member.avatar_url} name={member.display_name || member.username} size="sm" />
              <span>
                <strong>{member.display_name || member.username}</strong>
                <small>@{member.username}</small>
              </span>
              {member.role === 'admin' ? (
                <small className="group-role"><Shield size={12} aria-hidden="true" /> Admin</small>
              ) : isAdmin && (
                <div className="group-member-actions">
                  <button
                    type="button"
                    onClick={() => executeMemberChange(member, 'promote')}
                    disabled={busy}
                    aria-label={`Promote ${member.username} to admin`}
                    title="Promote to admin"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmState({ type: 'remove', member })}
                    disabled={busy}
                    aria-label={`Remove ${member.username}`}
                    title="Remove member"
                  >
                    <UserMinus size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {error && <p className="form-notice" role="alert" style={{ marginTop: 12 }}>{error}</p>}

        <button
          className="group-leave-button"
          type="button"
          onClick={() => setConfirmState({ type: 'leave' })}
          disabled={busy}
        >
          Leave group
        </button>
      </GlassDialog>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.type === 'leave' ? `Leave ${conversation.title}?` : `Remove @${confirmState?.member?.username}?`}
        message={confirmState?.type === 'leave'
          ? 'You will stop receiving messages from this group unless added again. If you are the last admin, ownership transfers automatically.'
          : 'They will immediately lose access to new messages and be removed from this group.'}
        confirmLabel={confirmState?.type === 'leave' ? 'Leave group' : 'Remove member'}
        destructive
        busy={busy}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState?.type === 'leave') executeLeaveGroup()
          else if (confirmState?.member) executeMemberChange(confirmState.member, 'remove')
        }}
      />
    </>
  )
}
