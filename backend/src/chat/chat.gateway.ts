import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

interface ClientMetadata {
  username: string;
  roomId: string;
}

@WebSocketGateway({
  cors: {
    origin: '*', // Permitir conexiones desde cualquier origen para desarrollo
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // Mapa para rastrear la asociación de socket.id -> { username, roomId }
  private clients: Map<string, ClientMetadata> = new Map();

  constructor(private readonly chatService: ChatService) {}

  handleConnection(client: Socket) {
    console.log(`Cliente conectado: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Cliente desconectado: ${client.id}`);
    const metadata = this.clients.get(client.id);
    if (metadata) {
      const { roomId, username } = metadata;
      this.chatService.leaveRoom(roomId, username);
      this.clients.delete(client.id);

      // Notificar a los demás en la sala
      this.server.to(roomId).emit('userLeft', {
        username,
        users: this.chatService.getUsers(roomId),
      });
      
      // Enviar un mensaje de sistema
      this.server.to(roomId).emit('roomMessage', {
        sender: 'Sistema',
        content: `${username} ha salido del chat.`,
        timestamp: new Date(),
      });
    }
  }

  @SubscribeMessage('createRoom')
  handleCreateRoom(): { roomId: string } {
    const roomId = this.chatService.createRoom();
    return { roomId };
  }

  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody() data: { roomId: string; username: string },
    @ConnectedSocket() client: Socket,
  ) {
    const roomId = data.roomId.toUpperCase();
    const { username } = data;

    if (!username || !roomId) {
      return { success: false, error: 'Datos inválidos' };
    }

    const joined = this.chatService.joinRoom(roomId, username);
    if (!joined) {
      return { success: false, error: 'El nombre de usuario ya está en uso en esta sala.' };
    }

    // Asociar socket a la sala de Socket.IO
    client.join(roomId);
    
    // Registrar metadatos del cliente
    this.clients.set(client.id, { username, roomId });

    // Notificar a la sala
    this.server.to(roomId).emit('userJoined', {
      username,
      users: this.chatService.getUsers(roomId),
    });

    // Enviar mensaje de sistema
    this.server.to(roomId).emit('roomMessage', {
      sender: 'Sistema',
      content: `${username} se ha unido al chat.`,
      timestamp: new Date(),
    });

    // Enviar historial y lista de usuarios actual al cliente que se une
    return {
      success: true,
      roomId,
      messages: this.chatService.getMessages(roomId),
      users: this.chatService.getUsers(roomId),
    };
  }

  @SubscribeMessage('sendMessage')
  handleSendMessage(
    @MessageBody() data: { roomId: string; sender: string; content: string; type?: 'text' | 'image'; image?: string },
  ) {
    const roomId = data.roomId.toUpperCase();
    const { sender, content, type, image } = data;

    // Permitir enviar mensaje si hay texto O si hay una imagen
    if (!roomId || !sender || (!content && !image)) return;

    const message = this.chatService.addMessage(roomId, sender, content || '', type, image);
    if (message) {
      // Emitir el mensaje a todos en la sala
      this.server.to(roomId).emit('roomMessage', message);
    }
  }

  @SubscribeMessage('typing')
  handleTyping(
    @MessageBody() data: { roomId: string; username: string; isTyping: boolean },
  ) {
    const roomId = data.roomId.toUpperCase();
    const { username, isTyping } = data;
    
    if (!roomId || !username) return;

    // Retransmitir a todos los demás en la sala (excepto al emisor)
    // Usamos el broadcast de Socket.IO
    this.server.to(roomId).emit('userTyping', { username, isTyping });
  }

  @SubscribeMessage('leaveRoom')
  handleLeaveRoom(
    @MessageBody() data: { roomId: string; username: string },
    @ConnectedSocket() client: Socket,
  ) {
    const roomId = data.roomId.toUpperCase();
    const { username } = data;

    this.chatService.leaveRoom(roomId, username);
    this.clients.delete(client.id);
    client.leave(roomId);

    // Notificar a los demás en la sala
    this.server.to(roomId).emit('userLeft', {
      username,
      users: this.chatService.getUsers(roomId),
    });

    this.server.to(roomId).emit('roomMessage', {
      sender: 'Sistema',
      content: `${username} ha salido del chat.`,
      timestamp: new Date(),
    });

    return { success: true };
  }
}
