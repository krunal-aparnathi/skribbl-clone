export default function Leaderboard({ winner, leaderboard, onPlayAgain }) {
  return (
    <div className="card leaderboard-card">
      <h2>Game Over!</h2>
      {winner && (
        <div className="winner-banner">
          Winner: <strong>{winner.name}</strong> ({winner.score} pts)
        </div>
      )}

      <ol className="leaderboard-list">
        {leaderboard.map((p, index) => (
          <li key={p.id} className="leaderboard-item">
            <span>
              #{index + 1} {p.name}
            </span>
            <strong>{p.score} pts</strong>
          </li>
        ))}
      </ol>

      <button className="btn primary full-width" onClick={onPlayAgain}>
        Back to Home
      </button>
    </div>
  );
}