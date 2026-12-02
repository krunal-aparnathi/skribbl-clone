import { useState, useEffect, useRef } from "react";
import { socket } from "../socket";

export default function ChatBox({ messages, isDrawer, hasGuessed }) {
  const [text, setText] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    socket.emit("guess", { text });
    setText("");
  };

  return (
    <div className="chat-panel">
      <div className="chat-messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={`chat-line ${msg.type || "chat"}`}>
            {msg.type === "system" || msg.type === "correct" ? (
              <span>{msg.text}</span>
            ) : (
              <>
                <strong>{msg.playerName}: </strong>
                <span>{msg.text}</span>
              </>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="chat-form">
        <input
          type="text"
          placeholder={
            isDrawer
              ? "You are drawing..."
              : hasGuessed
              ? "You guessed it! Chat here..."
              : "Type your guess here..."
          }
          disabled={isDrawer}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn primary" disabled={isDrawer}>
          Send
        </button>
      </form>
    </div>
  );
}