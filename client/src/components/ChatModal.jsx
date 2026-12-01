import React, { useState, useEffect, useRef } from 'react';
import { ClaimsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ChatModal({ claim, onClose, onRefresh }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState(claim?.messages || []);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    setMessages(claim?.messages || []);
  }, [claim]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;

    const textToSend = inputText.trim();
    setInputText('');
    setSending(true);

    const tempMsg = {
      sender: user?.useremail || 'You',
      text: textToSend,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      await ClaimsAPI.sendMessage(claim.id || claim._id || claim.claimId, textToSend);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setSending(false);
    }
  };

  if (!claim) return null;

  return (
    <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)' }}>
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content" style={{ background: '#07221c', border: '1px solid rgba(0, 230, 118, 0.3)', borderRadius: '18px', color: '#fff' }}>
          <div className="modal-header border-bottom border-secondary d-flex justify-content-between align-items-center">
            <div>
              <h5 className="modal-title fw-bold text-white mb-0">
                <i className="bi bi-chat-dots-fill text-emerald me-2"></i>Handover Direct Chat
              </h5>
              <span className="small text-muted">Item: {claim.itemTitle || claim.report?.itemName || 'Claim Handover'}</span>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} aria-label="Close"></button>
          </div>

          <div className="modal-body p-4" style={{ height: '420px', overflowY: 'auto', background: '#041512' }}>
            {messages.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="bi bi-chat-heart fs-1 d-block mb-2 text-emerald opacity-50"></i>
                Start the handover conversation to coordinate meeting time and campus location.
              </div>
            ) : (
              messages.map((msg, i) => {
                const isMe = msg.sender === user?.useremail || msg.sender === 'You';
                return (
                  <div key={i} className={`d-flex mb-3 ${isMe ? 'justify-content-end' : 'justify-content-start'}`}>
                    <div
                      className="p-3 rounded-4"
                      style={{
                        maxWidth: '75%',
                        background: isMe ? 'var(--emerald-darker)' : 'rgba(255, 255, 255, 0.08)',
                        border: isMe ? '1px solid var(--emerald-primary)' : '1px solid rgba(255, 255, 255, 0.1)',
                        color: '#fff',
                      }}
                    >
                      <div className="extra-small text-muted mb-1" style={{ fontSize: '0.72rem' }}>
                        {isMe ? 'You' : msg.sender} • {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                      <div className="text-break">{msg.text}</div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSend} className="modal-footer border-top border-secondary p-3">
            <div className="input-group">
              <input
                type="text"
                className="form-control bg-dark text-white border-secondary"
                placeholder="Type your message (e.g. Can meet outside Central Library at 2 PM)..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button className="btn btn-emerald-pill px-4" type="submit" disabled={sending || !inputText.trim()}>
                <span>Send</span> <i className="bi bi-send-fill ms-1"></i>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

