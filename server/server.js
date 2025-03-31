const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Matter = require('matter-js');
const AIManager = require('./ai'); // Import the AIManager

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.static('../client'));

const players = {};
const arenaSize = { width: 10000, height: 10000 }; // Update the arena size to 10,000x10,000
const dotRadius = 30; // Increase player size
const maxScore = 5;

const engine = Matter.Engine.create();
const world = engine.world;
engine.gravity.y = 0;
engine.gravity.x = 0;

const gasGiants = []; // Array to store gas giants
const gasGiantRadius = 200; // Radius of the gas giants
const numGasGiants = 50; // Reduce the number of gas giants to 50

const aiManager = new AIManager(world, arenaSize); // Initialize the AI manager

const numAI = 16; // Number of AI to spawn
const sectors = Math.ceil(Math.sqrt(numAI)); // Divide the arena into a grid of sectors
const sectorWidth = arenaSize.width / sectors;
const sectorHeight = arenaSize.height / sectors;

// Spawn AI entities and assign them to sectors
for (let i = 0; i < numAI; i++) {
  const row = Math.floor(i / sectors);
  const col = i % sectors;

  const sectorBounds = {
    xMin: col * sectorWidth,
    xMax: (col + 1) * sectorWidth,
    yMin: row * sectorHeight,
    yMax: (row + 1) * sectorHeight,
  };

  aiManager.spawnAI(`ai_${i}`, sectorBounds);
}

// Function to generate a star shape
function generateStarShape(radius, spikes = 5, innerRadiusFactor = 0.5) {
  const points = [];
  const angleStep = Math.PI / spikes;

  for (let i = 0; i < spikes * 2; i++) {
    const angle = i * angleStep;
    const r = i % 2 === 0 ? radius : radius * innerRadiusFactor; // Alternate between outer and inner radius
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    points.push([x, y]);
  }

  return points;
}

// Function to create gas giants
function createGasGiants() {
  const gridSize = Math.ceil(Math.sqrt(numGasGiants)); // Use Math.ceil to ensure enough grid cells
  const spacingX = arenaSize.width / gridSize;
  const spacingY = arenaSize.height / gridSize;

  for (let i = 0; i < numGasGiants; i++) {
    let validPosition = false;
    let x, y;

    while (!validPosition) {
      const row = Math.floor(i / gridSize);
      const col = i % gridSize;

      x = col * spacingX + Math.random() * spacingX * 0.5; // Add random offset
      y = row * spacingY + Math.random() * spacingY * 0.5; // Add random offset

      // Ensure gas giants are within the arena bounds
      const clampedX = Math.min(Math.max(x, gasGiantRadius), arenaSize.width - gasGiantRadius);
      const clampedY = Math.min(Math.max(y, gasGiantRadius), arenaSize.height - gasGiantRadius);

      x = clampedX;
      y = clampedY;

      // Check for overlap with existing gas giants
      validPosition = gasGiants.every((giant) => {
        const dx = giant.position.x - x;
        const dy = giant.position.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance >= gasGiantRadius * 2; // Ensure no overlap
      });
    }

    const gasGiant = Matter.Bodies.circle(
      x,
      y,
      gasGiantRadius,
      { isStatic: true, render: { fillStyle: '#FF4500' } } // Dark orange color
    );
    Matter.World.add(world, gasGiant);
    gasGiants.push(gasGiant);
  }
}

// Initialize gas giants
createGasGiants();

