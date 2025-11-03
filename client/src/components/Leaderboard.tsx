import { useState } from 'react';

interface LeaderboardProps {
  playerStats: any[];
  currentUserIdentity: string;
}

type SortField = 'wins' | 'totalGames' | 'winRate' | 'captures';
type SortDirection = 'asc' | 'desc';

export function Leaderboard({ playerStats, currentUserIdentity }: LeaderboardProps) {
  const [sortField, setSortField] = useState<SortField>('wins');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showOnlyActive, setShowOnlyActive] = useState(true);

  const calculateWinRate = (stats: any) => {
    if (stats.totalGames === 0) return 0;
    return (stats.wins / stats.totalGames) * 100;
  };

  const calculateAverageCaptures = (stats: any) => {
    if (stats.totalGames === 0) return 0;
    return stats.totalCaptures / stats.totalGames;
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Toggle direction if clicking same field
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // Default to descending for new field
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const getSortValue = (stats: any, field: SortField) => {
    switch (field) {
      case 'wins':
        return stats.wins;
      case 'totalGames':
        return stats.totalGames;
      case 'winRate':
        return calculateWinRate(stats);
      case 'captures':
        return stats.totalCaptures;
      default:
        return 0;
    }
  };

  // Filter stats
  const filteredStats = showOnlyActive
    ? playerStats.filter((s) => s.totalGames > 0)
    : playerStats;

  // Sort stats
  const sortedStats = [...filteredStats].sort((a, b) => {
    const aValue = getSortValue(a, sortField);
    const bValue = getSortValue(b, sortField);

    if (sortDirection === 'asc') {
      return aValue - bValue;
    } else {
      return bValue - aValue;
    }
  });

  const formatDate = (timestamp: any) => {
    const date = new Date(timestamp.MicrosecondsSinceUnixEpoch / 1000);
    return date.toLocaleDateString();
  };

  const SortIndicator = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return <span className="sort-indicator">{sortDirection === 'asc' ? '▲' : '▼'}</span>;
  };

  if (playerStats.length === 0) {
    return (
      <div className="leaderboard">
        <h2>Leaderboard</h2>
        <p className="no-stats">No player statistics yet. Play some games to appear on the leaderboard!</p>
      </div>
    );
  }

  return (
    <div className="leaderboard">
      <div className="leaderboard-header">
        <h2>🏆 Leaderboard</h2>
        <div className="leaderboard-filter">
          <label>
            <input
              type="checkbox"
              checked={showOnlyActive}
              onChange={(e) => setShowOnlyActive(e.target.checked)}
            />
            <span>Active players only</span>
          </label>
        </div>
      </div>

      <div className="leaderboard-stats">
        <div className="stat-card">
          <div className="stat-value">{sortedStats.length}</div>
          <div className="stat-label">Total Players</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {sortedStats.reduce((sum, s) => sum + s.totalGames, 0)}
          </div>
          <div className="stat-label">Games Played</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {sortedStats.reduce((sum, s) => sum + s.totalCaptures, 0)}
          </div>
          <div className="stat-label">Total Captures</div>
        </div>
      </div>

      <div className="leaderboard-table-container">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th className="rank-col">Rank</th>
              <th className="player-col">Player</th>
              <th
                className="sortable"
                onClick={() => handleSort('wins')}
              >
                Wins <SortIndicator field="wins" />
              </th>
              <th
                className="sortable"
                onClick={() => handleSort('totalGames')}
              >
                Games <SortIndicator field="totalGames" />
              </th>
              <th
                className="sortable"
                onClick={() => handleSort('winRate')}
              >
                Win Rate <SortIndicator field="winRate" />
              </th>
              <th
                className="sortable"
                onClick={() => handleSort('captures')}
              >
                Captures <SortIndicator field="captures" />
              </th>
              <th className="last-played-col">Last Played</th>
            </tr>
          </thead>
          <tbody>
            {sortedStats.map((stats, index) => {
              const isCurrentUser = stats.playerId.toHexString() === currentUserIdentity;
              const winRate = calculateWinRate(stats);
              const avgCaptures = calculateAverageCaptures(stats);

              return (
                <tr
                  key={stats.playerId.toHexString()}
                  className={isCurrentUser ? 'current-user' : ''}
                >
                  <td className="rank-col">
                    {index === 0 && <span className="rank-medal">🥇</span>}
                    {index === 1 && <span className="rank-medal">🥈</span>}
                    {index === 2 && <span className="rank-medal">🥉</span>}
                    {index > 2 && <span>#{index + 1}</span>}
                  </td>
                  <td className="player-col">
                    <div className="player-name">
                      {isCurrentUser && <span className="you-badge">You</span>}
                      <span className="player-id">
                        {stats.playerId.toHexString().substring(0, 8)}...
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="stat-highlight">{stats.wins}</span>
                    <span className="stat-secondary"> / {stats.losses}L</span>
                  </td>
                  <td>{stats.totalGames}</td>
                  <td>
                    <div className="win-rate">
                      <span className={`win-rate-value ${winRate >= 50 ? 'high' : ''}`}>
                        {winRate.toFixed(1)}%
                      </span>
                      <div className="win-rate-bar">
                        <div
                          className="win-rate-fill"
                          style={{ width: `${winRate}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="captures-stat">
                      <span>{stats.totalCaptures}</span>
                      <span className="stat-secondary"> ({avgCaptures.toFixed(1)}/game)</span>
                    </div>
                  </td>
                  <td className="last-played-col">
                    {formatDate(stats.lastPlayed)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
