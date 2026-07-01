import { Injectable } from '@nestjs/common';

export interface Message {
  sender: string;
  content: string;
  type?: 'text' | 'image';
  image?: string;
  timestamp: Date;
}

export interface Room {
  id: string;
  users: Set<string>;
  messages: Message[];
}

@Injectable()
export class ChatService {
  // Almacenamiento en memoria para las salas
  private rooms: Map<string, Room> = new Map();

  // Genera un ID de sala único y legible de 6 caracteres
  generateRoomId(): string {
    let result = '';
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const charactersLength = characters.length;
    do {
      result = '';
      for (let i = 0; i < 6; i++) {
        result += characters.charAt(Math.floor(Math.random() * charactersLength));
      }
    } while (this.rooms.has(result));
    
    return result;
  }

  createRoom(): string {
    const roomId = this.generateRoomId();
    this.rooms.set(roomId, {
      id: roomId,
      users: new Set<string>(),
      messages: [],
    });
    return roomId;
  }

  roomExists(roomId: string): boolean {
    return this.rooms.has(roomId.toUpperCase());
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.toUpperCase());
  }

  joinRoom(roomId: string, username: string): boolean {
    const formattedRoomId = roomId.toUpperCase();
    let room = this.rooms.get(formattedRoomId);
    
    // Si la sala no existe, la creamos dinámicamente para facilitar el acceso
    if (!room) {
      room = {
        id: formattedRoomId,
        users: new Set<string>(),
        messages: [],
      };
      this.rooms.set(formattedRoomId, room);
    }

    // Verificar si el usuario ya existe en la sala para evitar duplicados exactos
    if (room.users.has(username)) {
      return false; // Nombre de usuario en uso en esta sala
    }

    room.users.add(username);
    return true;
  }

  leaveRoom(roomId: string, username: string): void {
    const room = this.rooms.get(roomId.toUpperCase());
    if (room) {
      room.users.delete(username);
      // Opcional: si la sala queda vacía, la eliminamos después de un tiempo o la dejamos limpia
      if (room.users.size === 0) {
        this.rooms.delete(roomId.toUpperCase());
      }
    }
  }

  addMessage(
    roomId: string,
    sender: string,
    content: string,
    type?: 'text' | 'image',
    image?: string,
  ): Message | null {
    const room = this.rooms.get(roomId.toUpperCase());
    if (!room) return null;

    const message: Message = {
      sender,
      content,
      type: type || 'text',
      image,
      timestamp: new Date(),
    };

    room.messages.push(message);
    
    // Limitar el historial a los últimos 50 mensajes para ahorrar memoria
    if (room.messages.length > 50) {
      room.messages.shift();
    }

    return message;
  }

  getMessages(roomId: string): Message[] {
    const room = this.rooms.get(roomId.toUpperCase());
    return room ? room.messages : [];
  }

  getUsers(roomId: string): string[] {
    const room = this.rooms.get(roomId.toUpperCase());
    return room ? Array.from(room.users) : [];
  }
}
