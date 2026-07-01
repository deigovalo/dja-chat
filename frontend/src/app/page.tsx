'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/context/SocketContext';

export default function Home() {
  const router = useRouter();
  const { socket, isConnected } = useSocket();

  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  const [username, setUsername] = useState('');
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Limpiar error al cambiar valores
  useEffect(() => {
    setError('');
  }, [username, roomId, activeTab]);

  const handleCreateRoom = () => {
    if (!isConnected || !socket) {
      setError('No hay conexión con el servidor. Reintentando...');
      return;
    }

    setLoading(true);
    setError('');

    // Solicitar creación de sala al backend mediante WebSocket (Acknowledgement)
    socket.emit('createRoom', (response: { roomId: string }) => {
      setLoading(false);
      if (response && response.roomId) {
        setRoomId(response.roomId);
        setActiveTab('join'); // Redirigir a la pestaña de unirse con el ID autocompletado
      } else {
        setError('Error al crear la sala. Intente de nuevo.');
      }
    });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username.trim()) {
      setError('Por favor, ingresa tu nombre de usuario.');
      return;
    }

    if (!roomId.trim()) {
      setError('Por favor, ingresa el ID de la sala.');
      return;
    }

    if (roomId.length !== 6) {
      setError('El ID de la sala debe tener exactamente 6 caracteres.');
      return;
    }

    if (!isConnected || !socket) {
      setError('El servidor está desconectado en este momento.');
      return;
    }

    setLoading(true);
    
    const formattedRoomId = roomId.toUpperCase().trim();
    const cleanUsername = username.trim();

    // Verificamos si podemos unirnos mandando un joinRoom inicial temporal
    // para validar si el nombre de usuario ya está tomado antes de redirigir.
    socket.emit(
      'joinRoom', 
      { roomId: formattedRoomId, username: cleanUsername }, 
      (response: { success: boolean; error?: string }) => {
        setLoading(false);
        if (response.success) {
          // Si es exitoso, salimos de la sala temporal (el hook del chat lo unirá formalmente)
          socket.emit('leaveRoom', { roomId: formattedRoomId, username: cleanUsername });
          // Redirigimos a la pantalla del chat
          router.push(`/chat/${formattedRoomId}?username=${encodeURIComponent(cleanUsername)}`);
        } else {
          setError(response.error || 'No se pudo unir a la sala.');
        }
      }
    );
  };

  return (
    <main className="main-container">
      <div className="glass-card animate-fade-in">
        <header className="brand-header">
          <div className="logo-icon">DJA</div>
          <h1 className="brand-title">DJA <span className="text-gradient">Chat</span></h1>
          <p className="brand-subtitle">Salas de chat en tiempo real mediante WebSockets</p>
        </header>

        {/* Indicador de conexión */}
        <div className="connection-status">
          <span className={`status-indicator ${isConnected ? 'online' : 'offline'}`}></span>
          <span className="status-text">
            {isConnected ? 'Servidor Conectado' : 'Conectando con el servidor...'}
          </span>
        </div>

        {/* Selector de Pestañas */}
        <div className="tab-selector">
          <button 
            type="button"
            className={`tab-btn ${activeTab === 'join' ? 'active' : ''}`}
            onClick={() => setActiveTab('join')}
          >
            Unirse a Sala
          </button>
          <button 
            type="button"
            className={`tab-btn ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            Crear Sala
          </button>
        </div>

        {/* Contenido de Pestañas */}
        {activeTab === 'join' ? (
          <form onSubmit={handleJoinRoom} className="form-content">
            <div className="input-group">
              <label htmlFor="username" className="input-label">Tu Nombre de Usuario</label>
              <input
                id="username"
                type="text"
                placeholder="Ej. diego_dev"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={20}
                className="input-field"
                disabled={loading}
                autoComplete="off"
              />
            </div>

            <div className="input-group">
              <label htmlFor="roomId" className="input-label">Código de la Sala (6 caracteres)</label>
              <input
                id="roomId"
                type="text"
                placeholder="Ej. AX49TS"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                maxLength={6}
                className="input-field room-id-input"
                disabled={loading}
                autoComplete="off"
              />
            </div>

            {error && <div className="error-message">{error}</div>}

            <button 
              type="submit" 
              className="btn btn-primary w-full"
              disabled={loading || !isConnected}
            >
              {loading ? 'Validando...' : 'Entrar a la Sala'}
            </button>
          </form>
        ) : (
          <div className="form-content">
            <p className="create-info-text">
              Genera una nueva sala privada. Obtendrás un código único de 6 caracteres que podrás compartir con tus amigos para que se unan.
            </p>

            {error && <div className="error-message">{error}</div>}

            <button 
              type="button" 
              onClick={handleCreateRoom}
              className="btn btn-primary w-full"
              disabled={loading || !isConnected}
            >
              {loading ? 'Generando Sala...' : 'Generar Código de Sala'}
            </button>
          </div>
        )}
      </div>

      <style jsx>{`
        .main-container {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.5rem;
          position: relative;
          z-index: 1;
        }

        .brand-header {
          text-align: center;
          margin-bottom: 2rem;
        }

        .logo-icon {
          width: 60px;
          height: 60px;
          border-radius: 16px;
          background: linear-gradient(135deg, var(--accent-purple) 0%, var(--accent-blue) 100%);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 1.25rem;
          color: #ffffff;
          margin-bottom: 1rem;
          box-shadow: 0 4px 20px var(--accent-purple-glow);
          letter-spacing: -0.05em;
        }

        .brand-title {
          font-size: 2rem;
          margin-bottom: 0.5rem;
          color: var(--text-primary);
        }

        .brand-subtitle {
          font-size: 0.9rem;
          color: var(--text-secondary);
          max-width: 320px;
          margin: 0 auto;
          line-height: 1.4;
        }

        .connection-status {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-light);
          padding: 0.5rem 1rem;
          border-radius: 9999px;
          margin-bottom: 1.75rem;
          align-self: center;
          font-size: 0.8rem;
        }

        .status-indicator {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          display: inline-block;
        }

        .status-indicator.online {
          background-color: var(--accent-emerald);
          box-shadow: 0 0 10px var(--accent-emerald);
        }

        .status-indicator.offline {
          background-color: var(--accent-rose);
          box-shadow: 0 0 10px var(--accent-rose);
        }

        .status-text {
          color: var(--text-secondary);
          font-weight: 500;
        }

        .tab-selector {
          display: flex;
          background: rgba(0, 0, 0, 0.25);
          padding: 0.25rem;
          border-radius: 14px;
          margin-bottom: 2rem;
          border: 1px solid var(--border-light);
        }

        .tab-btn {
          flex: 1;
          background: transparent;
          border: none;
          padding: 0.65rem;
          color: var(--text-secondary);
          font-weight: 600;
          font-size: 0.9rem;
          border-radius: 11px;
          cursor: pointer;
          transition: all 0.25s ease;
          font-family: var(--font-sans);
        }

        .tab-btn:hover {
          color: var(--text-primary);
        }

        .tab-btn.active {
          background: rgba(255, 255, 255, 0.07);
          color: var(--text-primary);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
        }

        .form-content {
          display: flex;
          flex-direction: column;
        }

        .room-id-input {
          letter-spacing: 0.15em;
          text-align: center;
          font-weight: 700;
        }

        .create-info-text {
          font-size: 0.9rem;
          color: var(--text-secondary);
          text-align: center;
          line-height: 1.6;
          margin-bottom: 2rem;
        }

        .error-message {
          background: rgba(244, 63, 94, 0.1);
          border: 1px solid rgba(244, 63, 94, 0.2);
          color: var(--accent-rose);
          padding: 0.75rem 1rem;
          border-radius: 12px;
          font-size: 0.85rem;
          margin-bottom: 1.25rem;
          text-align: center;
          font-weight: 500;
          animation: shake 0.4s ease;
        }

        .w-full {
          width: 100%;
        }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
      `}</style>
    </main>
  );
}
