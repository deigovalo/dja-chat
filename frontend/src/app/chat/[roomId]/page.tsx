'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSocket } from '@/context/SocketContext';

interface Message {
  sender: string;
  content: string;
  type?: 'text' | 'image';
  image?: string;
  timestamp: Date | string;
}

// Helper para comprimir la imagen en el cliente y convertirla a Data URL Base64
const compressAndConvertToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        // Convertir a JPEG comprimido para ahorrar el máximo de espacio en el socket (calidad 0.7)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const emojiCategories = {
  faces: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🫣', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🫠', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥴', '😵', '😵‍💫', '🤠', '🤡', '👺', '👹', '👻', '💀', '👽', '👾', '🤖'],
  hands: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '👂', '🦻', '👃', '🧠', '🫀', '🫁', '🦷', '🦴', '👀', '👁️', '👅', '👄'],
  symbols: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '🌟', '⭐', '✨', '⚡', '💥', '🔥', '🌈', '☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '❄️', '💨', '🌊', '🎈', '🎉', '🎊', '🔔', '🔕', '💬', '💭', '🗯️', '📣', '📢', '🚀', '🛸', '🎯', '🔮', '🧿'],
};

export default function ChatRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { socket, isConnected } = useSocket();

  const roomId = (params?.roomId as string)?.toUpperCase();
  const username = searchParams?.get('username');

  // Estados Base
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<string[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Estados de Imagen y Emojis
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedImageName, setSelectedImageName] = useState<string | null>(null);
  const [selectedImageSize, setSelectedImageSize] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeEmojiTab, setActiveEmojiTab] = useState<'faces' | 'hands' | 'symbols'>('faces');

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Redirigir si faltan parámetros
  useEffect(() => {
    if (!username || !roomId) {
      router.push('/');
    }
  }, [username, roomId, router]);

  // Unirse a la sala y suscribirse a eventos
  useEffect(() => {
    if (!socket || !isConnected || !roomId || !username) return;

    // 1. Unirse a la sala
    socket.emit(
      'joinRoom',
      { roomId, username },
      (response: { success: boolean; messages?: Message[]; users?: string[]; error?: string }) => {
        if (response.success) {
          if (response.messages) setMessages(response.messages);
          if (response.users) setUsers(response.users);
        } else {
          setError(response.error || 'No se pudo unir a la sala');
          setTimeout(() => router.push('/'), 3000);
        }
      }
    );

    // 2. Escuchar mensajes nuevos
    const handleRoomMessage = (message: Message) => {
      setMessages((prev) => [...prev, message]);
    };

    // 3. Escuchar cuando un usuario se une
    const handleUserJoined = (data: { username: string; users: string[] }) => {
      if (data.users) setUsers(data.users);
    };

    // 4. Escuchar cuando un usuario sale
    const handleUserLeft = (data: { username: string; users: string[] }) => {
      if (data.users) setUsers(data.users);
      // Eliminar de la lista de usuarios que escriben
      setTypingUsers((prev) => {
        const next = new Set(prev);
        next.delete(data.username);
        return next;
      });
    };

    // 5. Escuchar indicador de escritura
    const handleUserTyping = (data: { username: string; isTyping: boolean }) => {
      if (data.username === username) return; // Ignorarse a sí mismo

      setTypingUsers((prev) => {
        const next = new Set(prev);
        if (data.isTyping) {
          next.add(data.username);
        } else {
          next.delete(data.username);
        }
        return next;
      });
    };

    socket.on('roomMessage', handleRoomMessage);
    socket.on('userJoined', handleUserJoined);
    socket.on('userLeft', handleUserLeft);
    socket.on('userTyping', handleUserTyping);

    // Limpieza al desmontar o desconectar
    return () => {
      socket.emit('leaveRoom', { roomId, username });
      socket.off('roomMessage', handleRoomMessage);
      socket.off('userJoined', handleUserJoined);
      socket.off('userLeft', handleUserLeft);
      socket.off('userTyping', handleUserTyping);
    };
  }, [socket, isConnected, roomId, username, router]);

  // Hacer scroll al último mensaje
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  // Manejar el envío de mensajes (texto y/o imagen)
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!messageInput.trim() && !selectedImage) || !socket || !isConnected) return;

    // Enviar mensaje estructurado por websocket
    socket.emit('sendMessage', {
      roomId,
      sender: username,
      content: messageInput.trim(),
      type: selectedImage ? 'image' : 'text',
      image: selectedImage || undefined,
    });

    // Detener indicador de escritura inmediatamente
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    socket.emit('typing', { roomId, username, isTyping: false });

    // Limpiar campos de entrada y previsualización
    setMessageInput('');
    setSelectedImage(null);
    setSelectedImageName(null);
    setSelectedImageSize(null);
    setShowEmojiPicker(false);
  };

  // Manejar cuando el usuario escribe (Typing Indicator)
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessageInput(e.target.value);

    if (!socket || !isConnected) return;

    // Emitir que está escribiendo
    socket.emit('typing', { roomId, username, isTyping: true });

    // Limpiar timeout anterior
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Programar timeout para detener indicador tras 1.5s de inactividad
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing', { roomId, username, isTyping: false });
    }, 1500);
  };

  // Manejar Selección de Imagen
  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Por favor selecciona un archivo de imagen.');
      return;
    }

    try {
      setSelectedImageName(file.name);
      
      const sizeInKb = (file.size / 1024).toFixed(1);
      setSelectedImageSize(`${sizeInKb} KB`);

      // Comprimir y convertir a Base64 usando Canvas
      const base64Data = await compressAndConvertToBase64(file);
      setSelectedImage(base64Data);
    } catch (err) {
      console.error('Error al procesar la imagen:', err);
      alert('No se pudo procesar la imagen. Intente de nuevo.');
    } finally {
      // Limpiar valor del input file para poder seleccionar la misma imagen
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Remover imagen previsualizada
  const handleRemoveImage = () => {
    setSelectedImage(null);
    setSelectedImageName(null);
    setSelectedImageSize(null);
  };

  // Insertar Emoji en el cursor del input de texto
  const handleEmojiClick = (emoji: string) => {
    if (!inputRef.current) return;
    const input = inputRef.current;
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const text = messageInput;
    const newText = text.substring(0, start) + emoji + text.substring(end);
    
    setMessageInput(newText);
    
    // Devolver foco e insertar cursor justo después del emoji
    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  // Copiar código de sala al portapapeles
  const handleCopyRoomId = () => {
    if (!roomId) return;
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Salir de la sala voluntariamente
  const handleLeaveRoom = () => {
    if (socket && isConnected) {
      socket.emit('leaveRoom', { roomId, username }, () => {
        router.push('/');
      });
    } else {
      router.push('/');
    }
  };

  const formatTime = (dateInput: Date | string) => {
    const date = new Date(dateInput);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getTypingText = () => {
    const array = Array.from(typingUsers);
    if (array.length === 0) return '';
    if (array.length === 1) return `${array[0]} está escribiendo...`;
    if (array.length === 2) return `${array[0]} y ${array[1]} están escribiendo...`;
    return 'Varios usuarios están escribiendo...';
  };

  return (
    <div className="chat-container">
      {/* Barra Lateral */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="mini-logo">DJA</div>
          <h2>DJA Chat</h2>
        </div>

        <div className="room-info-card">
          <span className="room-label">SALA ACTIVA</span>
          <div className="room-id-display">
            <code>{roomId}</code>
            <button 
              type="button" 
              onClick={handleCopyRoomId}
              className={`copy-btn ${copied ? 'copied' : ''}`}
              title="Copiar Código"
            >
              {copied ? '¡Copiado!' : 'Copiar'}
            </button>
          </div>
        </div>

        <div className="users-section">
          <h3>Usuarios Conectados ({users.length})</h3>
          <ul className="users-list">
            {users.map((u, i) => (
              <li key={i} className={u === username ? 'current-user' : ''}>
                <span className="user-dot"></span>
                <span className="user-name">{u} {u === username && '(Tú)'}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="sidebar-footer">
          <button type="button" onClick={handleLeaveRoom} className="btn btn-danger w-full">
            Salir de la Sala
          </button>
        </div>
      </aside>

      {/* Panel de Chat Principal */}
      <main className="chat-main">
        {/* Encabezado del Chat */}
        <header className="chat-header">
          <div className="header-info">
            <span className="header-room-dot"></span>
            <h2>Sala {roomId}</h2>
          </div>
          <div className={`connection-badge ${isConnected ? 'connected' : 'disconnected'}`}>
            {isConnected ? 'En línea' : 'Desconectado'}
          </div>
        </header>

        {/* Zona de Error si falla unirse */}
        {error ? (
          <div className="chat-error-overlay">
            <div className="glass-card text-center">
              <div className="error-icon">⚠️</div>
              <p className="error-text">{error}</p>
              <p className="sub-text">Redirigiendo al inicio...</p>
            </div>
          </div>
        ) : null}

        {/* Historial de Mensajes */}
        <div className="messages-area">
          {messages.length === 0 ? (
            <div className="empty-chat-placeholder">
              <div className="bubble-icon">💬</div>
              <p>El chat está vacío. ¡Envía un mensaje para comenzar la conversación!</p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isMe = msg.sender === username;
              const isSystem = msg.sender === 'Sistema';
              const isImage = msg.type === 'image';

              if (isSystem) {
                return (
                  <div key={index} className="system-message animate-fade-in">
                    <span>{msg.content}</span>
                  </div>
                );
              }

              return (
                <div 
                  key={index} 
                  className={`message-bubble-wrapper ${isMe ? 'message-me' : 'message-other'} animate-fade-in`}
                >
                  <div className="message-meta">
                    <span className="message-sender">{msg.sender}</span>
                    <span className="message-time">{formatTime(msg.timestamp)}</span>
                  </div>
                  
                  {isImage ? (
                    <div className="message-bubble message-bubble-image">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={msg.image} 
                        alt="Imagen enviada en el chat" 
                        className="chat-image" 
                        onClick={() => window.open(msg.image, '_blank')}
                      />
                      {msg.content && <p style={{ padding: '0.65rem 0.85rem 0.5rem' }}>{msg.content}</p>}
                    </div>
                  ) : (
                    <div className="message-bubble">
                      <p>{msg.content}</p>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Indicador de Escritura */}
          {typingUsers.size > 0 && (
            <div className="typing-indicator-container animate-fade-in">
              <div className="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <span className="typing-text">{getTypingText()}</span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Previsualización de Imagen seleccionada antes de enviar */}
        {selectedImage && (
          <div className="image-preview-bar">
            <div className="preview-thumbnail">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selectedImage} alt="Preview" />
              <div className="preview-info">
                <span className="preview-name">{selectedImageName}</span>
                <span className="preview-size">{selectedImageSize}</span>
              </div>
            </div>
            <button type="button" onClick={handleRemoveImage} className="preview-remove-btn">
              Cancelar
            </button>
          </div>
        )}

        {/* Popover Selector de Emojis */}
        {showEmojiPicker && (
          <div className="emoji-popover">
            <div className="emoji-popover-header">
              <h4>Selecciona un Emoji</h4>
              <button 
                type="button" 
                onClick={() => setShowEmojiPicker(false)}
                className="emoji-close-btn"
              >
                ✕
              </button>
            </div>
            <div className="emoji-popover-tabs">
              <button
                type="button"
                className={`emoji-tab-btn ${activeEmojiTab === 'faces' ? 'active' : ''}`}
                onClick={() => setActiveEmojiTab('faces')}
              >
                😀
              </button>
              <button
                type="button"
                className={`emoji-tab-btn ${activeEmojiTab === 'hands' ? 'active' : ''}`}
                onClick={() => setActiveEmojiTab('hands')}
              >
                👋
              </button>
              <button
                type="button"
                className={`emoji-tab-btn ${activeEmojiTab === 'symbols' ? 'active' : ''}`}
                onClick={() => setActiveEmojiTab('symbols')}
              >
                ❤️
              </button>
            </div>
            <div className="emoji-grid-container">
              <div className="emoji-grid">
                {emojiCategories[activeEmojiTab].map((emoji, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleEmojiClick(emoji)}
                    className="emoji-item"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Entrada de Mensaje con Adjuntos */}
        <form onSubmit={handleSendMessage} className="chat-input-area">
          {/* Input File Oculto */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageSelect}
            accept="image/*"
            style={{ display: 'none' }}
          />
          
          {/* Botón de Adjuntar Imagen */}
          <button
            type="button"
            className="input-action-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Adjuntar Imagen"
            disabled={!isConnected}
          >
            📷
          </button>

          {/* Botón de Selector de Emojis */}
          <button
            type="button"
            className="input-action-btn"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            title="Seleccionar Emoji"
            disabled={!isConnected}
          >
            😀
          </button>

          <input
            ref={inputRef}
            type="text"
            placeholder={isConnected ? "Escribe un mensaje..." : "Conectando al servidor..."}
            value={messageInput}
            onChange={handleInputChange}
            className="chat-input-field"
            disabled={!isConnected}
            autoComplete="off"
            maxLength={1000}
          />
          
          <button 
            type="submit" 
            className="btn btn-primary send-btn"
            disabled={(!messageInput.trim() && !selectedImage) || !isConnected}
          >
            Enviar
          </button>
        </form>
      </main>

      <style jsx>{`
        .chat-container {
          display: flex;
          height: 100vh;
          width: 100vw;
          overflow: hidden;
          background-color: var(--bg-deep);
        }

        /* Sidebar styling */
        .sidebar {
          width: 300px;
          background: rgba(13, 16, 28, 0.95);
          backdrop-filter: var(--glass-blur);
          border-right: 1px solid var(--border-light);
          display: flex;
          flex-direction: column;
          padding: 1.5rem;
          flex-shrink: 0;
          z-index: 10;
        }

        .sidebar-header {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 2rem;
        }

        .mini-logo {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: linear-gradient(135deg, var(--accent-purple) 0%, var(--accent-blue) 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 0.85rem;
          color: #ffffff;
          box-shadow: 0 4px 10px var(--accent-purple-glow);
        }

        .sidebar-header h2 {
          font-size: 1.25rem;
          color: var(--text-primary);
        }

        .room-info-card {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          padding: 1rem;
          margin-bottom: 1.5rem;
        }

        .room-label {
          display: block;
          font-size: 0.7rem;
          color: var(--text-muted);
          font-weight: 700;
          letter-spacing: 0.05em;
          margin-bottom: 0.5rem;
        }

        .room-id-display {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .room-id-display code {
          font-family: var(--font-mono);
          font-size: 1.4rem;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: 0.05em;
        }

        .copy-btn {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border-light);
          color: var(--text-secondary);
          padding: 0.35rem 0.75rem;
          border-radius: 8px;
          font-size: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .copy-btn:hover {
          background: rgba(255, 255, 255, 0.1);
          color: var(--text-primary);
        }

        .copy-btn.copied {
          background: rgba(16, 185, 129, 0.15);
          color: var(--accent-emerald);
          border-color: rgba(16, 185, 129, 0.3);
        }

        .users-section {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          margin-bottom: 1.5rem;
        }

        .users-section h3 {
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin-bottom: 0.75rem;
          font-weight: 600;
        }

        .users-list {
          list-style: none;
          overflow-y: auto;
          flex: 1;
          padding-right: 0.25rem;
        }

        .users-list li {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.65rem 0.75rem;
          border-radius: 10px;
          margin-bottom: 0.25rem;
          transition: background 0.2s ease;
        }

        .users-list li:hover {
          background: rgba(255, 255, 255, 0.02);
        }

        .users-list li.current-user {
          background: rgba(139, 92, 246, 0.07);
          border: 1px solid rgba(139, 92, 246, 0.1);
        }

        .user-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--accent-emerald);
          box-shadow: 0 0 6px var(--accent-emerald);
        }

        .user-name {
          font-size: 0.9rem;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .sidebar-footer {
          margin-top: auto;
        }

        /* Chat panel styling */
        .chat-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          height: 100%;
          position: relative;
          background: radial-gradient(circle at top right, rgba(139, 92, 246, 0.05) 0%, transparent 40%),
                      radial-gradient(circle at bottom left, rgba(59, 130, 246, 0.05) 0%, transparent 40%);
        }

        .chat-header {
          height: 70px;
          border-bottom: 1px solid var(--border-light);
          padding: 0 2rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(8, 9, 14, 0.8);
          backdrop-filter: var(--glass-blur);
          z-index: 5;
        }

        .header-info {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .header-room-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: var(--accent-purple);
          box-shadow: 0 0 8px var(--accent-purple);
        }

        .chat-header h2 {
          font-size: 1.1rem;
        }

        .connection-badge {
          font-size: 0.75rem;
          font-weight: 600;
          padding: 0.3rem 0.75rem;
          border-radius: 9999px;
        }

        .connection-badge.connected {
          background: rgba(16, 185, 129, 0.1);
          color: var(--accent-emerald);
          border: 1px solid rgba(16, 185, 129, 0.2);
        }

        .connection-badge.disconnected {
          background: rgba(244, 63, 94, 0.1);
          color: var(--accent-rose);
          border: 1px solid rgba(244, 63, 94, 0.2);
        }

        /* Messages area styling */
        .messages-area {
          flex: 1;
          overflow-y: auto;
          padding: 2rem;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .empty-chat-placeholder {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-secondary);
          gap: 1rem;
          text-align: center;
        }

        .bubble-icon {
          font-size: 3rem;
          opacity: 0.3;
        }

        .empty-chat-placeholder p {
          max-width: 300px;
          font-size: 0.9rem;
          line-height: 1.5;
        }

        .message-bubble-wrapper {
          display: flex;
          flex-direction: column;
          max-width: 70%;
        }

        .message-me {
          align-self: flex-end;
          align-items: flex-end;
        }

        .message-other {
          align-self: flex-start;
          align-items: flex-start;
        }

        .message-meta {
          display: flex;
          gap: 0.5rem;
          font-size: 0.75rem;
          margin-bottom: 0.25rem;
          color: var(--text-secondary);
        }

        .message-sender {
          font-weight: 600;
        }

        .message-me .message-sender {
          color: #c084fc; /* Tono morado claro para el remitente local */
        }

        .message-other .message-sender {
          color: #93c5fd; /* Tono azul claro para otros remitentes */
        }

        .message-time {
          color: var(--text-muted);
        }

        .message-bubble {
          padding: 0.85rem 1.15rem;
          border-radius: 18px;
          font-size: 0.95rem;
          line-height: 1.5;
          word-break: break-word;
        }

        .message-me .message-bubble {
          background: linear-gradient(135deg, var(--accent-purple) 0%, #7c3aed 100%);
          color: #ffffff;
          border-bottom-right-radius: 4px;
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.2);
        }

        .message-other .message-bubble {
          background: rgba(255, 255, 255, 0.05);
          color: var(--text-primary);
          border: 1px solid var(--border-light);
          border-bottom-left-radius: 4px;
        }

        .system-message {
          align-self: center;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-light);
          padding: 0.4rem 1rem;
          border-radius: 99px;
          font-size: 0.8rem;
          color: var(--text-secondary);
        }

        /* Typing indicator styling */
        .typing-indicator-container {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          align-self: flex-start;
          margin-top: 0.5rem;
        }

        .typing-dots {
          display: flex;
          gap: 3px;
          background: rgba(255, 255, 255, 0.05);
          padding: 0.5rem 0.75rem;
          border-radius: 12px;
          align-items: center;
          height: 24px;
        }

        .typing-dots span {
          width: 6px;
          height: 6px;
          background-color: var(--text-secondary);
          border-radius: 50%;
          display: inline-block;
          animation: bounce 1.4s infinite ease-in-out both;
        }

        .typing-dots span:nth-child(1) { animation-delay: -0.32s; }
        .typing-dots span:nth-child(2) { animation-delay: -0.16s; }

        .typing-text {
          font-size: 0.75rem;
          color: var(--text-secondary);
          font-style: italic;
        }

        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1.0); }
        }

        /* Chat input styling */
        .chat-input-area {
          padding: 1.5rem 2rem;
          display: flex;
          gap: 1rem;
          background: rgba(8, 9, 14, 0.8);
          backdrop-filter: var(--glass-blur);
          border-top: 1px solid var(--border-light);
          z-index: 5;
        }

        .chat-input-field {
          flex: 1;
          padding: 0.9rem 1.25rem;
          border-radius: 14px;
          background: rgba(0, 0, 0, 0.3);
          border: 1px solid var(--border-light);
          color: var(--text-primary);
          font-size: 0.95rem;
          font-family: var(--font-sans);
          transition: all 0.3s ease;
        }

        .chat-input-field:focus {
          outline: none;
          border-color: var(--accent-purple);
          background: rgba(0, 0, 0, 0.4);
          box-shadow: 0 0 0 3px var(--border-glow);
        }

        .send-btn {
          padding: 0 2rem;
          border-radius: 14px;
          font-weight: 600;
        }

        /* Error overlay */
        .chat-error-overlay {
          position: absolute;
          inset: 0;
          background: rgba(8, 9, 14, 0.85);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
          padding: 2rem;
        }

        .error-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
        }

        .error-text {
          font-size: 1.1rem;
          font-weight: 600;
          color: var(--accent-rose);
          margin-bottom: 0.5rem;
        }

        .sub-text {
          font-size: 0.85rem;
          color: var(--text-secondary);
        }

        .w-full {
          width: 100%;
        }

        .text-center {
          text-align: center;
        }

        /* Responsive styling */
        @media (max-width: 768px) {
          .chat-container {
            flex-direction: column;
          }
          
          .sidebar {
            width: 100%;
            height: auto;
            border-right: none;
            border-bottom: 1px solid var(--border-light);
            padding: 1rem;
          }
          
          .sidebar-header {
            margin-bottom: 1rem;
          }

          .room-info-card {
            margin-bottom: 0.75rem;
            padding: 0.75rem;
          }

          .users-section {
            display: none; /* Ocultar lista de usuarios en móvil por espacio, o se podría hacer colapsable */
          }

          .chat-header {
            padding: 0 1rem;
            height: 60px;
          }

          .messages-area {
            padding: 1rem;
          }

          .message-bubble-wrapper {
            max-width: 85%;
          }

          .chat-input-area {
            padding: 1rem;
          }
        }
      `}</style>
    </div>
  );
}
