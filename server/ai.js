const Matter = require('matter-js');

class AIManager {
  constructor(world, arenaSize) {
    this.world = world;
    this.arenaSize = arenaSize;
    this.ais = {}; // Store AI entities
  }

  // Function to generate a polygon shape for the AI
  generatePolygonShape(radius = 20, segments = 12) {
    const shape = [];
    for (let i = 0; i < segments; i++) {
      const angle = (Math.PI * 2 * i) / segments;
      const noise = 0.8 + Math.random() * 0.4;
      const x = Math.cos(angle) * radius * noise;
      const y = Math.sin(angle) * radius * noise;
      shape.push([x, y]);
    }
    return { outer: shape }; // Only return the outer shape, no holes
  }

  // Function to spawn a new AI
  spawnAI(id, sectorBounds) {
    const dotRadius = 30; // AI size
    const pastelGrey = '#B0B0B0'; // Pastel grey color

    const aiBody = Matter.Bodies.circle(
      Math.random() * (sectorBounds.xMax - sectorBounds.xMin) + sectorBounds.xMin,
      Math.random() * (sectorBounds.yMax - sectorBounds.yMin) + sectorBounds.yMin,
      dotRadius,
      {
        restitution: 0.9,
        friction: 0.01,
        frictionAir: 0.02,
        inertia: Infinity,
        isStatic: false, // AI can move
      }
    );

    Matter.World.add(this.world, aiBody);

    this.ais[id] = {
      body: aiBody,
      score: 0,
      name: `AI_${id}`, // Assign a name to the AI
      color: pastelGrey,
      shades: ['#D3D3D3', '#A9A9A9'], // Light and dark grey shades
      shape: this.generatePolygonShape(),
      lastTouchedBy: null,
      justRespawned: false,
      sectorBounds, // Store the sector bounds for this AI
      shockwaveCooldown: 0, // Cooldown timer for the shockwave
    };

    return this.ais[id];
  }

  // Function to update AI movement to avoid gas giants while following the player
  updateAIMovement(players, gasGiants, io) {
    Object.values(this.ais).forEach((ai) => {
      const aiBody = ai.body;
      const { sectorBounds } = ai;

      // Decrease the shockwave cooldown
      if (ai.shockwaveCooldown > 0) {
        ai.shockwaveCooldown -= 1;
      }

      // Find the nearest player
      let nearestPlayer = null;
      let nearestPlayerDistance = Infinity;
      Object.values(players).forEach((player) => {
        const dx = player.body.position.x - aiBody.position.x;
        const dy = player.body.position.y - aiBody.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < nearestPlayerDistance) {
          nearestPlayer = player;
          nearestPlayerDistance = distance;
        }

        // Update the lastTouchedBy field if the player is close enough
        if (distance < 50) { // Example threshold for "touching"
          ai.lastTouchedBy = player.body.id;
        }
      });

      // Determine AI mode: "chase" or "wander"
      const isChasing = nearestPlayer && nearestPlayerDistance < 1000; // Chase if a player is within 1000 units
      let movementVector = { x: 0, y: 0 };

      if (isChasing) {
        // Chase mode: move toward the nearest player
        const playerVector = {
          x: nearestPlayer.body.position.x - aiBody.position.x,
          y: nearestPlayer.body.position.y - aiBody.position.y,
        };
        const playerDistance = Math.sqrt(playerVector.x ** 2 + playerVector.y ** 2);
        movementVector = {
          x: playerVector.x / playerDistance,
          y: playerVector.y / playerDistance,
        };

        // Use shockwave if near the player and cooldown is 0
        if (nearestPlayerDistance < 150 && ai.shockwaveCooldown <= 0) {
          io.emit('shockwave', {
            x: aiBody.position.x,
            y: aiBody.position.y,
            color: ai.color,
          });

          // Apply force to nearby players
          Object.values(players).forEach((player) => {
            const dx = player.body.position.x - aiBody.position.x;
            const dy = player.body.position.y - aiBody.position.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance > 0 && distance <= 150) {
              const pushForce = {
                x: (dx / distance) * 0.15, // Push strength
                y: (dy / distance) * 0.15,
              };
              Matter.Body.applyForce(player.body, player.body.position, pushForce);
            }
          });

          // Reset the shockwave cooldown
          ai.shockwaveCooldown = 300; // Cooldown duration (e.g., 5 seconds)
        }
      } else {
        // Wander mode: circle around the center of the sector
        const sectorCenter = {
          x: (sectorBounds.xMin + sectorBounds.xMax) / 2,
          y: (sectorBounds.yMin + sectorBounds.yMax) / 2,
        };
        const dx = aiBody.position.x - sectorCenter.x;
        const dy = aiBody.position.y - sectorCenter.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // Calculate a tangential vector to make the AI circle around the center
        const tangentVector = {
          x: -dy / distance,
          y: dx / distance,
        };

        // Add a weight to pull the AI back into its sector if it is outside
        let sectorPull = { x: 0, y: 0 };
        if (
          aiBody.position.x < sectorBounds.xMin ||
          aiBody.position.x > sectorBounds.xMax ||
          aiBody.position.y < sectorBounds.yMin ||
          aiBody.position.y > sectorBounds.yMax
        ) {
          sectorPull = {
            x: (sectorCenter.x - aiBody.position.x) * 0.005, // Weighted pull toward the center
            y: (sectorCenter.y - aiBody.position.y) * 0.005,
          };
        }

        movementVector = {
          x: tangentVector.x + sectorPull.x,
          y: tangentVector.y + sectorPull.y,
        };
      }

      // Strongly avoid gas giants
      let avoidanceVector = { x: 0, y: 0 };
      gasGiants.forEach((giant) => {
        const dx = giant.position.x - aiBody.position.x;
        const dy = giant.position.y - aiBody.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 300) { // Avoid gas giants within a larger radius
          const avoidFactor = 10 / (distance * distance); // Much stronger avoidance when closer
          avoidanceVector.x -= dx * avoidFactor;
          avoidanceVector.y -= dy * avoidFactor;
        }
      });