function generateAsteroidShape(radius = 20, segments = 12) {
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

io.on('connection', (socket) => {
  console.log('A player connected:', socket.id);

  const shape = generateAsteroidShape();

  // Hardcoded pastel colors and their shades
  const colorPalette = [
    { base: '#8B0000', shades: ['#FFB6C1', '#FFC0CB'] }, // Dark Red with light pastel shades
    { base: '#006400', shades: ['#98FB98', '#90EE90'] }, // Dark Green with light pastel shades
    { base: '#00008B', shades: ['#ADD8E6', '#B0E0E6'] }, // Dark Blue with light pastel shades
    { base: '#8B4513', shades: ['#F5DEB3', '#FFE4B5'] }, // SaddleBrown with light pastel shades
    { base: '#4B0082', shades: ['#DDA0DD', '#EE82EE'] }, // Indigo with light pastel shades
    { base: '#2F4F4F', shades: ['#E0FFFF', '#AFEEEE'] }, // Dark Slate Gray with light pastel shades
    { base: '#8B008B', shades: ['#FFB6C1', '#FFC0CB'] }, // Dark Magenta with light pastel shades
    { base: '#556B2F', shades: ['#F0E68C', '#FAFAD2'] }, // Dark Olive Green with light pastel shades
    { base: '#483D8B', shades: ['#D8BFD8', '#E6E6FA'] }, // Dark Slate Blue with light pastel shades
    { base: '#8B0000', shades: ['#FFDAB9', '#FFE4E1'] }, // Dark Red with peach pastel shades
  ];

  // Randomly select a color from the palette
  const selectedColor = colorPalette[Math.floor(Math.random() * colorPalette.length)];

  const playerBody = Matter.Bodies.circle(
    Math.random() * arenaSize.width,
    Math.random() * arenaSize.height,
    dotRadius,
    { 
      restitution: 0.9,
      friction: 0.01,
      frictionAir: 0.02, // Keep air friction for linear movement
      inertia: Infinity, // Remove rotational friction
      angularVelocity: (Math.random() * 3 + 2) * (Math.random() < 0.5 ? -1 : 1) // High starting rotational velocity
    }
  );
  playerBody.id = socket.id;
  Matter.World.add(world, playerBody);

  players[socket.id] = {
    body: playerBody,
    score: 10, // Start with 10 points
    name: '', // Placeholder for player name
    color: selectedColor.base, // Dark pastel base color
    shades: selectedColor.shades, // Light pastel shades
    lastTouchedBy: null,
    shape: shape,
    attributes: {}, // Initialize attributes
  };

  socket.on('setName', (data) => {
    if (players[socket.id]) {
      players[socket.id].name = data.name;
    }
  });

  // Listen for attribute updates from the client
  socket.on('updateAttributes', (attributes) => {
    const player = players[socket.id];
    if (player) {
      // Calculate the new mass based on the player's body area and skill points in mass
      const baseMass = player.body.area / 1000; // Base mass derived from body area
      const skillMass = (attributes.mass || 0) / 10; // Additional mass from skill points
      const newMass = baseMass + skillMass;

      // Update the player's mass
      Matter.Body.setMass(player.body, newMass);

      // Adjust the player's collision size based on the new mass
      const newRadius = player.body.circleRadius * Math.pow(1 + skillMass / 10, 0.5); // Scale radius proportionally to skillMass
      Matter.Body.set(player.body, {
        circleRadius: newRadius, // Update the collision radius
      });

      // Store the updated attributes for use in other logic
      player.attributes = attributes;
    }
  });

  socket.emit('init', {
    id: socket.id,
    players: Object.fromEntries(
      Object.entries(players).map(([id, player]) => [
        id,
        {
          x: player.body.position.x,
          y: player.body.position.y,
          score: player.score,
          name: player.name, // Include player name
          color: player.color,
          shades: player.shades,
          rotation: player.body.angle,
          shape: player.shape,
        },
      ])
    ),
    arenaSize,
    gasGiants: gasGiants.map((giant) => ({
      x: giant.position.x,
      y: giant.position.y,
      radius: gasGiantRadius, // Include radius for rendering
      spikes: 40, // Increase the number of spikes
      innerRadiusFactor: 0.8, // Make the inner radius larger to widen the circle center
    })), // Send gas giants to the client
  });

  socket.broadcast.emit('playerJoined', {
    id: socket.id,
    player: {
      x: playerBody.position.x,
      y: playerBody.position.y,
      score: 10, // Start with 10 points
      name: players[socket.id].name, // Include player name
      color: players[socket.id].color,
      shades: players[socket.id].shades,
      rotation: playerBody.angle,
      shape: shape,
    },
  });

  socket.on('move', (data) => {
    const player = players[socket.id];
    if (player) {
      const acceleration = player.attributes.acceleration || 0.002; // Use the updated acceleration from attributes
      const force = { x: data.vx * acceleration, y: data.vy * acceleration }; // Scale force by acceleration
      Matter.Body.applyForce(player.body, player.body.position, force); // Apply force to the player's body
    }
  });

  socket.on('shockwave', (data) => {
    const player = players[socket.id];
    if (player) {
      const shockwaveRadius = data.radius || 150; // Use the radius from the player's attributes
      const pushStrength = data.strength || 0.15; // Use the strength from the player's attributes

      // Broadcast the shockwave event with position and color
      io.emit('shockwave', {
        x: player.body.position.x,
        y: player.body.position.y,
        color: player.color,
      });

      // Push other players
      Object.values(players).forEach((otherPlayer) => {
        if (otherPlayer !== player) {
          const dx = otherPlayer.body.position.x - player.body.position.x;
          const dy = otherPlayer.body.position.y - player.body.position.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance > 0 && distance <= shockwaveRadius) {
            const pushForce = {
              x: (dx / distance) * pushStrength,
              y: (dy / distance) * pushStrength,
            };
            Matter.Body.applyForce(otherPlayer.body, otherPlayer.body.position, pushForce);
          }
        }
      });

      // Push AI entities
      Object.values(aiManager.ais).forEach((ai) => {
        const dx = ai.body.position.x - player.body.position.x;
        const dy = ai.body.position.y - player.body.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0 && distance <= shockwaveRadius) {
          const pushForce = {
            x: (dx / distance) * pushStrength,
            y: (dy / distance) * pushStrength,
          };
          Matter.Body.applyForce(ai.body, ai.body.position, pushForce);
        }
      });
    }
  });

  // Handle arena resizing
  socket.on('resizeArena', (newArenaSize) => {
    arenaSize.width = newArenaSize.width;
    arenaSize.height = newArenaSize.height;
    console.log(`Arena resized to: ${arenaSize.width}x${arenaSize.height}`);
  });

  socket.on('disconnect', () => {
    console.log('A player disconnected:', socket.id);
    const player = players[socket.id];
    if (player) {
      Matter.World.remove(world, player.body);
      delete players[socket.id];
      io.emit('playerLeft', { id: socket.id });
    }
  });
});

