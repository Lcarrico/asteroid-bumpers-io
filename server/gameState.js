function updateGameState(players, arenaSize, dotRadius, maxScore, io) {
  // Update player positions
  for (const id in players) {
    const player = players[id];
    player.x += player.vx;
    player.y += player.vy;

    // Handle wall collisions and scoring
    if (player.x < 0 || player.x > arenaSize.width || player.y < 0 || player.y > arenaSize.height) {
      // Respawn player
      player.x = Math.random() * arenaSize.width;
      player.y = Math.random() * arenaSize.height;
      player.vx = 0;
      player.vy = 0;

      // Award points to other players
      for (const otherId in players) {
        if (otherId !== id) {
          players[otherId].score += 1;
          if (players[otherId].score >= maxScore) {
            io.emit('gameOver', { winner: otherId });
            for (const resetId in players) {
              players[resetId].score = 0;
            }
          }
        }
      }
    }
  }

  // Handle collisions
  const playerIds = Object.keys(players);
  for (let i = 0; i < playerIds.length; i++) {
    for (let j = i + 1; j < playerIds.length; j++) {
      const p1 = players[playerIds[i]];
      const p2 = players[playerIds[j]];
      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < dotRadius * 2) {
        // Simple bounce logic
        const angle = Math.atan2(dy, dx);
        const force = 2;
        p1.vx += Math.cos(angle) * force;
        p1.vy += Math.sin(angle) * force;
        p2.vx -= Math.cos(angle) * force;
        p2.vy -= Math.sin(angle) * force;
      }
    }
  }
}

module.exports = { updateGameState };
