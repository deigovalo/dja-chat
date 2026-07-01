'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface SocketContextProps {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextProps>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Conectar solo en el cliente
    const socketUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
    
    const socketInstance = io(socketUrl, {
      autoConnect: true,
      transports: ['websocket'], // Forzar transporte websocket para mayor rendimiento
    });

    socketInstance.on('connect', () => {
      console.log('Conectado al servidor de WebSockets');
      setIsConnected(true);
    });

    socketInstance.on('disconnect', () => {
      console.log('Desconectado del servidor de WebSockets');
      setIsConnected(false);
    });

    setSocket(socketInstance);

    // Limpiar conexión al desmontar
    return () => {
      socketInstance.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
