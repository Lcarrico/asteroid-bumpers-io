const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Matter = require('matter-js');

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
const arenaSize = { width: 1000, height: 800 };
const dotRadius = 30; // Increase player size
const maxScore = 5;

const engine = Matter.Engine.create();
const world = engine.world;
engine.gravity.y = 0;
engine.gravity.x = 0;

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
    score: 0,
    name: '', // Placeholder for player name
    color: selectedColor.base, // Dark pastel base color
    shades: selectedColor.shades, // Light pastel shades
    lastTouchedBy: null,
    shape: shape,
  };

  socket.on('setName', (data) => {
    if (players[socket.id]) {
      players[socket.id].name = data.name;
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
  });

  socket.broadcast.emit('playerJoined', {
    id: socket.id,
    player: {
      x: playerBody.position.x,
      y: playerBody.position.y,
      score: 0,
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
      const forceMagnitude = 0.001;
      const force = { x: data.vx * forceMagnitude, y: data.vy * forceMagnitude };
      Matter.Body.applyForce(player.body, player.body.position, force);

      // Apply rotational acceleration in the same direction
      const rotationalForce = 0.001; // Increased rotational acceleration
      const torque = rotationalForce; // Always apply positive torque
      Matter.Body.setAngularVelocity(player.body, player.body.angularVelocity + torque);
    }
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
    if (playerA && playerB) {
      playerA.lastTouchedBy = bodyB.id;
      playerB.lastTouchedBy = bodyA.id;
    }
  });
});

setInterval(() => {
  Matter.Engine.update(engine, 1000 / 60);

  // Apply gravity effect between players
  const gravityStrength = 2.5; // Increased strength of the gravitational pull
  const playerBodies = Object.values(players).map((player) => player.body);

  playerBodies.forEach((bodyA) => {
    playerBodies.forEach((bodyB) => {
      if (bodyA !== bodyB) {
        const dx = bodyB.position.x - bodyA.position.x;
        const dy = bodyB.position.y - bodyA.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0) {
          const forceMagnitude = gravityStrength / (distance * distance); // Inverse square law
          const force = {
            x: (dx / distance) * forceMagnitude,
            y: (dy / distance) * forceMagnitude,
          };
          Matter.Body.applyForce(bodyA, bodyA.position, force);
        }
      }
    });
  });

  for (const id in players) {
    const player = players[id];
    const { x, y } = player.body.position;

    // Check if the player has crossed the boundaries
    if (x - dotRadius < 0 || x + dotRadius > arenaSize.width || y - dotRadius < 0 || y + dotRadius > arenaSize.height) {
      // Emit playerDied event for disintegration effect
      io.emit('playerDied', { id });

      // Respawn the player
      Matter.Body.setPosition(player.body, {
        x: Math.random() * arenaSize.width,
        y: Math.random() * arenaSize.height,
      });
      Matter.Body.setVelocity(player.body, { x: 0, y: 0 });

      // Mark the player as just respawned
      player.justRespawned = true;

      if (player.lastTouchedBy && players[player.lastTouchedBy]) {
        players[player.lastTouchedBy].score += 1;
      }

      player.lastTouchedBy = null;
    } else {
      // Reset the respawn flag if the player is within bounds
      player.justRespawned = false;
    }
  }

  io.emit(
    'update',
    Object.fromEntries(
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
          justRespawned: player.justRespawned, // Include respawn flag
        },
      ])
    )
  );
}, 1000 / 60);

server.listen(3000, () => console.log('Server running on http://localhost:3000'));