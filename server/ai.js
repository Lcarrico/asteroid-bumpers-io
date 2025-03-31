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

  // Function to update AI movement (basic random movement for now)
  updateAIMovement() {
    Object.values(this.ais).forEach((ai) => {
      const forceMagnitude = 0.0005; // Small random force
      const randomForce = {
        x: (Math.random() - 0.5) * forceMagnitude,
        y: (Math.random() - 0.5) * forceMagnitude,
      };
      Matter.Body.applyForce(ai.body, ai.body.position, randomForce);

      // Keep AI within arena bounds
      if (ai.body.position.x - 30 < 0 || ai.body.position.x + 30 > this.arenaSize.width) {
        Matter.Body.setVelocity(ai.body, { x: -ai.body.velocity.x, y: ai.body.velocity.y });
      }
      if (ai.body.position.y - 30 < 0 || ai.body.position.y + 30 > this.arenaSize.height) {
        Matter.Body.setVelocity(ai.body, { x: ai.body.velocity.x, y: -ai.body.velocity.y });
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
