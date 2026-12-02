import { getRandomWords } from "../data/words.js";

export class Game {
  constructor(room, io) {
    this.room = room;
    this.io = io;

    this.phase = "LOBBY"; // LOBBY | CHOOSING_WORD | DRAWING | ROUND_END | GAME_OVER
    this.currentRound = 0;
    this.drawerIndex = -1;
    this.currentWord = "";
    this.wordOptions = [];
    this.revealedIndices = new Set();
    this.usedWords = new Set();

    this.timeLeft = 0;
    this.timer = null;
  }

  get currentDrawer() {
    return this.room.players[this.drawerIndex] || null;
  }

  start() {
    if (this.room.players.length < 2) return false;
    this.currentRound = 1;
    this.drawerIndex = -1;
    this.usedWords.clear();
    this.room.players.forEach((p) => {
      p.score = 0;
      p.resetRoundState();
    });
    this.nextTurn();
    return true;
  }

  nextTurn() {
    this.clearTimer();
    this.room.clearStrokes();
    this.room.players.forEach((p) => p.resetRoundState());
    this.revealedIndices.clear();
    this.currentWord = "";

    this.drawerIndex += 1;
    if (this.drawerIndex >= this.room.players.length) {
      this.drawerIndex = 0;
      this.currentRound += 1;
    }

    if (this.currentRound > this.room.settings.rounds) {
      this.endGame();
      return;
    }

    this.phase = "CHOOSING_WORD";
    const drawer = this.currentDrawer;
    this.wordOptions = getRandomWords(this.room.settings.wordCount, this.usedWords);

    // Broadcast turn start to room (without leaking wordOptions to guessers)
    this.io.to(this.room.id).emit("round_start", {
      round: this.currentRound,
      totalRounds: this.room.settings.rounds,
      drawerId: drawer.id,
      drawerName: drawer.name,
      drawTime: this.room.settings.drawTime,
    });

    // Send word choices ONLY to the drawer
    this.io.to(drawer.id).emit("word_options", {
      words: this.wordOptions,
    });

    // Auto-pick first word if drawer takes more than 15 seconds
    this.timer = setTimeout(() => {
      if (this.phase === "CHOOSING_WORD" && this.wordOptions.length > 0) {
        this.selectWord(drawer.id, this.wordOptions[0]);
      }
    }, 15000);
  }

  selectWord(playerId, word) {
    if (this.phase !== "CHOOSING_WORD") return;
    if (!this.currentDrawer || this.currentDrawer.id !== playerId) return;
    if (!this.wordOptions.includes(word)) return;

    this.clearTimer();
    this.currentWord = word.toLowerCase();
    this.usedWords.add(this.currentWord);
    this.phase = "DRAWING";
    this.timeLeft = this.room.settings.drawTime;

    // Tell drawer the exact word
    this.io.to(playerId).emit("game_state", this.getStateForPlayer(playerId));

    // Tell everyone else the masked blanks
    this.room.players.forEach((p) => {
      if (p.id !== playerId) {
        this.io.to(p.id).emit("game_state", this.getStateForPlayer(p.id));
      }
    });

    this.startCountdown();
  }

  startCountdown() {
    const totalTime = this.room.settings.drawTime;
    const maxHints = this.room.settings.hints;

    this.timer = setInterval(() => {
      this.timeLeft -= 1;

      // Reveal progressive hints at 50% and 25% remaining time
      if (
        maxHints > 0 &&
        this.currentWord.length > 2 &&
        (this.timeLeft === Math.floor(totalTime * 0.5) ||
          this.timeLeft === Math.floor(totalTime * 0.25))
      ) {
        this.revealOneHint();
      }

      this.io.to(this.room.id).emit("timer_tick", {
        timeLeft: this.timeLeft,
        maskedWord: this.getMaskedWord(),
      });

      if (this.timeLeft <= 0) {
        this.endRound("Time's up!");
      }
    }, 1000);
  }