Matter.Events.on(engine, 'collisionStart', (event) => {
  const pairs = event.pairs;
  pairs.forEach((pair) => {
    const bodyA = pair.bodyA;
    const bodyB = pair.bodyB;

    const playerA = Object.values(players).find((p) => p.body === bodyA);
    const playerB = Object.values(players).find((p) => p.body === bodyB);
    const aiA = Object.entries(aiManager.ais).find(([_, ai]) => ai.body === bodyA);
    const aiB = Object.entries(aiManager.ais).find(([_, ai]) => ai.body === bodyB);

    if (playerA && playerB) {
      // Handle player-to-player collision
      applyCollisionForce(playerA.body, playerB.body);

      // Update lastTouchedBy for both players
      playerA.lastTouchedBy = playerB.body.id;
      playerB.lastTouchedBy = playerA.body.id;
    } else if (playerA && aiB) {
      // Handle player-to-AI collision
      applyCollisionForce(playerA.body, aiB[1].body);
      aiB[1].lastTouchedBy = playerA.body.id; // Track the last player who touched the AI
    } else if (aiA && playerB) {
      // Handle AI-to-player collision
      applyCollisionForce(aiA[1].body, playerB.body);
      aiA[1].lastTouchedBy = playerB.body.id; // Track the last player who touched the AI
    } else if (aiA && aiB) {
      // Handle AI-to-AI collision
      applyCollisionForce(aiA[1].body, aiB[1].body);
    }
  });
});

