import { useState, useEffect } from "react";
import { socket } from "./socket";
import Home from "./components/Home";
import Lobby from "./components/Lobby";
import CanvasBoard from "./components/CanvasBoard";
import ChatBox from "./components/ChatBox";
import Leaderboard from "./components/Leaderboard";
import "./App.css";

export default function App() {
  const [room, setRoom] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [wordOptions, setWordOptions] = useState([]);
  const [roundEndInfo, setRoundEndInfo] = useState(null);
  const [gameOverData, setGameOverData] = useState(null);
  const [initialStrokes, setInitialStrokes] = useState([]);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    socket.on("player_joined", ({ player, players }) => {
      setRoom((prev) => (prev ? { ...prev, players } : prev));
      setMessages((prev) => [
        ...prev,
        { type: "system", text: `${player.name} joined the room.` },
      ]);
    });

    socket.on("player_left", ({ players }) => {
      setRoom((prev) => (prev ? { ...prev, players } : prev));
      setMessages((prev) => [
        ...prev,
        { type: "system", text: "A player left the room." },
      ]);
    });

    socket.on("round_start", ({ round, totalRounds, drawerId, drawerName, drawTime }) => {
      setRoundEndInfo(null);
      setGameOverData(null);
      setWordOptions([]);
      setInitialStrokes([]);
      setGameState({
        phase: "CHOOSING_WORD",
        round,
        totalRounds,
        drawerId,
        drawerName,
        word: "",
        timeLeft: drawTime,
      });
      setMessages((prev) => [
        ...prev,
        { type: "system", text: `Round ${round}/${totalRounds}: ${drawerName} is choosing a word!` },
      ]);
    });

    socket.on("word_options", ({ words }) => {
      setWordOptions(words);
    });

    socket.on("game_state", (state) => {
      setWordOptions([]);
      setGameState(state);
    });

    socket.on("timer_tick", ({ timeLeft, maskedWord }) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const isDrawer = prev.drawerId === socket.id;
        return {
          ...prev,
          timeLeft,
          word: isDrawer ? prev.word : maskedWord,
        };
      });
    });

    socket.on("guess_result", ({ playerName, points, players }) => {
      setRoom((prev) => (prev ? { ...prev, players } : prev));
      setMessages((prev) => [
        ...prev,
        { type: "correct", text: `${playerName} guessed the word! (+${points} pts)` },
      ]);
    });

    socket.on("chat_message", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on("round_end", ({ reason, word, players }) => {
      setRoom((prev) => (prev ? { ...prev, players } : prev));
      setRoundEndInfo({ reason, word });
      setGameState((prev) => (prev ? { ...prev, phase: "ROUND_END", word } : prev));
      setMessages((prev) => [
        ...prev,
        { type: "system", text: `${reason} The word was: ${word.toUpperCase()}` },
      ]);
    });

    socket.on("game_over", (data) => {
      setGameOverData(data);
      setGameState((prev) => (prev ? { ...prev, phase: "GAME_OVER" } : prev));
    });

    return () => {
      socket.off("player_joined");
      socket.off("player_left");
      socket.off("round_start");
      socket.off("word_options");
      socket.off("game_state");
      socket.off("timer_tick");
      socket.off("guess_result");
      socket.off("chat_message");
      socket.off("round_end");
      socket.off("game_over");
    };
  }, []);

  const handleRoomJoined = ({ room: joinedRoom, gameState: state, strokes }) => {
    setRoom(joinedRoom);
    setGameState(state);
    setInitialStrokes(strokes || []);
    setMessages([{ type: "system", text: `Welcome to room ${joinedRoom.id}!` }]);
  };

  const handlePickWord = (word) => {
    socket.emit("word_chosen", { word });
    setWordOptions([]);
  };

  if (!room) {
    return <Home onRoomJoined={handleRoomJoined} />;
  }

  if (gameOverData) {
    return (
      <Leaderboard
        winner={gameOverData.winner}
        leaderboard={gameOverData.leaderboard}
        onPlayAgain={() => {
          setRoom(null);
          setGameOverData(null);
          setGameState(null);
        }}
      />
    );
  }

  if (!gameState || gameState.phase === "LOBBY") {
    return <Lobby room={room} myId={socket.id} />;
  }

  const isDrawer = gameState.drawerId === socket.id;
  const me = room.players.find((p) => p.id === socket.id);

  return (
    <div className="game-layout">
      {/* Top Status Bar */}
      <header className="game-header">
        <div className="round-info">
          Round {gameState.round} / {gameState.totalRounds}
        </div>
        <div className="word-display">
          {gameState.phase === "CHOOSING_WORD" ? (
            <span>{isDrawer ? "Choose a word!" : `${gameState.drawerName} is choosing...`}</span>
          ) : (
            <span className="masked-word">{gameState.word}</span>
          )}
        </div>
        <div className="timer-badge">{gameState.timeLeft}s</div>
      </header>

      <div className="game-main">
        {/* Left Sidebar: Live Scoreboard */}
        <aside className="sidebar-players">
          <h4>Players</h4>
          {[...room.players]
            .sort((a, b) => b.score - a.score)
            .map((p) => (
              <div
                key={p.id}
                className={`score-row ${p.hasGuessed ? "guessed" : ""} ${
                  p.id === gameState.drawerId ? "drawing" : ""
                }`}
              >
                <span>
                  {p.name} {p.id === gameState.drawerId && "✏️"}
                </span>
                <strong>{p.score}</strong>
              </div>
            ))}
        </aside>

        {/* Center: Canvas + Word Choice / Round End Overlays */}
        <section className="canvas-section">
          {isDrawer && wordOptions.length > 0 && (
            <div className="overlay-box">
              <h3>Pick a word to draw:</h3>
              <div className="word-choices">
                {wordOptions.map((w) => (
                  <button
                    key={w}
                    className="btn primary"
                    onClick={() => handlePickWord(w)}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {roundEndInfo && (
            <div className="overlay-box">
              <h3>{roundEndInfo.reason}</h3>
              <p>
                The word was: <strong>{roundEndInfo.word.toUpperCase()}</strong>
              </p>
            </div>
          )}

          <CanvasBoard isDrawer={isDrawer} initialStrokes={initialStrokes} />
        </section>

        {/* Right Sidebar: Guesses & Chat */}
        <aside className="sidebar-chat">
          <ChatBox
            messages={messages}
            isDrawer={isDrawer}
            hasGuessed={Boolean(me?.hasGuessed)}
          />
        </aside>
      </div>
    </div>
  );
}