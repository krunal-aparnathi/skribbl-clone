export default function Leaderboard({ winner, leaderboard, onPlayAgain }) {
  const first = leaderboard[0];
  const second = leaderboard[1];
  const third = leaderboard[2];

  return (
    <div className="card leaderboard-card">
      <div className="trophy-header">
        <span className="trophy-icon">🏆</span>
        <h2>Final Match Results</h2>
        {winner && (
          <p className="winner-subtitle">
            Champion: <strong>{winner.name}</strong> with <strong>{winner.score} pts</strong>
          </p>
        )}
      </div>

      {/* Top 3 Visual Podium */}
      <div className="podium">
        {second && (
          <div className="podium-slot second">
            <div className="podium-name">{second.name}</div>
            <div className="podium-score">{second.score} pts</div>
            <div className="podium-block">2nd</div>
          </div>
        )}

        {first && (
          <div className="podium-slot first">
            <div className="crown">👑</div>
            <div className="podium-name">{first.name}</div>
            <div className="podium-score">{first.score} pts</div>
            <div className="podium-block">1st</div>
          </div>
        )}

        {third && (
          <div className="podium-slot third">
            <div className="podium-name">{third.name}</div>
            <div className="podium-score">{third.score} pts</div>
            <div className="podium-block">3rd</div>
          </div>
        )}
      </div>

      {/* Full Rankings */}
      <ol className="leaderboard-list">
        {leaderboard.map((p, index) => (
          <li
            key={p.id}
            className={`leaderboard-item ${index === 0 ? "champion-row" : ""}`}
          >
            <span>
              <strong>#{index + 1}</strong> {p.name}
            </span>
            <strong>{p.score} pts</strong>
          </li>
        ))}
      </ol>

      <button className="btn primary full-width" onClick={onPlayAgain}>
        Play Again / Back to Lobby
      </button>
    </div>
  );
}