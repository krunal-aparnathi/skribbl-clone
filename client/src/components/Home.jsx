import { useState, useEffect } from "react";
import { socket } from "../socket";

export default function Home({ onRoomJoined }) {
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Room settings (Host configurable)
  const [settings, setSettings] = useState({
    maxPlayers: 8,
    rounds: 3,
    drawTime: 60,
    wordCount: 3,
    hints: 2,
    isPrivate: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get("room");
    if (codeFromUrl) {
      setRoomCode(codeFromUrl.toUpperCase());
    }
  }, []);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!playerName.trim()) return setError("Please enter your name");
    setError("");
    setLoading(true);

    socket.emit("create_room", { hostName: playerName, settings }, (res) => {
      setLoading(false);
      if (res?.error) return setError(res.error);
      onRoomJoined({ room: res.room, gameState: null, strokes: [] });
    });
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!playerName.trim()) return setError("Please enter your name");
    if (!roomCode.trim()) return setError("Please enter a room code");
    setError("");
    setLoading(true);

    socket.emit("join_room", { roomId: roomCode, playerName }, (res) => {
      setLoading(false);
      if (res?.error) return setError(res.error);
      onRoomJoined(res);
    });
  };

  const handleJoinPublic = () => {
    if (!playerName.trim()) return setError("Please enter your name");
    setError("");
    setLoading(true);

    socket.emit("join_public_room", { playerName }, (res) => {
      setLoading(false);
      if (res?.error) return setError(res.error);
      onRoomJoined(res);
    });
  };

  return (
    <div className="home-container">
      <h1>skribbl.io Clone</h1>
      <p className="subtitle">Real-time Multiplayer Drawing & Guessing</p>

      {error && <div className="error-banner">{error}</div>}

      <div className="card name-card">
        <label>Your Display Name</label>
        <input
          type="text"
          placeholder="Enter your name..."
          value={playerName}
          maxLength={20}
          onChange={(e) => setPlayerName(e.target.value)}
        />
      </div>

      <div className="home-grid">
        {/* Join Existing Room */}
        <div className="card">
          <h2>Join a Room</h2>
          <form onSubmit={handleJoin}>
            <label>Room Code</label>
            <input
              type="text"
              placeholder="e.g. A7K9P2"
              value={roomCode}
              maxLength={6}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            />
            <button type="submit" className="btn primary" disabled={loading}>
              Join Private / Code Room
            </button>
          </form>
          <div className="divider">OR</div>
          <button
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={handleJoinPublic}
          >
            Quick Play (Join Public Room)
          </button>
        </div>

        {/* Create New Room */}
        <div className="card">
          <h2>Create a Room</h2>
          <form onSubmit={handleCreate}>
            <div className="settings-grid">
              <div>
                <label>Max Players (2–20)</label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={settings.maxPlayers}
                  onChange={(e) => setSettings({ ...settings, maxPlayers: e.target.value })}
                />
              </div>
              <div>
                <label>Rounds (2–10)</label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={settings.rounds}
                  onChange={(e) => setSettings({ ...settings, rounds: e.target.value })}
                />
              </div>
              <div>
                <label>Draw Time (15–240s)</label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={settings.drawTime}
                  onChange={(e) => setSettings({ ...settings, drawTime: e.target.value })}
                />
              </div>
              <div>
                <label>Word Choices (1–5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={settings.wordCount}
                  onChange={(e) => setSettings({ ...settings, wordCount: e.target.value })}
                />
              </div>
              <div>
                <label>Hints (0–5)</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={settings.hints}
                  onChange={(e) => setSettings({ ...settings, hints: e.target.value })}
                />
              </div>
              <div className="checkbox-row">
                <input
                  id="privateRoom"
                  type="checkbox"
                  checked={settings.isPrivate}
                  onChange={(e) => setSettings({ ...settings, isPrivate: e.target.checked })}
                />
                <label htmlFor="privateRoom">Private Room</label>
              </div>
            </div>

            <button type="submit" className="btn success" disabled={loading}>
              Create Room
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}