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
  spawnAI(id) {
    const dotRadius = 30; // AI size
    const pastelGrey = '#B0B0B0'; // Pastel grey color

    const aiBody = Matter.Bodies.circle(
      Math.random() * this.arenaSize.width,
      Math.random() * this.arenaSize.height,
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
    };

    return this.ais[id];
  }

  // Function to update AI movement to prioritize ramming players into the nearest gas giant while avoiding walls and gas giants
  updateAIMovement(players, gasGiants, io) {
    Object.values(this.ais).forEach((ai) => {
      const aiBody = ai.body;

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
      });

      // Find the nearest gas giant
      let nearestGasGiant = null;
      let nearestGasGiantDistance = Infinity;
      gasGiants.forEach((giant) => {
        const dx = giant.position.x - aiBody.position.x;
        const dy = giant.position.y - aiBody.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < nearestGasGiantDistance) {
          nearestGasGiant = giant;
          nearestGasGiantDistance = distance;
        }
      });

      if (nearestPlayer) {
        // Calculate the vector to push the player toward the gas giant
        if (nearestGasGiant) {
          const playerToGiantVector = {
            x: nearestGasGiant.position.x - nearestPlayer.body.position.x,
            y: nearestGasGiant.position.y - nearestPlayer.body.position.y,
          };
          const magnitude = Math.sqrt(playerToGiantVector.x ** 2 + playerToGiantVector.y ** 2);
          const normalizedVector = {
            x: playerToGiantVector.x / magnitude,
            y: playerToGiantVector.y / magnitude,
          };

          // Calculate the force to apply to the AI to intercept the player
          const interceptVector = {
            x: nearestPlayer.body.position.x - aiBody.position.x + normalizedVector.x * 100,
            y: nearestPlayer.body.position.y - aiBody.position.y + normalizedVector.y * 100,
          };
          const interceptMagnitude = Math.sqrt(interceptVector.x ** 2 + interceptVector.y ** 2);
          const interceptForce = {
            x: (interceptVector.x / interceptMagnitude) * 0.0005,
            y: (interceptVector.y / interceptMagnitude) * 0.0005,
          };

          // Apply the force to the AI
          Matter.Body.applyForce(aiBody, aiBody.position, interceptForce);
        }

        // Use shockwave if near the player
        if (nearestPlayerDistance < 150) {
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
        }
      }

      // Avoid gas giants by circling around them
      if (nearestGasGiant && nearestGasGiantDistance < 300) {
        const dx = nearestGasGiant.position.x - aiBody.position.x;
        const dy = nearestGasGiant.position.y - aiBody.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 200) {
          // Move away from the gas giant if too close
          const avoidVector = {
            x: -dx / distance,
            y: -dy / distance,
          };
          Matter.Body.applyForce(aiBody, aiBody.position, {
            x: avoidVector.x * 0.001,
            y: avoidVector.y * 0.001,
          });
        } else {
          // Circle around the gas giant
          const tangentVector = {
            x: -dy / distance,
            y: dx / distance,
          };
          Matter.Body.applyForce(aiBody, aiBody.position, {
            x: tangentVector.x * 0.0005,
            y: tangentVector.y * 0.0005,
          });
        }
      }

      // Avoid walls
      if (aiBody.position.x - 30 < 0 || aiBody.position.x + 30 > this.arenaSize.width) {
        Matter.Body.setVelocity(aiBody, { x: -aiBody.velocity.x, y: aiBody.velocity.y });
      }
      if (aiBody.position.y - 30 < 0 || aiBody.position.y + 30 > this.arenaSize.height) {
        Matter.Body.setVelocity(aiBody, { x: aiBody.velocity.x, y: -aiBody.velocity.y });
      }
    });
  }

  // Function to handle AI death and respawn
  handleAIDeath(aiId) {
    const ai = this.ais[aiId];
    if (ai) {
      // Emit AI death event (optional, if needed for client-side effects)
      console.log(`AI ${aiId} died and is respawning.`);

      // Respawn the AI at a random position
      Matter.Body.setPosition(ai.body, {
        x: Math.random() * this.arenaSize.width,
        y: Math.random() * this.arenaSize.height,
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
