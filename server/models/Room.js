import { Player } from "./Player.js";
import { Game } from "./Game.js";

export class Room {
  constructor(id, hostSocketId, hostName, customSettings = {}, io) {
    this.id = id;
    this.settings = {
      maxPlayers: Math.min(20, Math.max(2, Number(customSettings.maxPlayers) || 8)),
      rounds: Math.min(10, Math.max(2, Number(customSettings.rounds) || 3)),
      drawTime: Math.min(240, Math.max(15, Number(customSettings.drawTime) || 60)),
      wordCount: Math.min(5, Math.max(1, Number(customSettings.wordCount) || 3)),
      hints: Math.min(5, Math.max(0, Number(customSettings.hints ?? 2))),
      isPrivate: Boolean(customSettings.isPrivate),
    };

    this.players = [new Player(hostSocketId, hostName, true)];
    this.strokes = []; // Array of completed strokes for undo & sync
    this.currentStroke = null;
    this.game = new Game(this, io);
  }

  addPlayer(socketId, name) {
    if (this.players.length >= this.settings.maxPlayers) {
      return { error: "Room is full" };
    }
    const player = new Player(socketId, name, false);
    this.players.push(player);
    return { player };
  }

  removePlayer(socketId) {
    const index = this.players.findIndex((p) => p.id === socketId);
    if (index === -1) return null;

    const [removed] = this.players.splice(index, 1);

    // Reassign host if host left
    if (removed.isHost && this.players.length > 0) {
      this.players[0].isHost = true;
    }

    // Handle active game interruptions
    if (this.players.length < 2 && this.game.phase !== "LOBBY" && this.game.phase !== "GAME_OVER") {
      this.game.endGame();
    } else if (
      (this.game.phase === "CHOOSING_WORD" || this.game.phase === "DRAWING") &&
      this.game.currentDrawer?.id === socketId
    ) {
      this.game.drawerIndex -= 1;
      this.game.endRound("Drawer disconnected!");
    }

    return removed;
  }

  getPlayer(socketId) {
    return this.players.find((p) => p.id === socketId);
  }

  startStroke(strokeStart) {
    this.currentStroke = {
      color: strokeStart.color,
      size: strokeStart.size,
      points: [{ x: strokeStart.x, y: strokeStart.y }],
    };
  }

  appendStrokePoint(point) {
    if (this.currentStroke) {
      this.currentStroke.points.push({ x: point.x, y: point.y });
    }
  }

  endStroke() {
    if (this.currentStroke) {
      this.strokes.push(this.currentStroke);
      this.currentStroke = null;
    }
  }

  undoLastStroke() {
    this.strokes.pop();
  }

  clearStrokes() {
    this.strokes = [];
    this.currentStroke = null;
  }

  toJSON() {
    return {
      id: this.id,
      settings: this.settings,
      players: this.players.map((p) => p.toJSON()),
      phase: this.game.phase,
    };
  }
}