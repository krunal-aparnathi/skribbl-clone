import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import { Room } from "./models/Room.js";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : "*",
    methods: ["GET", "POST"],
  })
);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const rooms = new Map();

function generateRoomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomId() : code;
}

app.get("/health", (req, res) => {
  res.json({ status: "ok", activeRooms: rooms.size });
});

io.on("connection", (socket) => {
  let currentRoomId = null;

  socket.on("create_room", ({ hostName, settings }, callback) => {
    const cleanName = (hostName || "").trim() || "Host";
    const roomId = generateRoomId();
    const room = new Room(roomId, socket.id, cleanName, settings, io);
    rooms.set(roomId, room);

    currentRoomId = roomId;
    socket.join(roomId);

    if (callback) callback({ room: room.toJSON() });
  });

  socket.on("join_room", ({ roomId, playerName }, callback) => {
    const code = (roomId || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      if (callback) callback({ error: "Room not found" });
      return;
    }

    const cleanName = (playerName || "").trim() || "Player";
    const { player, error } = room.addPlayer(socket.id, cleanName);
    if (error) {
      if (callback) callback({ error });
      return;
    }

    currentRoomId = code;
    socket.join(code);

    io.to(code).emit("player_joined", {
      player: player.toJSON(),
      players: room.players.map((p) => p.toJSON()),
    });

    if (callback) {
      callback({
        room: room.toJSON(),
        gameState: room.game.getStateForPlayer(socket.id),
        strokes: room.strokes,
      });
    }
  });

  socket.on("join_public_room", ({ playerName }, callback) => {
    const openRoom = Array.from(rooms.values()).find(
      (r) => !r.settings.isPrivate && r.players.length < r.settings.maxPlayers
    );
    if (!openRoom) {
      if (callback) callback({ error: "No public rooms available. Create one!" });
      return;
    }
    const cleanName = (playerName || "").trim() || "Player";
    const { player, error } = openRoom.addPlayer(socket.id, cleanName);
    if (error) {
      if (callback) callback({ error });
      return;
    }

    currentRoomId = openRoom.id;
    socket.join(openRoom.id);

    io.to(openRoom.id).emit("player_joined", {
      player: player.toJSON(),
      players: openRoom.players.map((p) => p.toJSON()),
    });

    if (callback) {
      callback({
        room: openRoom.toJSON(),
        gameState: openRoom.game.getStateForPlayer(socket.id),
        strokes: openRoom.strokes,
      });
    }
  });

  socket.on("start_game", () => {
    const room = rooms.get(currentRoomId);
    if (!room) return;
    const player = room.getPlayer(socket.id);
    if (!player || !player.isHost) return;
    room.game.start();
  });

  socket.on("word_chosen", ({ word }) => {
    const room = rooms.get(currentRoomId);
    if (!room) return;
    room.game.selectWord(socket.id, word);
  });

  // Drawing events (Drawer-only guard)
  socket.on("draw_start", (data) => {
    const room = rooms.get(currentRoomId);
    if (!room || room.game.phase !== "DRAWING" || room.game.currentDrawer?.id !== socket.id) return;
    room.startStroke(data);
    socket.to(currentRoomId).emit("draw_start", data);
  });

  socket.on("draw_move", (data) => {
    const room = rooms.get(currentRoomId);
    if (!room || room.game.phase !== "DRAWING" || room.game.currentDrawer?.id !== socket.id) return;
    room.appendStrokePoint(data);
    socket.to(currentRoomId).emit("draw_move", data);
  });

  socket.on("draw_end", () => {
    const room = rooms.get(currentRoomId);
    if (!room || room.game.phase !== "DRAWING" || room.game.currentDrawer?.id !== socket.id) return;
    room.endStroke();
    socket.to(currentRoomId).emit("draw_end");
  });

  socket.on("canvas_clear", () => {
    const room = rooms.get(currentRoomId);
    if (!room || room.game.phase !== "DRAWING" || room.game.currentDrawer?.id !== socket.id) return;
    room.clearStrokes();
    io.to(currentRoomId).emit("canvas_clear");
  });

  socket.on("draw_undo", () => {
    const room = rooms.get(currentRoomId);
    if (!room || room.game.phase !== "DRAWING" || room.game.currentDrawer?.id !== socket.id) return;
    room.undoLastStroke();
    io.to(currentRoomId).emit("canvas_sync", { strokes: room.strokes });
  });

  // Chat & Guessing
  socket.on("guess", ({ text }) => {
    const room = rooms.get(currentRoomId);
    if (!room) return;
    const player = room.getPlayer(socket.id);
    if (!player) return;
    room.game.handleGuess(player, text);
  });

  socket.on("disconnect", () => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const removed = room.removePlayer(socket.id);
    if (room.players.length === 0) {
      room.game.clearTimer();
      rooms.delete(currentRoomId);
    } else if (removed) {
      io.to(currentRoomId).emit("player_left", {
        playerId: socket.id,
        players: room.players.map((p) => p.toJSON()),
      });
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Skribbl server running on port ${PORT}`);
});