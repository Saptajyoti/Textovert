import { ArrowRight, Check, LockKeyhole, MessageCircle, Paperclip, Search, Send, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from '../components/common/Brand.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import ThemeToggle from '../components/ui/ThemeToggle.jsx'
import { useGlassSheen } from '../hooks/useGlassSheen.js'

const previewPeople = [
  { name: 'Maya Chen', text: 'That sounds like a lovely plan.', tone: 'rose', unread: true },
  { name: 'Sunday studio', text: 'Ari: sketches soon', tone: 'plum' },
  { name: 'Noah Williams', text: 'Thank you for sending that', tone: 'burgundy' },
  { name: 'Elena Park', text: 'See you there!', tone: 'blush' },
]

const previewMessages = [
  { text: 'A little fresh air and a long catch-up?', tone: 'received', time: '10:40' },
  { text: 'That sounds like just what I need.', tone: 'sent', time: '10:42' },
]

export default function LandingPage() {
  const previewSheen = useGlassSheen()

  return (
    <main className="landing">
      <nav className="site-nav">
        <Brand />
        <div className="nav-actions">
          <ThemeToggle />
          <Link className="nav-signin" to="/login">Sign in</Link>
          <Link className="btn btn-primary btn-sm" to="/register">
            Get started <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow anim-rise">
            <Sparkles size={13} aria-hidden="true" /> A calmer kind of connection
          </div>
          <h1 className="anim-rise anim-rise-delay-1">
            Good conversations<br />feel like <span>coming home.</span>
          </h1>
          <p className="hero-description anim-rise anim-rise-delay-2">
            Textovert is a thoughtful space for the people you want to keep close. Less noise, more of what matters.
          </p>
          <div className="hero-actions anim-rise anim-rise-delay-3">
            <Link className="btn btn-primary" to="/register">
              Get started <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="btn btn-glass" to="/login">Sign in</Link>
          </div>
          <p className="hero-note anim-rise anim-rise-delay-3">
            <LockKeyhole size={14} aria-hidden="true" /> Made for meaningful, private conversations.
          </p>
        </div>

        <div className="preview-wrap anim-preview">
          <div className="preview-glow" aria-hidden="true" />
          <div
            className="chat-preview glass-lens glass-grain glass-refract sheen-surface"
            aria-label="Illustrative preview of a Textovert conversation"
            {...previewSheen}
          >
            <span className="sheen-layer" aria-hidden="true" />
            <div className="preview-top">
              <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
              <span className="preview-caption">A glimpse inside</span>
              <span className="preview-search" aria-hidden="true"><Search size={15} /></span>
            </div>
            <div className="preview-body">
              <aside className="preview-list">
                <div className="preview-list-title">Messages <span aria-hidden="true" /></div>
                {previewPeople.map((person, index) => (
                  <div className={`preview-person${index === 0 ? ' selected' : ''}`} key={person.name}>
                    <Avatar name={person.name} size="sm" tone={person.tone} />
                    <span className="preview-person-copy">
                      <strong>{person.name}</strong>
                      <small>{person.text}</small>
                    </span>
                    {person.unread && <i className="unread-dot" aria-hidden="true" />}
                  </div>
                ))}
              </aside>
              <div className="preview-conversation">
                <div className="preview-chat-head">
                  <Avatar name="Maya Chen" size="sm" tone="rose" online />
                  <span>
                    <strong>Maya Chen</strong>
                    <small><i className="online-dot" aria-hidden="true" /> Here now</small>
                  </span>
                </div>
                <div className="preview-date">Today, 10:42 AM</div>
                <div className="preview-message-group">
                  {previewMessages.map((message) => (
                    <div className={`preview-bubble ${message.tone}`} key={message.time}>
                      <span>{message.text}</span>
                      <em>{message.time} {message.tone === 'sent' && <Check size={12} aria-hidden="true" />}</em>
                    </div>
                  ))}
                </div>
                <div className="preview-composer">
                  <Paperclip size={16} aria-hidden="true" />
                  <span>Write a message…</span>
                  <i aria-hidden="true"><Send size={14} /></i>
                </div>
              </div>
            </div>
            <div className="demo-tag">
              <MessageCircle size={13} aria-hidden="true" /> Interface preview · sample content
            </div>
          </div>
        </div>
      </section>

      <section className="quiet-note">
        <span className="quiet-line" aria-hidden="true" />
        <p>More presence. Less pressure.</p>
        <span className="quiet-line" aria-hidden="true" />
      </section>

      <footer className="site-footer">
        <Brand />
        <span>Thoughtful conversations, one at a time.</span>
        <div>
          <Link to="/login">Sign in</Link>
          <Link to="/register">Get started</Link>
          <a href="mailto:hello@textovert.example">Contact</a>
        </div>
        <small>© 2026 Textovert</small>
      </footer>
    </main>
  )
}
