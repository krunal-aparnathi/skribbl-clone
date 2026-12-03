# skribbl.io Clone — Real-Time Multiplayer Drawing & Guessing Game

A real-time multiplayer Pictionary-style web application built with **React (Vite)**, **Node.js**, **Express**, **Socket.IO**, and **HTML5 Canvas**, designed with an Object-Oriented Programming (OOP) architecture on the backend.

## Live Demo

- **Frontend (Vercel):** https://skribbl-clone-client.vercel.app
- **Backend Health Check (Render):** https://skribbl-clone-server-b69c.onrender.com/health

> **Note on Cold Starts:** The WebSocket backend is hosted on Render's free tier and spins down after 15 minutes of inactivity. Please allow **~45–60 seconds** for the initial connection to wake up when creating or joining the first room. To test multiplayer right away, open the frontend link in two separate browser tabs.

---

## Features

- **Custom & Public Rooms:** Create configurable rooms (2–20 players, 2–10 rounds, 15–240s draw time, 1–5 word choices, 0–5 hints, public/private toggle) or join via 6-character room code, shareable invite link (`?room=CODE`), or Quick Play matchmaking.
- **Real-Time HTML5 Canvas:** Smooth mouse and touch drawing synchronized across all room clients using normalized `[0, 1]` coordinates so strokes scale accurately across different screen sizes.
- **Interactive Drawing Toolbar:** 11-color palette, visual stroke thickness previews (Fine, Medium, Bold), dedicated Pen/Eraser toggle (preserving active pen color), stroke-level **Undo**, and **Clear Canvas**.
- **Turn-Based Game Loop & Scoring:** Automated phase state machine (`LOBBY` -> `CHOOSING_WORD` -> `DRAWING` -> `ROUND_END` -> `GAME_OVER`) with progressive letter hints, speed-based guesser points, drawer bonus points, and anti-cheat chat filtering so players who already guessed cannot leak the secret word.
- **Live & Final Leaderboards:** Real-time sidebar scoreboard and a Top-3 podium winner announcement at the end of the match.

---

## Tech Stack

- **Frontend:** React, Vite, Socket.IO Client, HTML5 Canvas API, CSS3
- **Backend:** Node.js, Express, Socket.IO
- **Deployment:** Vercel (Frontend) & Render (WebSocket Backend)

---

## Architecture Overview

### Backend (`server/`) — OOP Design

- `server/models/Room.js` (`Room` class): Manages room settings, connected `Player` instances, automatic host reassignment on disconnect, and stroke history (`strokes[]`) for Undo and late-join canvas synchronization.
- `server/models/Game.js` (`Game` class): Encapsulates turn rotation, countdown timers, secret word selection, masked hint generation, guess validation, and speed-based scoring.
- `server/models/Player.js` (`Player` class): Tracks each connected client's state (`id`, `name`, `score`, `isHost`, `hasGuessed`).
- `server/index.js`: Wraps Express in a Node `http.Server` to serve HTTP health checks alongside Socket.IO WebSocket upgrade handshakes with environment-driven CORS (`CLIENT_URL`).

### Frontend (`client/`)

- `client/src/components/CanvasBoard.jsx`: Handles pointer events, normalized `[0, 1]` coordinate mapping, stroke replay, and Socket.IO drawing events.
- `client/src/components/Home.jsx` & `Lobby.jsx`: Room creation, invite link generation, and host-controlled match start.
- `client/src/components/ChatBox.jsx` & `Leaderboard.jsx`: Real-time guessing feed and Top-3 podium winner display.

---

## Project Structure

    skribbl-clone/
    ├── client/
    │   ├── public/
    │   ├── src/
    │   │   ├── components/
    │   │   │   ├── CanvasBoard.jsx
    │   │   │   ├── ChatBox.jsx
    │   │   │   ├── Home.jsx
    │   │   │   ├── Leaderboard.jsx
    │   │   │   └── Lobby.jsx
    │   │   ├── App.css
    │   │   ├── App.jsx
    │   │   ├── main.jsx
    │   │   └── socket.js
    │   ├── index.html
    │   ├── package.json
    │   └── vercel.json
    ├── server/
    │   ├── data/
    │   │   └── words.js
    │   ├── models/
    │   │   ├── Game.js
    │   │   ├── Player.js
    │   │   └── Room.js
    │   ├── index.js
    │   └── package.json
    ├── .gitignore
    └── README.md

---

## Local Setup & Installation

### Prerequisites

- Node.js (v18 or higher) and npm

### 1. Clone the Repository

    git clone https://github.com/krunal-aparnathi/skribbl-clone.git
    cd skribbl-clone

### 2. Start the Backend Server

    cd server
    npm install
    npm start

The backend server runs on `http://localhost:5000`.

### 3. Start the Frontend Client

Open a second terminal window:

    cd client
    npm install

Create a `client/.env` file with:

    VITE_SERVER_URL=http://localhost:5000

Start the Vite development server:

    npm run dev

Open `http://localhost:5173` in two browser tabs to test multiplayer locally.

---

## Environment Variables

### Backend (`server/`)

- `PORT`: Server port (defaults to `5000`, automatically assigned by Render in production)
- `CLIENT_URL`: Allowed frontend origin for CORS (e.g., `https://skribbl-clone-client.vercel.app`)

### Frontend (`client/`)

- `VITE_SERVER_URL`: URL of the deployed Socket.IO backend (e.g., `https://skribbl-clone-server-b69c.onrender.com`)