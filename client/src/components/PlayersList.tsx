interface PlayersListProps {
  members: any[];
  currentTurn: any;
  currentUserIdentity: string;
}

export function PlayersList({ members, currentTurn, currentUserIdentity }: PlayersListProps) {
  const players = members.filter((m) => m.role?.tag === 'Player');
  const spectators = members.filter((m) => m.role?.tag === 'Spectator');

  return (
    <div className="players-list">
      <h3>Players</h3>
      {players.length === 0 ? (
        <p>Waiting for players...</p>
      ) : (
        players
          .sort((a, b) => (a.playerSlot ?? 0) - (b.playerSlot ?? 0))
          .map((player) => {
            const isCurrentTurn =
              currentTurn?.toHexString() === player.playerIdentity.toHexString();
            const isYou = player.playerIdentity.toHexString() === currentUserIdentity;
            const colorTag = player.color?.tag;

            return (
              <div
                key={player.memberId}
                className={`player-item ${isCurrentTurn ? 'current-turn' : ''}`}
              >
                <div className={`player-color ${colorTag === 'Red' ? 'red' : 'black'}`} />
                <div className="player-name">
                  {colorTag === 'Red' ? 'Red' : 'Black'}
                  {isYou && ' (You)'}
                </div>
              </div>
            );
          })
      )}

      {spectators.length > 0 && (
        <>
          <h3 style={{ marginTop: '20px' }}>Spectators</h3>
          {spectators.map((spectator) => {
            const isYou =
              spectator.playerIdentity.toHexString() === currentUserIdentity;

            return (
              <div key={spectator.memberId} className="player-item">
                <div className="spectator-badge">
                  👁️ {isYou && '(You)'}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
