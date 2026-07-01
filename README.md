# 🪐 DJA Chat — Real-Time Glassmorphic Messaging

DJA Chat es una aplicación de mensajería instantánea por salas en tiempo real que combina la robustez de **NestJS** en el backend con la interactividad y elegancia de **Next.js** en el frontend, comunicados mediante **WebSockets (Socket.IO)** y diseñada con una estética premium de Vanilla CSS (Glassmorphism & Dark Mode).

---

## ✨ Características Principales

*   **⚡ Comunicación Instantánea**: Mensajería en tiempo real basada en salas dinámicas usando WebSockets.
*   **📷 Intercambio de Imágenes Optimizado**: Sube imágenes directamente al chat. El cliente las comprime automáticamente usando un canvas de HTML5 y las convierte en Base64 ligero antes de enviarlas por el WebSocket, evitando la necesidad de bases de datos pesadas.
*   **😀 Selector de Emojis Inteligente**: Selector nativo categorizado por pestañas que inyecta emojis justo en la posición actual de tu cursor en el cuadro de texto.
*   **🔮 Diseño Premium Glassmorphism**: Estética moderna con fondos translúcidos, desenfoque de fondo (`backdrop-filter`), sombras profundas, indicadores animados de escritura y orbes brillantes de colores neón en el fondo.
*   **👥 Lista de Usuarios Activos**: Visualiza en tiempo real quién está conectado a la sala y quién está escribiendo en cada instante.

---

## 🛠️ Stack Tecnológico

*   **Frontend**: Next.js 16 (App Router), React 19, Socket.IO Client, Vanilla CSS.
*   **Backend**: NestJS, WebSockets (`@nestjs/websockets`), Socket.IO Server, TypeScript.
*   **Control de Versiones**: Git.

---

## 🚀 Guía de Inicio Rápido

Sigue estos pasos para ejecutar la aplicación en tu entorno local.

### Prerrequisitos
Asegúrate de tener instalado [Node.js](https://nodejs.org/) (versión 18 o superior) y `npm`.

### 1. Clonar e Inicializar el Repositorio
Si acabas de vincular este repositorio, clónalo y navega a la raíz:
```bash
git clone https://github.com/deigovalo/dja-chat.git
cd dja-chat
```

### 2. Ejecutar el Backend (NestJS)
El backend gestiona la lógica de salas y retransmite los mensajes.
```bash
cd backend
npm install       # Instalar dependencias si clonas por primera vez
npm run start:dev
```
> El servidor backend estará escuchando en: `http://localhost:3001`

### 3. Ejecutar el Frontend (Next.js)
El frontend proporciona la interfaz de usuario en tiempo real. Abre una **nueva terminal** en la raíz:
```bash
cd frontend
npm install       # Instalar dependencias si clonas por primera vez
npm run dev
```
> La aplicación frontend estará disponible en: `http://localhost:3000`

---

## 🔗 Vincular con tu Repositorio de GitHub

Si deseas subir este proyecto a un nuevo repositorio remoto en tu cuenta de GitHub, ejecuta las siguientes instrucciones en la terminal desde la raíz del proyecto:

1.  **Hacer tu primer commit local**:
    ```bash
    git add .
    git commit -m "feat: inicializar DJA Chat con soporte de websockets, imagenes base64 y emojis"
    ```
2.  **Crear un nuevo repositorio en GitHub** (deja el repositorio vacío, sin inicializar README o .gitignore).
3.  **Vincular y empujar el código**:
    ```bash
    git remote add origin https://github.com/deigovalo/dja-chat.git
    git branch -M main
    git push -u origin main
    ```

---

## 📂 Estructura del Código

*   `backend/src/chat/chat.gateway.ts`: Gestiona eventos de sockets (`joinRoom`, `sendMessage`, `typing`, `leaveRoom`).
*   `backend/src/chat/chat.service.ts`: Maneja el almacenamiento temporal y el historial de mensajes de salas en memoria.
*   `frontend/src/context/SocketContext.tsx`: Proveedor global que mantiene una sola conexión socket.io abierta en el cliente.
*   `frontend/src/app/globals.css`: Sistema de diseño premium, variables CSS, sombras y animaciones glassmorphic.
*   `frontend/src/app/chat/[roomId]/page.tsx`: Vista dinámica de la sala de chat, renderizado de mensajes (texto e imagen), compresión de canvas y selector de emojis.

---

Desarrollado con ❤️ para **DJA Chat**.