  revealOneHint() {
    if (this.revealedIndices.size >= this.room.settings.hints) return;
    if (this.revealedIndices.size >= Math.floor(this.currentWord.length / 2)) return;

    const unrevealed = [];
    for (let i = 0; i < this.currentWord.length; i++) {
      if (this.currentWord[i] !== " " && !this.revealedIndices.has(i)) {
        unrevealed.push(i);
      }
    }
    if (unrevealed.length > 0) {
      const randomIdx = unrevealed[Math.floor(Math.random() * unrevealed.length)];
      this.revealedIndices.add(randomIdx);
    }
  }

  getMaskedWord() {
    return this.currentWord
      .split("")
      .map((char, idx) => {
        if (char === " ") return " ";
        return this.revealedIndices.has(idx) ? char : "_";
      })
      .join(" ");
  }

  handleGuess(player, rawText) {
    const guess = rawText.trim().toLowerCase();
    if (!guess) return;

    // During active drawing, check if guess matches the secret word
    if (this.phase === "DRAWING" && player.id !== this.currentDrawer?.id) {
      if (player.hasGuessed) {
        // Already guessed: prevent leaking the word in chat
        if (guess === this.currentWord) return;
        this.io.to(this.room.id).emit("chat_message", {
          playerId: player.id,
          playerName: player.name,
          text: rawText.trim(),
          type: "guessed_chat",
        });
        return;
      }

      if (guess === this.currentWord) {
        player.hasGuessed = true;

        // Speed-based points: 100 base + up to 300 time bonus
        const ratio = Math.max(0, this.timeLeft / this.room.settings.drawTime);
        const pointsEarned = Math.round(100 + ratio * 300);
        player.score += pointsEarned;

        // Drawer also earns points when players guess
        if (this.currentDrawer) {
          this.currentDrawer.score += 50;
        }

        this.io.to(this.room.id).emit("guess_result", {
          correct: true,
          playerId: player.id,
          playerName: player.name,
          points: pointsEarned,
          players: this.room.players.map((p) => p.toJSON()),
        });

        // End round early if all non-drawers have guessed
        const guessers = this.room.players.filter((p) => p.id !== this.currentDrawer?.id);
        if (guessers.length > 0 && guessers.every((p) => p.hasGuessed)) {
          this.endRound("Everyone guessed the word!");
        }
        return;
      }
    }

    // Normal chat message (if not exact word match)
    if (guess !== this.currentWord) {
      this.io.to(this.room.id).emit("chat_message", {
        playerId: player.id,
        playerName: player.name,
        text: rawText.trim(),
        type: "chat",
      });
    }
  }

  endRound(reason = "Round over") {
    this.clearTimer();
    this.phase = "ROUND_END";

    this.io.to(this.room.id).emit("round_end", {
      reason,
      word: this.currentWord,
      players: this.room.players.map((p) => p.toJSON()),
    });

    // Move to next turn after 4 seconds
    this.timer = setTimeout(() => {
      this.nextTurn();
    }, 4000);
  }

  endGame() {
    this.clearTimer();
    this.phase = "GAME_OVER";

    const leaderboard = [...this.room.players]
      .map((p) => p.toJSON())
      .sort((a, b) => b.score - a.score);

    this.io.to(this.room.id).emit("game_over", {
      winner: leaderboard[0] || null,
      leaderboard,
    });
  }

  getStateForPlayer(playerId) {
    const isDrawer = this.currentDrawer?.id === playerId;
    return {
      phase: this.phase,
      round: this.currentRound,
      totalRounds: this.room.settings.rounds,
      drawerId: this.currentDrawer?.id || null,
      drawerName: this.currentDrawer?.name || "",
      word: isDrawer || this.phase === "ROUND_END" ? this.currentWord : this.getMaskedWord(),
      timeLeft: this.timeLeft,
    };
  }

  clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}