// Function to apply collision force based on mass
function applyCollisionForce(bodyA, bodyB) {
  const dx = bodyB.position.x - bodyA.position.x;
  const dy = bodyB.position.y - bodyA.position.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance > 0) {
    const combinedMass = bodyA.mass + bodyB.mass;
    const forceMagnitude = 0.05 * (bodyA.mass / combinedMass); // Scale force based on mass ratio
    const force = {
      x: (dx / distance) * forceMagnitude,
      y: (dy / distance) * forceMagnitude,
    };

    // Apply force to both bodies
    Matter.Body.applyForce(bodyA, bodyA.position, {
      x: -force.x,
      y: -force.y,
    });
    Matter.Body.applyForce(bodyB, bodyB.position, force);
  }
}

setInterval(() => {
  Matter.Engine.update(engine, 1000 / 60);

  for (const id in players) {
    const player = players[id];
    const { x, y } = player.body.position;

    // Check if the player has crossed the boundaries or hit a gas giant
    const outOfBounds =
      x - dotRadius < 0 || x + dotRadius > arenaSize.width || y - dotRadius < 0 || y + dotRadius > arenaSize.height;
    const hitGasGiant = gasGiants.some((giant) => {
      const dx = giant.position.x - x;
      const dy = giant.position.y - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return distance <= gasGiantRadius + dotRadius;
    });

    if (outOfBounds || hitGasGiant) {
      // Emit playerDied event for disintegration effect
      io.emit('playerDied', { id });

      // Award all points to the last player who hit them
      if (player.lastTouchedBy && players[player.lastTouchedBy]) {
        const killer = players[player.lastTouchedBy];
        killer.score += player.score; // Transfer all points
        console.log(`${killer.name || 'Unknown'} killed ${player.name || 'Unknown'} and gained ${player.score} points.`);
      }

      // Respawn the player
      Matter.Body.setPosition(player.body, {
        x: Math.random() * arenaSize.width,
        y: Math.random() * arenaSize.height,
      });
      Matter.Body.setVelocity(player.body, { x: 0, y: 0 });

      // Reset player's skills and free points
      player.attributes = { mass: 0, acceleration: 0, shockwave: 0 }; // Reset skills
      player.freePoints = 0; // Reset free points

      // Reset the player's score to 10 and mark them as just respawned
      player.score = 10; // Reset to 10 points on respawn
      player.justRespawned = true;
      player.lastTouchedBy = null;
    } else {
      // Reset the respawn flag if the player is within bounds
      player.justRespawned = false;
    }
  }

  // Update AI movement
  aiManager.updateAIMovement(players, gasGiants, io);

  // Handle AI death and respawn
  Object.entries(aiManager.ais).forEach(([id, ai]) => {
    const { x, y } = ai.body.position;

    // Check if the AI has crossed the boundaries or hit a gas giant
    const outOfBounds =
      x - dotRadius < 0 || x + dotRadius > arenaSize.width || y - dotRadius < 0 || y + dotRadius > arenaSize.height;
    const hitGasGiant = gasGiants.some((giant) => {
      const dx = giant.position.x - x;
      const dy = giant.position.y - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return distance <= gasGiantRadius + dotRadius;
    });

    if (outOfBounds || hitGasGiant) {
      // Award a point to the last player who touched the AI
      if (ai.lastTouchedBy && players[ai.lastTouchedBy]) {
        const killer = players[ai.lastTouchedBy];
        killer.score += 1; // Award 1 point
        console.log(`${killer.name || 'Unknown'} killed AI ${id} and gained 1 point.`);
      }

      io.emit('aiDied', { id, x: ai.body.position.x, y: ai.body.position.y, color: ai.color });
      aiManager.handleAIDeath(id);
    }
  });

  // Reset respawn flags for AIs
  aiManager.resetRespawnFlags();

  // Combine players and AI into a single object for the update
  const combinedState = {
    ...Object.fromEntries(
      Object.entries(players).map(([id, player]) => [
        id,
        {
          x: player.body.position.x,
          y: player.body.position.y,
          score: player.score,
          name: player.name,
          color: player.color,
          shades: player.shades,
          rotation: player.body.angle,
          shape: player.shape,
          justRespawned: player.justRespawned,
        },
      ])
    ),
    ...aiManager.getAIAsPlayers(), // Add AI as players
  };

  io.emit('update', combinedState);
}, 1000 / 60);

server.listen(3000, () => console.log('Server running on http://localhost:3000'));