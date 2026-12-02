import { useState } from "react";
import { socket } from "../socket";

export default function Lobby({ room, myId }) {
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.id === myId);
  const isHost = me?.isHost;

  const inviteUrl = `${window.location.origin}/?room=${room.id}`;

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartGame = () => {
    socket.emit("start_game");
  };

  return (
    <div className="card lobby-card">
      <div className="lobby-header">
        <div>
          <h2>Room Code: <span className="code-badge">{room.id}</span></h2>
          <p className="muted">
            {room.settings.rounds} Rounds • {room.settings.drawTime}s Draw Time •{" "}
            {room.settings.isPrivate ? "Private" : "Public"}
          </p>
        </div>
        <button className="btn secondary" onClick={copyInviteLink}>
          {copied ? "Link Copied!" : "Copy Invite Link"}
        </button>
      </div>

      <h3>Players ({room.players.length} / {room.settings.maxPlayers})</h3>
      <ul className="player-list">
        {room.players.map((p) => (
          <li key={p.id} className="player-item">
            <span>
              {p.name} {p.id === myId && "(You)"}
            </span>
            {p.isHost && <span className="host-badge">HOST</span>}
          </li>
        ))}
      </ul>

      {isHost ? (
        <button
          className="btn success full-width"
          disabled={room.players.length < 2}
          onClick={handleStartGame}
        >
          {room.players.length < 2
            ? "Waiting for at least 2 players..."
            : "Start Game"}
        </button>
      ) : (
        <p className="waiting-text">Waiting for host to start the game...</p>
      )}
    </div>
  );
}