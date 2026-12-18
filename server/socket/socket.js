const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');

// userId -> Set of socket ids (a user can have several tabs open)
const onlineUsers = new Map();

const roomOf = (data) => data?.projectId || data?.room || null;

function initializeSocket(io) {
  io.engine.ws.perMessageDeflate = true;
  io.engine.maxHttpBufferSize = 1e6; // 1MB

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name').lean();
      if (!user) return next(new Error('User not found'));

      socket.userId = user._id.toString();
      socket.userName = user.name;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  const broadcastOnline = () => io.emit('onlineUsers', Array.from(onlineUsers.keys()));

  io.on('connection', (socket) => {
    if (!onlineUsers.has(socket.userId)) onlineUsers.set(socket.userId, new Set());
    onlineUsers.get(socket.userId).add(socket.id);
    // Personal room: server-side code pushes notifications here.
    socket.join(`user:${socket.userId}`);
    broadcastOnline();

    // Only project members may join a project room; every room-scoped
    // event below additionally requires the socket to be in that room.
    socket.on('joinRoom', async (projectId) => {
      try {
        if (!mongoose.isValidObjectId(projectId)) return;
        const project = await Project.findById(projectId).select('members').lean();
        const isMember = project?.members?.some((m) => m.toString() === socket.userId);
        if (isMember) socket.join(projectId.toString());
      } catch (err) {
        // Join failures are silent; REST endpoints enforce access too.
      }
    });

    socket.on('leaveRoom', (projectId) => {
      if (projectId) socket.leave(projectId.toString());
    });

    const inRoom = (data) => {
      const room = roomOf(data);
      return room && socket.rooms.has(room.toString()) ? room.toString() : null;
    };

    // Chat persists via REST first; this only relays the saved message
    // to the room (including the sender, whose client de-duplicates).
    socket.on('sendMessage', (data) => {
      const room = inRoom(data);
      if (!room || !data?.message?._id) return;
      io.to(room).emit('newMessage', data.message);
    });

    socket.on('typing', (data) => {
      const room = inRoom(data);
      if (room) socket.to(room).emit('typing', { userId: socket.userId, userName: socket.userName });
    });

    socket.on('stopTyping', (data) => {
      const room = inRoom(data);
      if (room) socket.to(room).emit('stopTyping', { userId: socket.userId, userName: socket.userName });
    });

    socket.on('taskUpdate', (data) => {
      const room = inRoom(data);
      if (!room) return;
      // Array payload = new board state; otherwise clients refetch.
      io.to(room).emit('taskUpdated', Array.isArray(data.tasks) ? data.tasks : { projectId: room });
    });

    socket.on('focusStart', (data) => {
      const room = inRoom(data);
      if (!room) return;
      io.to(room).emit('memberFocusStart', {
        userId: socket.userId,
        userName: socket.userName,
        taskTitle: data.taskTitle || '',
        durationMinutes: data.durationMinutes || 120,
      });
    });

    socket.on('focusEnd', (data) => {
      const room = inRoom(data);
      if (room) io.to(room).emit('memberFocusEnd', { userId: socket.userId, userName: socket.userName });
    });

    socket.on('blockerUpdate', (data) => {
      const room = inRoom(data);
      if (room) io.to(room).emit('blockerUpdated', { projectId: room });
    });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(socket.userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) onlineUsers.delete(socket.userId);
      }
      broadcastOnline();
    });
  });
}

module.exports = { initializeSocket, onlineUsers };
