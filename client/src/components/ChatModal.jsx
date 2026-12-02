import React, { useState, useEffect, useRef } from 'react';
import { ClaimsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const QUICK_REPLIES = [
  'On my way',
  'I am at the meeting spot',
  'Can we meet at 4:30 PM?',
  'Thank you!',
];

export default function ChatModal({ claim, onClose, onRefresh }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState(claim?.messages || []);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const claimKey = claim?.claimId || claim?.id || claim?._id;
  const itemLabel = claim?.itemName || claim?.itemTitle || claim?.report?.itemName || 'Claim Handover';

  useEffect(() => {
    setMessages(claim?.messages || []);
  }, [claim]);

  useEffect(() => {
    if (!claimKey) return;
    const poll = setInterval(async () => {
      try {
        const res = await ClaimsAPI.getById(claimKey);
        if (res?.claim?.messages) {
          setMessages(res.claim.messages);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 5000);
    return () => clearInterval(poll);
  }, [claimKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendText = async (rawText) => {
    const textToSend = rawText.trim();
    if (!textToSend || sending || !claimKey) return;

    setInputText('');
    setSending(true);

    const tempMsg = {
      sender: user?.username || user?.useremail || 'You',
      senderEmail: user?.useremail || '',
      text: textToSend,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempMsg]);

    try {
      await ClaimsAPI.sendMessage(claimKey, textToSend);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendText(inputText);
  };

  if (!claim) return null;

  const myEmail = (user?.useremail || '').toLowerCase().trim();
  const myName = (user?.username || '').toLowerCase().trim();

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      onClick={onClose}
      style={{ background: 'rgba(2, 16, 12, 0.72)', backdropFilter: 'blur(6px)', zIndex: 1060 }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
        <div
          className="modal-content border-0 overflow-hidden shadow-lg"
          style={{ borderRadius: 22, background: '#ffffff' }}
        >
          {/* Dark-Emerald Header */}
          <div
            className="p-3 p-md-4 d-flex justify-content-between align-items-center"
            style={{
              background: 'linear-gradient(135deg, #031510 0%, #064e3b 65%, #047857 100%)',
              color: '#fff',
            }}
          >
            <div className="d-flex align-items-center gap-3">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: 44,
                  height: 44,
                  background: 'rgba(16, 185, 129, 0.22)',
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  color: '#6ee7b7',
                  fontSize: 19,
                }}
              >
                <i className="bi bi-chat-dots-fill"></i>
              </div>
              <div>
                <h5 className="fw-bold text-white mb-0" style={{ fontFamily: "'Sora', sans-serif" }}>
                  Handover Direct Chat
                </h5>
                <div style={{ fontSize: 12, color: '#a7f3d0', fontWeight: 500 }}>
                  Item: <strong style={{ color: '#ffffff' }}>{itemLabel}</strong>
                  {claim.meetingDetails?.location && (
                    <span> • <i className="bi bi-geo-alt-fill ms-1 me-1"></i>{claim.meetingDetails.location}</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-close btn-close-white"
              onClick={onClose}
              aria-label="Close"
            ></button>
          </div>

          {/* Crisp Mint Message Area */}
          <div
            className="p-3 p-md-4"
            style={{
              height: 390,
              overflowY: 'auto',
              background: 'linear-gradient(180deg, #f0fdf4 0%, #ecfdf5 100%)',
            }}
          >
            {messages.length === 0 ? (
              <div className="text-center py-5" style={{ color: '#065f46' }}>
                <div
                  className="mx-auto mb-3 rounded-circle d-flex align-items-center justify-content-center"
                  style={{ width: 58, height: 58, background: '#d1fae5', color: '#059669', fontSize: 26 }}
                >
                  <i className="bi bi-chat-heart-fill"></i>
                </div>
                <div className="fw-bold mb-1">Start the handover conversation</div>
                <div className="small text-muted">
                  Coordinate a safe campus meeting spot and time below.
                </div>
              </div>
            ) : (
              messages.map((msg, i) => {
                const msgEmail = (msg.senderEmail || '').toLowerCase().trim();
                const msgSender = (msg.sender || '').toLowerCase().trim();
                const isMe =
                  (myEmail && (msgEmail === myEmail || msgSender === myEmail)) ||
                  (myName && msgSender === myName) ||
                  msgSender === 'you';
                const timeStr = msg.createdAt || msg.timestamp
                  ? new Date(msg.createdAt || msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : '';

                return (
                  <div key={msg._id || i} className={`d-flex mb-3 ${isMe ? 'justify-content-end' : 'justify-content-start'}`}>
                    <div
                      className="shadow-sm"
                      style={{
                        maxWidth: '78%',
                        padding: '10px 16px',
                        borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                        background: isMe
                          ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)'
                          : '#ffffff',
                        border: isMe ? 'none' : '1px solid #a7f3d0',
                        color: isMe ? '#ffffff' : '#0f172a',
                      }}
                    >
                      <div
                        className="mb-1 d-flex align-items-center gap-2"
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: isMe ? 'rgba(236, 253, 245, 0.88)' : '#059669',
                        }}
                      >
                        <span>{isMe ? 'You' : (msg.sender || 'Student')}</span>
                        {timeStr && (
                          <span style={{ fontWeight: 500, opacity: isMe ? 0.8 : 0.65, color: isMe ? '#ecfdf5' : '#64748b' }}>
                            • {timeStr}
                          </span>
                        )}
                      </div>
                      <div className="text-break" style={{ fontSize: '0.92rem', lineHeight: 1.48 }}>
                        {msg.text}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Replies + White Input Bar */}
          <div className="p-3 bg-white border-top" style={{ borderColor: '#d1fae5' }}>
            <div className="d-flex flex-wrap gap-1.5 mb-2.5">
              {QUICK_REPLIES.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  disabled={sending}
                  onClick={() => sendText(qr)}
                  className="btn btn-sm rounded-pill px-3 py-1 fw-medium"
                  style={{
                    fontSize: '0.75rem',
                    background: '#ecfdf5',
                    color: '#065f46',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  {qr}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="d-flex gap-2">
              <input
                type="text"
                className="form-control rounded-pill px-3.5 py-2"
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #a7f3d0',
                  color: '#0f172a',
                  fontSize: '0.9rem',
                }}
                placeholder="Type your message (e.g. Meet at Central Library Help Desk)..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button
                className="btn rounded-pill px-4 fw-bold text-white d-inline-flex align-items-center gap-1.5 flex-shrink-0"
                type="submit"
                disabled={sending || !inputText.trim()}
                style={{
                  background: 'linear-gradient(135deg, #059669, #10b981)',
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(5, 150, 105, 0.28)',
                }}
              >
                <span>{sending ? 'Sending…' : 'Send'}</span>
                <i className="bi bi-send-fill"></i>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
