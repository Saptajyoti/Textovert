import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { ArrowDown, CircleHelp, MessageCircle, Plus, SquarePen, Users } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/useAuth.js'
import { getAccessToken, getSocketUrl, messagingRequest } from '../lib/messaging.js'
import { supabase } from '../lib/supabase.js'
import { uploadAttachment, validateAttachment } from '../features/conversations/attachments.js'
import { GroupCreateDialog, GroupDetailsPanel } from '../features/conversations/GroupManagement.jsx'
import NotificationCenter from '../features/notifications/NotificationCenter.jsx'
import NotificationSettings from '../features/notifications/NotificationSettings.jsx'
import GlassRail from '../features/messaging/GlassRail.jsx'
import SidebarPanel from '../features/messaging/SidebarPanel.jsx'
import ThreadHeader from '../features/messaging/ThreadHeader.jsx'
import MessageBubble from '../features/messaging/MessageBubble.jsx'
import SearchDrawer from '../features/messaging/SearchDrawer.jsx'
import ComposerCapsule from '../features/messaging/ComposerCapsule.jsx'
import NewChatDialog from '../features/messaging/NewChatDialog.jsx'
import Toast from '../components/ui/Toast.jsx'

const MESSAGE_PAGE_SIZE = 50
const DEFAULT_PREFERENCES = {
  in_app_enabled: true,
  browser_enabled: false,
  sound_enabled: false,
  messages_enabled: true,
  invitations_enabled: true,
  preview_enabled: false,
  while_open_enabled: false,
}

function mergeMessage(messages, message, clientId) {
  const withoutOptimistic = clientId
    ? messages.filter((item) => item.clientId !== clientId)
    : messages
  if (withoutOptimistic.some((item) => item.id === message.id)) return withoutOptimistic
  return [...withoutOptimistic, message].sort((left, right) => (
    new Date(left.created_at) - new Date(right.created_at) || left.id.localeCompare(right.id)
  ))
}