      // Combine the movement vector with the avoidance vector
      const combinedVector = {
        x: movementVector.x + avoidanceVector.x,
        y: movementVector.y + avoidanceVector.y,
      };
      const combinedMagnitude = Math.sqrt(combinedVector.x ** 2 + combinedVector.y ** 2);
      if (combinedMagnitude > 0) {
        const combinedForce = {
          x: (combinedVector.x / combinedMagnitude) * 0.0005,
          y: (combinedVector.y / combinedMagnitude) * 0.0005,
        };

        // Apply the combined force to the AI
        Matter.Body.applyForce(aiBody, aiBody.position, combinedForce);
      }
    });
  }

  // Function to handle AI death and respawn
  handleAIDeath(aiId) {
    const ai = this.ais[aiId];
    if (ai) {
      // Emit AI death event (optional, if needed for client-side effects)
      console.log(`AI ${aiId} died and is respawning.`);

      // Respawn the AI at a random position within its sector
      const { sectorBounds } = ai;
      Matter.Body.setPosition(ai.body, {
        x: Math.random() * (sectorBounds.xMax - sectorBounds.xMin) + sectorBounds.xMin,
        y: Math.random() * (sectorBounds.yMax - sectorBounds.yMin) + sectorBounds.yMin,
      });
      Matter.Body.setVelocity(ai.body, { x: 0, y: 0 });

      // Mark the AI as just respawned
      ai.justRespawned = true;

      // Reset the lastTouchedBy property
      ai.lastTouchedBy = null;
    }
  }

  // Function to reset the respawn flag for all AIs
  resetRespawnFlags() {
    Object.values(this.ais).forEach((ai) => {
      ai.justRespawned = false;
    });
  }

  // Function to get all AI entities as player-like data
  getAIAsPlayers() {
    return Object.fromEntries(
      Object.entries(this.ais).map(([id, ai]) => [
        id,
        {
          x: ai.body.position.x,
          y: ai.body.position.y,
          score: ai.score,
          name: ai.name,
          color: ai.color,
          shades: ai.shades,
          rotation: ai.body.angle,
          shape: ai.shape,
          justRespawned: ai.justRespawned,
        },
      ])
    );
  }
}

module.exports = AIManager;
