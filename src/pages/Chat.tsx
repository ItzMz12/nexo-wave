import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Hash,
  Info,
  Lock,
  MessagesSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  TimerOff,
  Trash2,
} from 'lucide-react';
import {
  ApiError,
  api,
  errorMessage,
  type ChatMessage,
  type Room,
} from '../lib/api';
import { isTimedOut, useAuth } from '../lib/auth';
import { useContent } from '../lib/content';
import { displayName as memberName, formatDay, formatTime, formatUntil, roleLabel } from '../lib/format';
import { useToast } from '../components/Toast';
import { CustomBlocks } from '../components/CustomBlocks';
import { Avatar, Badge, Modal, Notice, RankTag, Spinner } from '../components/ui';
import { resolvePageLayout } from '../../shared/content';

const REMOVED_MESSAGE = 'This message was removed by a moderator.';

export function ChatPage() {
  const { user, refresh } = useAuth();
  const { content } = useContent();
  const { notify } = useToast();
  const chat = content.chat;

  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [roomsTick, setRoomsTick] = useState(0);
  const [activeRoomId, setActiveRoomId] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [connectionLost, setConnectionLost] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickRef = useRef(true);

  /* Load rooms once (and again if the user presses Retry). */
  useEffect(() => {
    let cancelled = false;
    setRoomsLoading(true);
    (async () => {
      try {
        const data = await api<{ rooms: Room[] }>('/chat/rooms');
        if (cancelled) return;
        setRooms(data.rooms);
        setRoomsError(null);
        const saved = sessionStorage.getItem('nexo_room');
        setActiveRoomId((current) => {
          if (current && data.rooms.some((room) => room.id === current)) return current;
          return data.rooms.find((room) => room.id === saved)?.id ?? data.rooms[0]?.id ?? '';
        });
      } catch (err) {
        if (!cancelled) setRoomsError(errorMessage(err));
      } finally {
        if (!cancelled) setRoomsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roomsTick]);

  /* Load messages now and poll every 2.5 seconds while the tab is visible. */
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    let cancelled = false;
    setMessages([]);
    setMessagesLoading(true);
    setMessagesError(null);
    setConnectionLost(false);
    stickRef.current = true;
    sessionStorage.setItem('nexo_room', activeRoomId);

    const load = async (initial: boolean) => {
      try {
        const data = await api<{ messages: ChatMessage[] }>(`/chat/rooms/${activeRoomId}/messages`);
        if (cancelled) return;
        if (initial) {
          setMessages(data.messages);
        } else {
          setMessages((previous) => {
            const ids = new Set(data.messages.map((message) => message.id));
            const latestServerId = data.messages[data.messages.length - 1]?.id ?? 0;
            const justSent = previous.filter((message) => !ids.has(message.id) && message.id > latestServerId);
            return justSent.length > 0
              ? [...data.messages, ...justSent].sort((a, b) => a.id - b.id)
              : data.messages;
          });
        }
        setMessagesError(null);
        setConnectionLost(false);
        setMessagesLoading(false);
        if (initial) {
          window.setTimeout(() => bottomRef.current?.scrollIntoView({ block: 'end' }), 40);
        }
      } catch (err) {
        if (cancelled) return;
        if (initial) {
          setMessagesError(errorMessage(err));
          setMessagesLoading(false);
        } else {
          setConnectionLost(true);
        }
      }
    };

    void load(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(false);
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeRoomId, reloadKey]);

  /* Keep the newest message in view when the reader is already at the bottom. */
  useEffect(() => {
    if (stickRef.current && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  if (!user) return null;

  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? null;
  const staff = user.role === 'owner';
  const staffOnly = activeRoom?.post_role === 'staff' && !staff;
  const timedOut = isTimedOut(user);
  const canPost = !staffOnly && !timedOut && Boolean(activeRoom);
  const canSend = canPost && !sending && text.trim().length > 0;

  const switchRoom = (id: string) => {
    if (id === activeRoomId) return;
    setText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setActiveRoomId(id);
  };

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 140;
  };

  const handleTextChange = (value: string) => {
    setText(value);
    const element = textareaRef.current;
    if (element) {
      element.style.height = 'auto';
      element.style.height = `${Math.min(element.scrollHeight, 140)}px`;
    }
  };

  const handleSend = async () => {
    const body = text.trim();
    if (!body || sending || !canPost || !activeRoomId) return;
    setSending(true);
    try {
      const data = await api<{ message: ChatMessage }>(`/chat/rooms/${activeRoomId}/messages`, {
        method: 'POST',
        body: { body },
      });
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      stickRef.current = true;
      setMessages((previous) =>
        previous.some((message) => message.id === data.message.id) ? previous : [...previous, data.message],
      );
    } catch (err) {
      notify(errorMessage(err), 'error');
      if (err instanceof ApiError && err.code === 'TIMED_OUT') void refresh();
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void handleSend();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/chat/messages/${deleteTarget.id}`, { method: 'DELETE' });
      setMessages((previous) =>
        previous.map((message) =>
          message.id === deleteTarget.id
            ? { ...message, deleted: true, body: REMOVED_MESSAGE }
            : message,
        ),
      );
      notify('Message removed.');
      setDeleteTarget(null);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  let lastDay = '';

  const pageLayout = resolvePageLayout(content.layout, 'chat');
  const visible = (id: string) => pageLayout.sections.some((section) => section.id === id && section.visible);
  const orderOf = (id: string) => {
    const index = pageLayout.sections.findIndex((section) => section.id === id);
    return index < 0 ? 90 : index;
  };
  const toneOf = (id: string) => {
    const section = pageLayout.sections.find((entry) => entry.id === id);
    return `block-tone-${section?.tone || 'default'}`;
  };

  return (
    <>
      <div className="page-section-stack">
        {visible('hero') && (
          <section
            className="page-hero page-hero-compact"
            style={{ order: orderOf('hero') }}
            data-block="chat:hero"
          >
            <div className="page-hero-glow" aria-hidden="true" />
            <div className="container">
              <span className="eyebrow">{chat.eyebrow}</span>
              <h1>{chat.title}</h1>
              <p>{chat.intro}</p>
            </div>
          </section>
        )}

        {visible('room') && (
      <section
        className={`section section-tight chat-section ${toneOf('room')}`}
        style={{ order: orderOf('room') }}
        data-block="chat:room"
      >
        <div className="container">
          <Notice tone="info" className="chat-notice">
            <Info size={16} aria-hidden="true" />
            <span>{chat.notice}</span>
          </Notice>

          <div className="chat-shell">
            <aside className="chat-rooms" aria-label="Chat rooms">
              <div className="chat-rooms-head">
                <span>{chat.roomsLabel}</span>
                <Badge tone="neutral">{rooms.length}</Badge>
              </div>

              {roomsLoading ? (
                <div className="rooms-loading">
                  <Spinner size={16} /> Loading rooms…
                </div>
              ) : roomsError ? (
                <div className="rooms-error">
                  <Notice tone="danger">{roomsError}</Notice>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRoomsTick((tick) => tick + 1)}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> Try again
                  </button>
                </div>
              ) : rooms.length === 0 ? (
                <p className="rooms-empty">No rooms have been set up yet.</p>
              ) : (
                <div className="room-list">
                  {rooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      className={`room-btn${activeRoomId === room.id ? ' active' : ''}`}
                      onClick={() => switchRoom(room.id)}
                      aria-current={activeRoomId === room.id ? 'true' : undefined}
                    >
                      <span className="room-icon">
                        <Hash size={16} aria-hidden="true" />
                      </span>
                      <span className="room-text">
                        <strong>{room.name}</strong>
                        <small>{room.description}</small>
                      </span>
                      {room.post_role === 'staff' && (
                        <span className="room-lock" title="Only staff can post">
                          <Lock size={13} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="chat-user-card">
                <Avatar name={user.username} src={user.avatar_url} size="sm" />
                <div>
                  <strong>{user.display_name || user.username}</strong>
                  <small>{user.rank || roleLabel(user.role)}</small>
                </div>
              </div>
            </aside>

            <section className="chat-main" aria-label="Conversation">
              <header className="chat-head">
                <div className="chat-head-title">
                  <span className="chat-hash">
                    <Hash size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <h2>{activeRoom?.name ?? 'Community chat'}</h2>
                    <p>{activeRoom?.description ?? 'Pick a room to start reading.'}</p>
                  </div>
                </div>
                {activeRoom?.post_role === 'staff' && (
                  <Badge tone="violet">
                    <Lock size={12} aria-hidden="true" /> Staff posts only
                  </Badge>
                )}
              </header>

              <div className="chat-messages" ref={scrollRef} onScroll={handleScroll}>
                {messagesLoading ? (
                  <div className="chat-state">
                    <Spinner size={22} />
                    <span>Loading messages…</span>
                  </div>
                ) : messagesError ? (
                  <div className="chat-state chat-state-error">
                    <AlertTriangle size={26} aria-hidden="true" />
                    <h3>Could not load this room</h3>
                    <p>{messagesError}</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setReloadKey((key) => key + 1)}
                    >
                      <RefreshCw size={14} aria-hidden="true" /> Try again
                    </button>
                  </div>
                ) : !activeRoom ? (
                  <div className="chat-state">
                    <MessagesSquare size={28} aria-hidden="true" />
                    <h3>No rooms available</h3>
                    <p>Ask an admin to check the room settings in the website editor.</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="chat-state chat-empty">
                    <span className="chat-empty-icon">
                      <MessagesSquare size={27} aria-hidden="true" />
                    </span>
                    <h3>{chat.emptyTitle}</h3>
                    <p>{chat.emptyText}</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const day = formatDay(message.createdAt);
                    const showDay = day !== lastDay;
                    lastDay = day;
                    const mine = message.user.id === user.id;
                    const staffMessage = message.user.role === 'owner';

                    return (
                      <Fragment key={message.id}>
                        {showDay && (
                          <div className="chat-day">
                            <span>{day}</span>
                          </div>
                        )}
                        {message.deleted ? (
                          <div className="chat-removed">
                            <ShieldAlert size={14} aria-hidden="true" />
                            <span>{message.body}</span>
                          </div>
                        ) : (
                          <div className={`chat-msg${mine ? ' own' : ''}`}>
                            <Avatar
                              name={message.user.username}
                              src={message.user.avatarUrl || ''}
                              size="sm"
                            />
                            <div className="chat-msg-main">
                              <div className="chat-msg-meta">
                                <strong>{message.user.displayName || message.user.username}</strong>
                                {staffMessage && <span className="chat-role-tag owner">Owner</span>}
                                <RankTag rank={message.user.rank} />
                                <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                              </div>
                              <div className="chat-bubble-wrap">
                                <p className="chat-bubble">{message.body}</p>
                                {staff && (
                                  <button
                                    type="button"
                                    className="chat-delete"
                                    onClick={() => setDeleteTarget(message)}
                                    aria-label={`Remove message from ${message.user.username}`}
                                    title="Remove message"
                                  >
                                    <Trash2 size={14} aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </Fragment>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {connectionLost && (
                <div className="chat-connection" role="status">
                  <RefreshCw size={13} aria-hidden="true" /> Connection lost. Trying again…
                </div>
              )}

              {activeRoom && timedOut && (
                <div className="chat-blocked">
                  <TimerOff size={17} aria-hidden="true" />
                  <span>
                    You are in a timeout until {formatUntil(user.timeout_until)}. You can read, but not post.
                  </span>
                </div>
              )}

              {activeRoom && staffOnly && !timedOut && (
                <div className="chat-blocked">
                  <Lock size={17} aria-hidden="true" />
                  <span>{chat.staffOnlyNote}</span>
                </div>
              )}

              {activeRoom && (
                <form
                  className="chat-composer"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSend();
                  }}
                >
                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(event) => handleTextChange(event.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      staffOnly
                        ? chat.staffOnlyNote
                        : timedOut
                          ? 'You cannot post during a timeout.'
                          : chat.composerPlaceholder
                    }
                    disabled={!canPost}
                    rows={1}
                    maxLength={2000}
                    aria-label="Message"
                  />
                  <div className="chat-composer-foot">
                    <span>
                      {text.length > 1800 ? `${text.length}/2000` : 'Enter to send · Shift + Enter for a new line'}
                    </span>
                    <button type="submit" className="btn btn-primary composer-send" disabled={!canSend}>
                      {sending ? <Spinner /> : <Send size={16} aria-hidden="true" />}
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        </div>
      </section>
        )}

        <div className="custom-blocks-wrap">
          <CustomBlocks page="chat" layout={pageLayout} />
        </div>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Remove this message?"
        description="It will be replaced with a short note. This cannot be undone."
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Spinner /> : <Trash2 size={15} aria-hidden="true" />} Remove message
            </button>
          </>
        }
      >
        {deleteTarget && (
          <div className="delete-preview">
            <div className="delete-preview-head">
              <Avatar name={deleteTarget.user.username} src={deleteTarget.user.avatarUrl || ''} size="sm" />
              <strong>{memberName(deleteTarget.user)}</strong>
              <time>{formatTime(deleteTarget.createdAt)}</time>
            </div>
            <p>
              {deleteTarget.body.length > 180 ? `${deleteTarget.body.slice(0, 180)}…` : deleteTarget.body}
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