function dateBucketKey(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function formatDateDivider(value) {
  const date = new Date(value)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((today - target) / 86_400_000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

export default function ChatPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [query, setQuery] = useState('')
  const [conversations, setConversations] = useState([])
  const [invitations, setInvitations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessageIds, setNewMessageIds] = useState(() => new Set())
  const [cursor, setCursor] = useState(null)
  const [hasOlder, setHasOlder] = useState(false)
  const [loadingConversations, setLoadingConversations] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [sending, setSending] = useState(false)
  const [connection, setConnection] = useState('connecting')
  const [partnerOnline, setPartnerOnline] = useState(null)
  const [typingUserIds, setTypingUserIds] = useState([])
  const [pendingAttachment, setPendingAttachment] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [replyTarget, setReplyTarget] = useState(null)
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [messageSearch, setMessageSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchHasMore, setSearchHasMore] = useState(false)
  const [highlightMessageId, setHighlightMessageId] = useState(null)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [showMobileConversation, setShowMobileConversation] = useState(false)
  const [showNewChat, setShowNewChat] = useState(false)
  const [showGroupCreate, setShowGroupCreate] = useState(false)
  const [showGroupDetails, setShowGroupDetails] = useState(false)
  const [groupMemberState, setGroupMemberState] = useState({ conversationId: null, members: [] })

  const [usernameSearch, setUsernameSearch] = useState('')
  const [lookupResult, setLookupResult] = useState(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [invitationSending, setInvitationSending] = useState(false)
  const [respondingInvitationId, setRespondingInvitationId] = useState('')
  const [invitationNotice, setInvitationNotice] = useState('')
  const [invitationError, setInvitationError] = useState('')

  const [notifications, setNotifications] = useState([])
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [unreadCounts, setUnreadCounts] = useState({})
  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false)
  const [notificationPreferences, setNotificationPreferences] = useState(DEFAULT_PREFERENCES)
  const [notificationSettingsLoading, setNotificationSettingsLoading] = useState(false)
  const [notificationSettingsError, setNotificationSettingsError] = useState('')
  const [browserPermission, setBrowserPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )
  const [pushConfigured, setPushConfigured] = useState(false)

  const socketRef = useRef(null)
  const activeIdRef = useRef(null)
  const typingStopTimerRef = useRef(null)
  const typingStartSentAtRef = useRef(0)
  const readRequestedRef = useRef(new Set())
  const readByMessageRef = useRef(new Map())
  const threadRef = useRef(null)
  const shouldScrollToBottom = useRef(true)
  const olderScrollPosition = useRef(null)
  const uploadControllerRef = useRef(null)
  const messageRefs = useRef(new Map())
  const notificationPreferencesRef = useRef(notificationPreferences)
  const recentSoundEventRef = useRef(new Set())
  const showMobileConversationRef = useRef(showMobileConversation)
  const cancelUploadRef = useRef(null)
  const toastTimerRef = useRef(null)
  const notifRefreshTimerRef = useRef(null)

  const activeConversation = conversations.find((conversation) => conversation.id === activeId)
  const groupMembers = useMemo(() => (
    groupMemberState.conversationId === activeId ? groupMemberState.members : []
  ), [activeId, groupMemberState])
  const groupMembersById = useMemo(
    () => new Map(groupMembers.map((member) => [member.user_id, member])),
    [groupMembers],
  )
  const firstUnreadMessageId = messages.find((message) => (
    !message.pending && message.sender_id !== user?.id && !message.read
  ))?.id
  const filteredConversations = useMemo(() => conversations.filter((conversation) => (
    (conversation.title || 'Private conversation').toLowerCase().includes(query.toLowerCase())
  )), [conversations, query])

  const showToast = useCallback((message) => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2200)
  }, [])

  // Explicit conversationId prevents stale async overwrites when switching groups
  const updateGroupMembers = useCallback((conversationId, members) => {
    if (!conversationId) return
    setGroupMemberState((current) => (
      activeIdRef.current === conversationId || current.conversationId === conversationId
        ? { conversationId, members }
        : current
    ))
  }, [])

  const groupMemberName = useCallback((memberId) => {
    const member = groupMembersById.get(memberId)
    return member?.display_name || member?.username || 'Group member'
  }, [groupMembersById])

  useEffect(() => {
    let cancelled = false
    if (activeConversation?.kind !== 'group') return undefined
    const targetId = activeConversation.id
    messagingRequest(`/groups/${targetId}/members`)
      .then((result) => {
        if (!cancelled) updateGroupMembers(targetId, result.members || [])
      })
      .catch((membersError) => {
        if (!cancelled) setError(membersError.message)
      })
    return () => { cancelled = true }
  }, [activeConversation?.id, activeConversation?.kind, updateGroupMembers])

  const stopTyping = useCallback((conversationId = activeIdRef.current) => {
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current)
      typingStopTimerRef.current = null
    }
    if (conversationId && socketRef.current?.connected) {
      socketRef.current.emit('typing:stop', { conversationId })
    }
    typingStartSentAtRef.current = 0
  }, [])

  const handleTypingChange = useCallback((value) => {
    if (!value.trim()) {
      stopTyping()
      return
    }
    const socket = socketRef.current
    const conversationId = activeIdRef.current
    if (!socket?.connected || !conversationId) return
    const now = Date.now()
    if (now - typingStartSentAtRef.current >= 1500) {
      socket.emit('typing:start', { conversationId })
      typingStartSentAtRef.current = now
    }
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current)
    typingStopTimerRef.current = window.setTimeout(() => stopTyping(conversationId), 2500)
  }, [stopTyping])

  const loadConversations = useCallback(async () => {
    setLoadingConversations(true)
    try {
      const result = await messagingRequest('/conversations')
      setConversations(result.conversations || [])
      setError('')
      return result.conversations || []
    } catch (loadError) {
      setError(loadError.message)
      return null
    } finally {
      setLoadingConversations(false)
    }
  }, [])

  const loadInvitations = useCallback(async () => {
    try {
      const result = await messagingRequest('/conversations/invitations')
      setInvitations(result.invitations || [])
    } catch (loadError) {
      setInvitationError(loadError.message)
    }
  }, [])

  const loadNotifications = useCallback(async () => {
    setLoadingNotifications(true)
    setNotificationsError('')
    try {
      const result = await messagingRequest('/notifications')
      setNotifications(result.notifications || [])
      setUnreadNotificationCount(result.unreadCount || 0)
    } catch (loadError) {
      setNotificationsError(loadError.message)
    } finally {
      setLoadingNotifications(false)
    }
  }, [])

  const loadUnreadCounts = useCallback(async () => {
    try {
      const result = await messagingRequest('/notifications/unread-counts')
      setUnreadCounts(Object.fromEntries((result.unreadCounts || []).map((item) => [
        item.conversationId,
        item.count,
      ])))
    } catch (loadError) {
      setError(loadError.message)
    }
  }, [])

  const loadNotificationPreferences = useCallback(async () => {
    try {
      const [preferenceResult, pushResult] = await Promise.all([
        messagingRequest('/notifications/preferences'),
        messagingRequest('/notifications/push/public-key'),
      ])
      setNotificationPreferences(preferenceResult.preferences)
      setPushConfigured(Boolean(pushResult.enabled && pushResult.publicKey))
    } catch (loadError) {
      setNotificationSettingsError(loadError.message)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadConversations()
      loadInvitations()
      loadNotifications()
      loadUnreadCounts()
      loadNotificationPreferences()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadConversations, loadInvitations, loadNotifications, loadNotificationPreferences, loadUnreadCounts, user?.id])

  async function updateNotificationPreference(key, value) {
    setNotificationSettingsLoading(true)
    setNotificationSettingsError('')
    try {
      const result = await messagingRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: value }),
      })
      setNotificationPreferences(result.preferences)
    } catch (saveError) {
      setNotificationSettingsError(saveError.message)
    } finally {
      setNotificationSettingsLoading(false)
    }
  }

  async function getBrowserPushSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
    const registration = await navigator.serviceWorker.getRegistration('/')
    return registration?.pushManager.getSubscription() || null
  }

  async function removeBrowserPushSubscription() {
    const subscription = await getBrowserPushSubscription()
    if (!subscription) return
    await messagingRequest('/notifications/push/subscriptions', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
    await subscription.unsubscribe()
  }

  async function enableBrowserNotifications() {
    setNotificationSettingsLoading(true)
    setNotificationSettingsError('')
    let subscription = null
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('This browser does not support Web Push notifications.')
      }
      let permission = Notification.permission
      if (permission === 'default') permission = await Notification.requestPermission()
      setBrowserPermission(permission)
      if (permission !== 'granted') {
        if (permission === 'denied') throw new Error('Browser notifications are blocked. Change permission in your browser settings to enable them.')
        throw new Error('Browser notification permission was not granted.')
      }

      const { publicKey, enabled } = await messagingRequest('/notifications/push/public-key')
      if (!enabled || !publicKey) throw new Error('Web Push is not configured on the server.')
      const registration = await navigator.serviceWorker.register('/service-worker.js')
      subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        const paddedPublicKey = publicKey.replace(/-/g, '+').replace(/_/g, '/')
          .padEnd(publicKey.length + (4 - publicKey.length % 4) % 4, '=')
        const applicationServerKey = Uint8Array.from(
          atob(paddedPublicKey),
          (character) => character.charCodeAt(0),
        )
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        })
      }
      await messagingRequest('/notifications/push/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      })
      const result = await messagingRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ browser_enabled: true }),
      })
      setNotificationPreferences(result.preferences)
      setPushConfigured(true)
    } catch (enableError) {
      if (subscription) {
        try {
          await messagingRequest('/notifications/push/subscriptions', {
            method: 'DELETE',
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          })
          await subscription.unsubscribe()
        } catch {
          setNotificationSettingsError(`${enableError.message} The subscription cleanup also failed; disable browser notifications after setup is restored.`)
          setNotificationSettingsLoading(false)
          return
        }
      }
      setNotificationSettingsError(enableError.message)
    } finally {
      setNotificationSettingsLoading(false)
    }
  }

  async function disableBrowserNotifications() {
    setNotificationSettingsLoading(true)
    setNotificationSettingsError('')
    try {
      const result = await messagingRequest('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ browser_enabled: false }),
      })
      setNotificationPreferences(result.preferences)
      await removeBrowserPushSubscription()
    } catch (disableError) {
      setNotificationSettingsError(disableError.message)
    } finally {
      setNotificationSettingsLoading(false)
    }
  }

  useEffect(() => {
    if (!user?.id) return undefined

    const socket = io(getSocketUrl(), {
      autoConnect: false,
      auth: (callback) => {
        getAccessToken()
          .then((accessToken) => callback({ accessToken }))
          .catch((authError) => {
            callback({ accessToken: '' })
            setError(authError.message)
          })
      },
    })
    socketRef.current = socket

    const scheduleNotificationRefresh = () => {
      if (notifRefreshTimerRef.current) window.clearTimeout(notifRefreshTimerRef.current)
      notifRefreshTimerRef.current = window.setTimeout(() => {
        loadNotifications()
        loadUnreadCounts()
      }, 250)
    }

    socket.on('connect', () => {
      setConnection('connected')
      setError('')
      setPartnerOnline(null)
      setTypingUserIds([])
      scheduleNotificationRefresh()
      loadInvitations()
      const conversationId = activeIdRef.current
      if (conversationId) {
        socket.emit('conversation:join', { conversationId }, (result) => {
          if (!result?.ok) setError(result?.error || 'Could not join this conversation.')
          else if (activeIdRef.current === conversationId && result.partnerOnline !== null) {
            setPartnerOnline(Boolean(result.partnerOnline))
          }
        })
      }
    })

    socket.on('disconnect', (reason) => {
      setConnection(reason === 'io client disconnect' ? 'disconnected' : 'reconnecting')
      setPartnerOnline(null)
      setTypingUserIds([])
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current)
      typingStopTimerRef.current = null
      typingStartSentAtRef.current = 0
    })

    socket.on('connect_error', (connectError) => {
      setConnection('disconnected')
      setError(connectError.message || 'Real-time connection failed. Retrying…')
    })

    socket.io.on('reconnect_attempt', () => setConnection('reconnecting'))

    socket.on('message:new', ({ message, clientId }) => {
      if (message?.conversation_id !== activeIdRef.current) return
      setNewMessageIds((current) => {
        const next = new Set(current)
        next.add(message.id)
        return next
      })
      setMessages((current) => mergeMessage(current, { ...message, reactions: [] }, clientId))
    })

    socket.on('presence:update', ({ conversationId, userId: changedUserId, online }) => {
      if (conversationId === activeIdRef.current && changedUserId !== user?.id) {
        setPartnerOnline(Boolean(online))
      }
    })

    socket.on('presence:error', ({ error: presenceError }) => {
      setError(presenceError || 'Presence is temporarily unavailable.')
    })

    socket.on('typing:update', ({ conversationId, userId: typingId, typing }) => {
      if (conversationId !== activeIdRef.current || typingId === user?.id) return
      setTypingUserIds((current) => {
        if (typing) return current.includes(typingId) ? current : [...current, typingId]
        return current.filter((id) => id !== typingId)
      })
    })

    socket.on('conversation:removed', ({ conversationId }) => {
      loadConversations()
      if (activeIdRef.current !== conversationId) return
      activeIdRef.current = null
      setActiveId(null)
      setMessages([])
      setShowGroupDetails(false)
      setShowMobileConversation(false)
      setError('You are no longer a member of this group.')
    })

    // Tracks unique readerIds per message so group read_count updates accurately in real time
    socket.on('message:read', ({ conversationId, messageIds, readerId }) => {
      if (conversationId !== activeIdRef.current || !Array.isArray(messageIds)) return
      const readIds = new Set(messageIds)
      messageIds.forEach((id) => readRequestedRef.current.delete(id))
      if (readerId) {
        for (const id of messageIds) {
          let readers = readByMessageRef.current.get(id)
          if (!readers) {
            readers = new Set()
            readByMessageRef.current.set(id, readers)
          }
          readers.add(readerId)
        }
      }
      setMessages((current) => current.map((message) => {
        if (message.sender_id !== user?.id || !readIds.has(message.id)) return message
        const trackedCount = readByMessageRef.current.get(message.id)?.size || 0
        const nextCount = Math.max(message.read_count || 0, trackedCount || 1)
        return { ...message, read: true, read_count: nextCount }
      }))
    })

    socket.on('message:reaction', ({ conversationId, messageId, userId: reactingUserId, reaction, action }) => {
      if (conversationId !== activeIdRef.current) return
      setMessages((current) => current.map((message) => {
        if (message.id !== messageId) return message
        const reactions = [...(message.reactions || [])]
        const index = reactions.findIndex((entry) => entry.reaction === reaction)
        const currentReaction = index >= 0 ? reactions[index] : null
        if (action === 'add') {
          if (currentReaction) {
            reactions[index] = {
              ...currentReaction,
              count: currentReaction.count + 1,
              mine: currentReaction.mine || reactingUserId === user?.id,
            }
          } else {
            reactions.push({ reaction, count: 1, mine: reactingUserId === user?.id })
          }
        } else if (currentReaction) {
          if (currentReaction.count <= 1) reactions.splice(index, 1)
          else {
            reactions[index] = {
              ...currentReaction,
              count: currentReaction.count - 1,
              mine: reactingUserId === user?.id ? false : currentReaction.mine,
            }
          }
        }
        return { ...message, reactions }
      }))
    })

    // Fix: server emits dedicated 'notification:preferences-changed' event
    socket.on('notification:preferences-changed', () => {
      loadNotificationPreferences()
    })

    socket.on('notification:changed', (event) => {
      scheduleNotificationRefresh()
      if (event?.type === 'invitation') loadInvitations()
      if (event?.type === 'invitation_accepted') loadConversations()
      if (event?.type === 'group') {
        loadConversations()
        const targetId = event.conversationId
        if (activeIdRef.current === targetId) {
          messagingRequest(`/groups/${targetId}/members`)
            .then((result) => updateGroupMembers(targetId, result.members || []))
            .catch((membersError) => setError(membersError.message))
        }
      }

      const currentPreferences = notificationPreferencesRef.current
      const isVisible = document.visibilityState === 'visible'
      const mobileView = window.matchMedia('(max-width: 720px)').matches
      const activeConversationVisible = isVisible &&
        activeIdRef.current === event?.conversationId &&
        (!mobileView || showMobileConversationRef.current)
      if (event?.type !== 'message' || !currentPreferences.sound_enabled ||
        !currentPreferences.messages_enabled || !isVisible ||
        (activeConversationVisible && !currentPreferences.while_open_enabled)) return

      const soundEventId = event.eventId || `${event.type}:${event.conversationId}`
      try {
        const key = 'textovert:played-notification-sounds'
        const previous = JSON.parse(localStorage.getItem(key) || '[]')
        if (Array.isArray(previous) && previous.includes(soundEventId)) return
        localStorage.setItem(key, JSON.stringify([
          ...(Array.isArray(previous) ? previous : []),
          soundEventId,
        ].slice(-100)))
      } catch {
        if (recentSoundEventRef.current.has(soundEventId)) return
      }
      recentSoundEventRef.current.add(soundEventId)
      if (recentSoundEventRef.current.size > 100) {
        recentSoundEventRef.current.delete(recentSoundEventRef.current.values().next().value)
      }
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return
        const audio = new AudioContextClass()
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 660
        gain.gain.setValueAtTime(0.035, audio.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12)
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.start()
        oscillator.stop(audio.currentTime + 0.12)
        oscillator.onended = () => audio.close().catch(() => {})
        audio.resume().catch(() => {})
      } catch {
        // Optional sound may be blocked by browser policy.
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session?.access_token) {
        socket.auth = { accessToken: session.access_token }
        socket.disconnect()
        socket.connect()
      }
    })

    socket.connect()
    return () => {
      if (notifRefreshTimerRef.current) window.clearTimeout(notifRefreshTimerRef.current)
      subscription.unsubscribe()
      socket.removeAllListeners()
      socket.io.removeAllListeners()
      socket.disconnect()
      socketRef.current = null
    }
  }, [loadConversations, loadInvitations, loadNotifications, loadNotificationPreferences, loadUnreadCounts, updateGroupMembers, user?.id])

  useEffect(() => {
    const reportVisibility = () => {
      const mobileView = window.matchMedia('(max-width: 720px)').matches
      const visible = document.visibilityState === 'visible' &&
        Boolean(activeIdRef.current) &&
        (!mobileView || showMobileConversation)
      socketRef.current?.emit('notification:visibility', {
        visible,
        conversationId: visible ? activeIdRef.current : null,
      })
    }
    reportVisibility()
    const mobileQuery = window.matchMedia('(max-width: 720px)')
    document.addEventListener('visibilitychange', reportVisibility)
    mobileQuery.addEventListener('change', reportVisibility)
    return () => {
      document.removeEventListener('visibilitychange', reportVisibility)
      mobileQuery.removeEventListener('change', reportVisibility)
    }
  }, [activeId, connection, showMobileConversation])

  useEffect(() => {
    const socket = socketRef.current
    if (!socket) return undefined
    setPartnerOnline(null)
    setTypingUserIds([])
    if (activeId && socket.connected) {
      socket.emit('conversation:join', { conversationId: activeId }, (result) => {
        if (!result?.ok) setError(result?.error || 'Could not join this conversation.')
        else if (activeIdRef.current === activeId && result.partnerOnline !== null) {
          setPartnerOnline(Boolean(result.partnerOnline))
        }
      })
    }
    return () => {
      if (activeId) {
        stopTyping(activeId)
        if (socket.connected) socket.emit('conversation:leave', { conversationId: activeId })
      }
    }
  }, [activeId, stopTyping])

  useLayoutEffect(() => {
    const thread = threadRef.current
    if (!thread) return
    if (olderScrollPosition.current) {
      thread.scrollTop = olderScrollPosition.current.top + thread.scrollHeight - olderScrollPosition.current.height
      olderScrollPosition.current = null
    } else if (shouldScrollToBottom.current) {
      thread.scrollTop = thread.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    if (!activeId) return undefined
    let cancelled = false
    messagingRequest(`/conversations/${activeId}/messages?limit=${MESSAGE_PAGE_SIZE}`)
      .then((result) => {
        if (cancelled) return
        setMessages((current) => (result.messages || []).reduce(
          (merged, message) => mergeMessage(merged, message),
          current,
        ))
        setHasOlder(Boolean(result.hasMore))
        setCursor(result.nextCursor || null)
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false)
      })
    return () => { cancelled = true }
  }, [activeId])

  useEffect(() => {
    if (!activeId || !user?.id) return undefined

    const markIncomingMessagesRead = () => {
      const mobileView = window.matchMedia('(max-width: 720px)').matches
      if (document.visibilityState !== 'visible' || (mobileView && !showMobileConversation)) return
      const socket = socketRef.current
      if (!socket?.connected) return
      const unreadIds = messages
        .filter((message) => (
          message.sender_id !== user.id &&
          !message.pending &&
          !message.read &&
          !readRequestedRef.current.has(message.id)
        ))
        .map((message) => message.id)
      if (!unreadIds.length) return

      unreadIds.forEach((id) => readRequestedRef.current.add(id))
      socket.timeout(10000).emit('conversation:read', { conversationId: activeId }, (timeoutError, result) => {
        if (timeoutError || !result?.ok) {
          unreadIds.forEach((id) => readRequestedRef.current.delete(id))
          setError(result?.error || 'Read receipts could not be updated. They will retry when you reconnect.')
        } else {
          setMessages((current) => current.map((message) => (
            message.sender_id !== user.id && !message.pending
              ? { ...message, read: true }
              : message
          )))
          loadUnreadCounts()
        }
      })
    }

    markIncomingMessagesRead()
    document.addEventListener('visibilitychange', markIncomingMessagesRead)
    return () => document.removeEventListener('visibilitychange', markIncomingMessagesRead)
  }, [activeId, loadUnreadCounts, messages, showMobileConversation, user?.id, connection])

  useEffect(() => {
    const term = messageSearch.trim()
    if (!searchOpen || !activeId || !term) return undefined
    let cancelled = false
    const timer = window.setTimeout(() => {
      setSearchLoading(true)
      setSearchError('')
      messagingRequest(`/conversations/search/${activeId}?q=${encodeURIComponent(term)}`)
        .then((result) => {
          if (cancelled) return
          setSearchResults(result.messages || [])
          setSearchHasMore(Boolean(result.hasMore))
        })
        .catch((searchFailure) => {
          if (!cancelled) setSearchError(searchFailure.message)
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false)
        })
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [activeId, messageSearch, searchOpen])

  useEffect(() => () => {
    uploadControllerRef.current?.abort()
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
  }, [])

  function chooseAttachment(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    validateAttachment(file)
      .then((metadata) => {
        setPendingAttachment({ file, metadata, uploaded: null })
        setUploadProgress(0)
        setError('')
      })
      .catch((validationError) => setError(validationError.message))
  }

  const cancelUpload = useCallback(async () => {
    uploadControllerRef.current?.abort()
    uploadControllerRef.current = null
    if (pendingAttachment?.uploaded && supabase) {
      try {
        const { error: removeError } = await supabase.storage
          .from('conversation-media')
          .remove([pendingAttachment.uploaded.path])
        if (removeError) setError('Upload cancelled, but its stored file could not be removed.')
      } catch {
        setError('Upload cancelled, but its stored file could not be removed.')
      }
    }
    setPendingAttachment(null)
    setUploadProgress(0)
    setSending(false)
  }, [pendingAttachment])

  function toggleReaction(message, reaction, closePicker = false) {
    const socket = socketRef.current
    if (!socket?.connected || message.pending) return
    const selected = (message.reactions || []).some((entry) => entry.reaction === reaction && entry.mine)
    socket.timeout(8000).emit(
      selected ? 'reaction:remove' : 'reaction:add',
      { conversationId: activeId, messageId: message.id, reaction },
      (timeoutError, result) => {
        if (timeoutError || !result?.ok) {
          setError(result?.error || 'Reaction could not be updated.')
        }
      },
    )
    if (closePicker) setReactionPickerMessageId(null)
  }

  async function copyMessage(text) {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(text)
      showToast('Message copied')
    } catch {
      setError('Message could not be copied.')
    }
  }

  async function navigateToMessage(messageId) {
    let message = messages.find((item) => item.id === messageId)
    if (!message) {
      try {
        const result = await messagingRequest(`/conversations/${activeId}/messages/${messageId}`)
        message = result.message
        setMessages((current) => mergeMessage(current, message))
      } catch (loadError) {
        setError(loadError.message)
        return
      }
    }
    setSearchOpen(false)
    setReplyTarget(null)
    setHighlightMessageId(messageId)
    window.setTimeout(() => {
      messageRefs.current.get(messageId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => setHighlightMessageId(null), 1600)
    }, 0)
  }

  async function loadOlderMessages() {
    if (!activeId || !cursor || loadingOlder) return
    if (threadRef.current) {
      olderScrollPosition.current = {
        top: threadRef.current.scrollTop,
        height: threadRef.current.scrollHeight,
      }
    }
    setLoadingOlder(true)
    try {
      const parameters = new URLSearchParams({
        limit: String(MESSAGE_PAGE_SIZE),
        beforeCreatedAt: cursor.beforeCreatedAt,
        beforeId: cursor.beforeId,
      })
      const result = await messagingRequest(`/conversations/${activeId}/messages?${parameters}`)
      setMessages((current) => {
        const knownIds = new Set(current.map((message) => message.id))
        return [...(result.messages || []).filter((message) => !knownIds.has(message.id)), ...current]
      })
      setHasOlder(Boolean(result.hasMore))
      setCursor(result.nextCursor || null)
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoadingOlder(false)
    }
  }

  const openConversation = useCallback((conversationId) => {
    if (sending) {
      setError('Cancel the current upload or wait for the message to send before switching conversations.')
      return
    }
    if (pendingAttachment) cancelUploadRef.current?.()
    stopTyping(activeIdRef.current)
    activeIdRef.current = conversationId
    readRequestedRef.current = new Set()
    readByMessageRef.current = new Map()
    setNewMessageIds(new Set())
    setPartnerOnline(null)
    setTypingUserIds([])
    shouldScrollToBottom.current = true
    setShowScrollBottom(false)
    olderScrollPosition.current = null
    setActiveId(conversationId)
    setReplyTarget(null)
    setSearchOpen(false)
    setMessageSearch('')
    setReactionPickerMessageId(null)
    setMessages([])
    setCursor(null)
    setHasOlder(false)
    setLoadingMessages(true)
    setError('')
    setShowMobileConversation(true)
  }, [pendingAttachment, sending, stopTyping])

  async function openCreatedGroup(conversationId) {
    const updatedConversations = await loadConversations()
    if (updatedConversations?.some((conversation) => conversation.id === conversationId)) {
      openConversation(conversationId)
    }
  }

  async function markNotificationRead(notificationId) {
    try {
      await messagingRequest(`/notifications/${notificationId}/read`, { method: 'POST' })
      await loadNotifications()
    } catch (readError) {
      setNotificationsError(readError.message)
    }
  }

  async function markAllNotificationsRead() {
    try {
      await messagingRequest('/notifications/read-all', { method: 'POST' })
      await loadNotifications()
    } catch (readError) {
      setNotificationsError(readError.message)
    }
  }

  async function activateNotification(notification) {
    if (!notification.read_at) await markNotificationRead(notification.id)
    setNotificationsOpen(false)
    if (notification.type === 'invitation') {
      setTimeout(() => document.getElementById(`invitation-${notification.invitation_id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      }), 0)
      return
    }
    const conversationList = await loadConversations()
    if (conversationList?.some((conversation) => conversation.id === notification.conversation_id)) {
      openConversation(notification.conversation_id)
    } else {
      setError('That conversation is no longer available.')
    }
  }

  async function handleLookup(event) {
    event.preventDefault()
    const username = usernameSearch.trim()
    setLookupResult(null)
    setInvitationError('')
    setInvitationNotice('')
    if (!/^[a-z0-9_]{3,32}$/i.test(username)) {
      setInvitationError('Enter a username with 3 to 32 letters, numbers, or underscores.')
      return
    }

    setLookupLoading(true)
    try {
      const result = await messagingRequest(`/conversations/users/lookup?username=${encodeURIComponent(username)}`)
      setLookupResult(result)
    } catch (lookupError) {
      setInvitationError(lookupError.message)
    } finally {
      setLookupLoading(false)
    }
  }

  async function handleInvite() {
    if (!lookupResult?.username || invitationSending) return
    setInvitationSending(true)
    setInvitationError('')
    setInvitationNotice('')
    try {
      const result = await messagingRequest('/conversations/invitations', {
        method: 'POST',
        body: JSON.stringify({ username: lookupResult.username }),
      })
      if (result.status === 'existing') {
        await loadConversations()
        setShowNewChat(false)
        openConversation(result.conversation_id)
        return
      }
      setLookupResult((current) => ({ ...current, relationship: result.status }))
      setInvitationNotice(`Invitation sent to @${result.username || lookupResult.username}.`)
      await loadInvitations()
    } catch (inviteError) {
      if (inviteError.message.includes('already invited you')) {
        setLookupResult((current) => ({ ...current, relationship: 'invitation_received' }))
      }
      setInvitationError(inviteError.message)
      await loadInvitations()
    } finally {
      setInvitationSending(false)
    }
  }

  async function handleInvitationResponse(invitationId, action) {
    if (respondingInvitationId) return
    setRespondingInvitationId(invitationId)
    setInvitationError('')
    setInvitationNotice('')
    try {
      const result = await messagingRequest(`/conversations/invitations/${invitationId}/${action}`, {
        method: 'POST',
      })
      await loadInvitations()
      if (action === 'accept' && result.status === 'accepted') {
        const conversationList = await loadConversations()
        setInvitationNotice('Invitation accepted. Your private conversation is ready.')
        if (conversationList?.some((conversation) => conversation.id === result.conversation_id)) {
          setShowNewChat(false)
          openConversation(result.conversation_id)
        }
      } else {
        setInvitationNotice('Invitation rejected.')
      }
    } catch (responseError) {
      setInvitationError(responseError.message)
    } finally {
      setRespondingInvitationId('')
    }
  }

  const userId = user?.id
  const handleSendMessage = useCallback(async (body, clearDraft, restoreDraft) => {
    if ((!body && !pendingAttachment) || sending || !userId) return
    if ([...body].length > 10000) {
      setError('Messages cannot exceed 10,000 characters.')
      return
    }
    const socket = socketRef.current
    if (!socket?.connected) {
      setError('You are offline. Reconnect before sending your message.')
      return
    }

    setSending(true)
    setError('')
    let uploadedAttachment = pendingAttachment?.uploaded || null
    if (pendingAttachment && !uploadedAttachment) {
      const controller = new AbortController()
      uploadControllerRef.current = controller
      try {
        uploadedAttachment = await uploadAttachment(
          pendingAttachment.file,
          activeId,
          setUploadProgress,
          controller.signal,
        )
        setPendingAttachment((current) => (current ? { ...current, uploaded: uploadedAttachment } : current))
      } catch (uploadError) {
        if (!controller.signal.aborted) setError(uploadError.message)
        setSending(false)
        uploadControllerRef.current = null
        return
      }
      uploadControllerRef.current = null
    }

    const clientId = crypto.randomUUID()
    stopTyping(activeId)
    const messageBody = body || uploadedAttachment?.name
    const optimisticMessage = {
      id: `pending-${clientId}`,
      clientId,
      conversation_id: activeId,
      sender_id: userId,
      body: messageBody,
      created_at: new Date().toISOString(),
      pending: true,
      message_type: uploadedAttachment?.type || 'text',
      attachment_name: uploadedAttachment?.name,
      attachment_mime: uploadedAttachment?.mimeType,
      attachment_size: uploadedAttachment?.size,
      reply_to_id: replyTarget?.id || null,
      reply: replyTarget || null,
      reactions: [],
    }
    setMessages((current) => [...current, optimisticMessage])
    clearDraft()
    shouldScrollToBottom.current = true
    socket.timeout(15000).emit(
      'message:send',
      {
        conversationId: activeId,
        body,
        clientId,
        ...(uploadedAttachment ? { attachment: uploadedAttachment } : {}),
        ...(replyTarget ? { replyToId: replyTarget.id } : {}),
      },
      (timeoutError, result) => {
        setSending(false)
        if (timeoutError || !result?.ok) {
          setMessages((current) => current.filter((message) => message.clientId !== clientId))
          setError(result?.error || 'Message sending timed out. Check your connection and try again.')
          restoreDraft(body)
          if (timeoutError && uploadedAttachment) {
            setPendingAttachment((current) => (current ? { ...current, uploaded: uploadedAttachment } : current))
          } else if (uploadedAttachment && supabase) {
            supabase.storage.from('conversation-media').remove([uploadedAttachment.path])
              .then(({ error: removeError }) => {
                if (removeError) setError('Message could not be sent and its uploaded file could not be removed.')
                setPendingAttachment((current) => (current ? { ...current, uploaded: null } : current))
              })
          }
          return
        }
        setNewMessageIds((current) => {
          const next = new Set(current)
          next.add(result.message.id)
          return next
        })
        setMessages((current) => mergeMessage(current, result.message, clientId))
        setPendingAttachment(null)
        setUploadProgress(0)
        setReplyTarget(null)
      },
    )
  }, [activeId, pendingAttachment, replyTarget, sending, stopTyping, userId])

  async function handleSignOut() {
    setLogoutError('')
    try {
      if (notificationPreferences.browser_enabled) {
        await messagingRequest('/notifications/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ browser_enabled: false }),
        })
        await removeBrowserPushSubscription()
      }
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setLogoutError(signOutError.message || 'Unable to sign out. Please try again.')
    }
  }

  const connectionText = {
    connecting: 'Connecting…',
    connected: 'Live',
    reconnecting: 'Reconnecting…',
    disconnected: 'Offline',
  }[connection]

  const partnerDisplayName = activeConversation?.partner_display_name ||
    activeConversation?.partner_username ||
    activeConversation?.title ||
    'Your contact'

  const typingLabel = useMemo(() => {
    if (!typingUserIds.length) return ''
    if (activeConversation?.kind !== 'group') return `${partnerDisplayName} is typing…`
    if (typingUserIds.length === 1) return `${groupMemberName(typingUserIds[0])} is typing…`
    if (typingUserIds.length === 2) {
      return `${groupMemberName(typingUserIds[0])} and ${groupMemberName(typingUserIds[1])} are typing…`
    }
    return `${typingUserIds.length} members are typing…`
  }, [activeConversation?.kind, groupMemberName, partnerDisplayName, typingUserIds])

  const requestedConversationId = searchParams.get('conversation')
  const requestedInvitationId = searchParams.get('invitation')
  const browserSupported = typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window

  useEffect(() => {
    notificationPreferencesRef.current = notificationPreferences
    showMobileConversationRef.current = showMobileConversation
  }, [notificationPreferences, showMobileConversation])

  useEffect(() => {
    cancelUploadRef.current = cancelUpload
  }, [cancelUpload])

  useEffect(() => {
    if (!requestedConversationId || loadingConversations) return
    const timer = window.setTimeout(() => {
      if (conversations.some((conversation) => conversation.id === requestedConversationId)) {
        openConversation(requestedConversationId)
      } else {
        setError('That conversation is no longer available.')
      }
      setSearchParams({}, { replace: true })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [conversations, loadingConversations, openConversation, requestedConversationId, setSearchParams])

  useEffect(() => {
    if (!requestedInvitationId) return
    setSearchParams({}, { replace: true })
    const timer = window.setTimeout(() => {
      loadInvitations().then(() => {
        window.setTimeout(() => {
          document.getElementById(`invitation-${requestedInvitationId}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          })
        }, 100)
      })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadInvitations, requestedInvitationId, setSearchParams])

  useEffect(() => {
    const updatePermission = () => {
      setBrowserPermission('Notification' in window ? Notification.permission : 'unsupported')
    }
    window.addEventListener('focus', updatePermission)
    return () => window.removeEventListener('focus', updatePermission)
  }, [])

  const openNewChatModal = useCallback(() => {
    setShowNewChat(true)
    setLookupResult(null)
    setInvitationError('')
    setInvitationNotice('')
  }, [])

  const toggleNotifications = useCallback(() => {
    setNotificationsOpen((open) => {
      if (!open) loadNotifications()
      return !open
    })
    setNotificationSettingsOpen(false)
  }, [loadNotifications])

  const openSettings = useCallback(() => {
    setNotificationSettingsOpen(true)
    setNotificationsOpen(false)
    setNotificationSettingsError('')
  }, [])

  const scrollToBottom = useCallback(() => {
    const thread = threadRef.current
    if (!thread) return
    shouldScrollToBottom.current = true
    thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' })
    setShowScrollBottom(false)
  }, [])

  return (
    <main className={`messenger${showMobileConversation ? ' mobile-conversation-open' : ''}`}>
      <GlassRail
        user={user}
        notificationsOpen={notificationsOpen}
        notificationSettingsOpen={notificationSettingsOpen}
        unreadNotificationCount={unreadNotificationCount}
        showUnreadBadge={notificationPreferences.in_app_enabled}
        onSelectMessages={() => {
          setNotificationsOpen(false)
          setNotificationSettingsOpen(false)
        }}
        onOpenGroupCreate={() => setShowGroupCreate(true)}
        onToggleNotifications={toggleNotifications}
        onOpenSettings={openSettings}
      />

      <NotificationCenter
        open={notificationsOpen}
        loading={loadingNotifications}
        error={notificationsError}
        notifications={notificationPreferences.in_app_enabled ? notifications : []}
        unreadCount={notificationPreferences.in_app_enabled ? unreadNotificationCount : 0}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        onActivate={activateNotification}
      />

      <NotificationSettings
        open={notificationSettingsOpen}
        values={notificationPreferences}
        loading={notificationSettingsLoading}
        error={notificationSettingsError}
        browserSupported={browserSupported}
        pushConfigured={pushConfigured}
        browserPermission={browserPermission}
        onChange={updateNotificationPreference}
        onEnableBrowser={enableBrowserNotifications}
        onDisableBrowser={disableBrowserNotifications}
        onClose={() => setNotificationSettingsOpen(false)}
      />

      <SidebarPanel
        user={user}
        query={query}
        onQueryChange={setQuery}
        conversations={conversations}
        filteredConversations={filteredConversations}
        activeId={activeId}
        unreadCounts={unreadCounts}
        loadingConversations={loadingConversations}
        invitations={invitations}
        respondingInvitationId={respondingInvitationId}
        invitationNotice={invitationNotice}
        invitationError={invitationError}
        unreadNotificationCount={unreadNotificationCount}
        showUnreadBadge={notificationPreferences.in_app_enabled}
        logoutError={logoutError}
        onOpenConversation={openConversation}
        onOpenNewChat={openNewChatModal}
        onOpenGroupCreate={() => setShowGroupCreate(true)}
        onToggleNotifications={toggleNotifications}
        onOpenSettings={openSettings}
        onInvitationResponse={handleInvitationResponse}
        onSignOut={handleSignOut}
      />

      <NewChatDialog
        open={showNewChat}
        usernameSearch={usernameSearch}
        lookupLoading={lookupLoading}
        lookupResult={lookupResult}
        invitationSending={invitationSending}
        invitationError={invitationError}
        invitationNotice={invitationNotice}
        onClose={() => setShowNewChat(false)}
        onUsernameChange={setUsernameSearch}
        onLookup={handleLookup}
        onInvite={handleInvite}
        onOpenExisting={(conversationId) => {
          setShowNewChat(false)
          openConversation(conversationId)
        }}
      />

      {showGroupCreate && (
        <GroupCreateDialog
          onClose={() => setShowGroupCreate(false)}
          onCreated={openCreatedGroup}
        />
      )}

      <section className="conversation-view">
        {activeConversation ? (
          <>
            <ThreadHeader
              conversation={activeConversation}
              groupMemberCount={groupMembers.length}
              partnerDisplayName={partnerDisplayName}
              partnerOnline={partnerOnline}
              typingLabel={typingLabel}
              connection={connection}
              searchOpen={searchOpen}
              onBack={() => {
                stopTyping(activeId)
                setShowMobileConversation(false)
              }}
              onToggleSearch={() => {
                setSearchOpen((open) => !open)
                setMessageSearch('')
                setSearchError('')
                setSearchResults([])
                setSearchHasMore(false)
                setSearchLoading(false)
              }}
              onOpenGroupDetails={() => setShowGroupDetails(true)}
            />

            <SearchDrawer
              open={searchOpen}
              value={messageSearch}
              loading={searchLoading}
              error={searchError}
              results={searchResults}
              hasMore={searchHasMore}
              onChange={(val) => {
                setMessageSearch(val)
                setSearchResults([])
                setSearchHasMore(false)
                setSearchLoading(false)
                setSearchError('')
              }}
              onClose={() => {
                setSearchOpen(false)
                setMessageSearch('')
              }}
              onSelectResult={navigateToMessage}
            />

            <div className="privacy-banner">
              <CircleHelp size={14} aria-hidden="true" />
              Messages are visible only to conversation members.
            </div>

            <div
              className="message-thread custom-scroll"
              aria-live="polite"
              ref={threadRef}
              aria-busy={loadingMessages}
              onScroll={(event) => {
                const thread = event.currentTarget
                const distanceFromBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight
                shouldScrollToBottom.current = distanceFromBottom < 80
                setShowScrollBottom(distanceFromBottom > 260)
              }}
            >
              {hasOlder && (
                <button
                  className="load-older glass-control"
                  type="button"
                  onClick={loadOlderMessages}
                  disabled={loadingOlder}
                >
                  {loadingOlder ? 'Loading older messages…' : 'Load older messages'}
                </button>
              )}

              {loadingMessages ? (
                <div className="message-skeleton-list" role="status" aria-label="Loading message history">
                  <span className="visually-hidden">Loading message history…</span>
                  <i className="message-skeleton" aria-hidden="true" />
                  <i className="message-skeleton message-skeleton-mine" aria-hidden="true" />
                  <i className="message-skeleton message-skeleton-short" aria-hidden="true" />
                  <i className="message-skeleton message-skeleton-mine message-skeleton-medium" aria-hidden="true" />
                </div>
              ) : messages.length ? messages.map((message, index) => {
                const previous = index > 0 ? messages[index - 1] : null
                const showDateDivider = !previous || dateBucketKey(previous.created_at) !== dateBucketKey(message.created_at)
                const mine = message.sender_id === user.id
                const isGroup = activeConversation.kind === 'group'
                const senderName = isGroup
                  ? (mine ? 'You' : groupMemberName(message.sender_id))
                  : partnerDisplayName
                const replySender = message.reply?.sender_id === user.id
                  ? 'You'
                  : (isGroup ? groupMemberName(message.reply?.sender_id) : partnerDisplayName)

                return (
                  <Fragment key={message.id}>
                    {showDateDivider && (
                      <div className="date-divider">
                        <span />{formatDateDivider(message.created_at)}<span />
                      </div>
                    )}
                    <MessageBubble
                      message={message}
                      mine={mine}
                      isGroup={isGroup}
                      senderName={senderName}
                      senderAvatarUrl={groupMembersById.get(message.sender_id)?.avatar_url}
                      replySender={replySender}
                      memberCount={activeConversation.member_count || groupMembers.length}
                      isHighlighted={highlightMessageId === message.id}
                      isFirstUnread={message.id === firstUnreadMessageId}
                      isNew={newMessageIds.has(message.id)}
                      reactionPickerOpen={reactionPickerMessageId === message.id}
                      onRegisterRef={(element) => {
                        if (element) messageRefs.current.set(message.id, element)
                        else messageRefs.current.delete(message.id)
                      }}
                      onNavigateToMessage={navigateToMessage}
                      onReply={setReplyTarget}
                      onCopy={copyMessage}
                      onToggleReactionPicker={(id) => setReactionPickerMessageId((curr) => (curr === id ? null : id))}
                      onToggleReaction={toggleReaction}
                    />
                  </Fragment>
                )
              }) : (
                <div className="thread-status glass-tint">
                  No messages yet. Start the conversation when you’re ready.
                </div>
              )}

              {typingLabel && (
                <p className="typing-indicator glass-tint" role="status" aria-live="polite">
                  <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                  {typingLabel}
                </p>
              )}
            </div>

            {showScrollBottom && (
              <button
                type="button"
                className="scroll-bottom-btn glass-control"
                onClick={scrollToBottom}
                aria-label="Scroll to latest messages"
              >
                <ArrowDown size={18} aria-hidden="true" />
              </button>
            )}

            {error && (
              <div className="chat-notice" role="alert">
                <span>{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button>
              </div>
            )}

            <ComposerCapsule
              key={activeId}
              partnerLabel={replyTarget?.sender_id === user.id
                ? 'yourself'
                : (activeConversation.kind === 'group' ? groupMemberName(replyTarget?.sender_id) : partnerDisplayName)}
              replyTarget={replyTarget}
              pendingAttachment={pendingAttachment}
              uploadProgress={uploadProgress}
              sending={sending}
              loadingMessages={loadingMessages}
              connected={connection === 'connected'}
              onClearReply={() => setReplyTarget(null)}
              onChooseFile={chooseAttachment}
              onCancelUpload={cancelUpload}
              onTypingChange={handleTypingChange}
              onSubmitMessage={handleSendMessage}
            />
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-art" aria-hidden="true">
              <div className="empty-orbit orbit-one" />
              <div className="empty-orbit orbit-two" />
              <span><MessageCircle size={30} /></span>
            </div>
            <span className="eyebrow">A LITTLE SPACE TO BREATHE</span>
            <h2>
              {conversations.length
                ? <>Your next good<br />conversation starts here.</>
                : <>Your conversations<br />will feel right at home.</>}
            </h2>
            <p>
              {conversations.length
                ? 'Choose a private conversation or group to see history and send messages.'
                : 'No conversations yet. Start a private chat or create a group to bring people together.'}
            </p>
            <div className="empty-actions">
              <button className="btn btn-primary" type="button" onClick={openNewChatModal}>
                <SquarePen size={16} aria-hidden="true" /> Start private chat
              </button>
              <button className="btn btn-glass" type="button" onClick={() => setShowGroupCreate(true)}>
                <Users size={16} aria-hidden="true" /> Create a group
              </button>
              {!conversations.length && (
                <button className="btn btn-quiet" type="button" onClick={loadConversations}>
                  <Plus size={16} aria-hidden="true" /> Refresh
                </button>
              )}
            </div>
            <span className="empty-disclaimer">{connectionText} · conversation members only</span>
            {error && <p className="chat-page-error" role="alert">{error}</p>}
          </div>
        )}
      </section>

      {showGroupDetails && activeConversation?.kind === 'group' && (
        <GroupDetailsPanel
          key={`${activeConversation.id}:${activeConversation.title}:${activeConversation.description}:${activeConversation.avatar_url}`}
          conversation={activeConversation}
          onClose={() => setShowGroupDetails(false)}
          onChanged={() => {
            loadConversations()
            const targetId = activeConversation.id
            messagingRequest(`/groups/${targetId}/members`)
              .then((result) => updateGroupMembers(targetId, result.members || []))
              .catch((membersError) => setError(membersError.message))
          }}
          onLeft={() => {
            setShowGroupDetails(false)
            activeIdRef.current = null
            setActiveId(null)
            setMessages([])
            setGroupMemberState({ conversationId: null, members: [] })
            setShowMobileConversation(false)
            loadConversations()
          }}
          onMembersChange={updateGroupMembers}
        />
      )}

      <Toast message={toast} />
    </main>
  )
}
