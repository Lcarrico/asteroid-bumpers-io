const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const Matter = require('matter-js'); // Import Matter.js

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
const arenaSize = { width: 800, height: 600 };
const dotRadius = 20;
const maxScore = 5;

// Create a Matter.js engine
const engine = Matter.Engine.create();
const world = engine.world;

// Disable gravity (since this is a top-down game)
engine.gravity.y = 0;
engine.gravity.x = 0;

io.on('connection', (socket) => {
  console.log('A player connected:', socket.id);

  // Create a Matter.js body for the player
  const playerBody = Matter.Bodies.circle(
    Math.random() * arenaSize.width,
    Math.random() * arenaSize.height,
    dotRadius,
    { 
      restitution: 0.9, 
      friction: 0.01, 
      frictionAir: 0.02,
      angularVelocity: (Math.random() - 0.5) * 0.1 // Add random rotational velocity
    }
  );
  playerBody.id = socket.id;

  // Add the player body to the world
  Matter.World.add(world, playerBody);

  // Add the player to the game state
  players[socket.id] = {
    body: playerBody,
    score: 0,
    color: `hsl(${Math.random() * 360}, 100%, 50%)`, // Random color
    lastTouchedBy: null, // Track the last player to touch this player
  };

  // Send initial game state to the new player
  socket.emit('init', {
    id: socket.id,
    players: Object.fromEntries(
      Object.entries(players).map(([id, player]) => [
        id,
        { x: player.body.position.x, y: player.body.position.y, score: player.score, color: player.color },
      ])
    ),
    arenaSize,
  });

  // Broadcast new player to others
  socket.broadcast.emit('playerJoined', {
    id: socket.id,
    player: { x: playerBody.position.x, y: playerBody.position.y, score: 0, color: players[socket.id].color },
  });

  socket.on('move', (data) => {
    const player = players[socket.id];
    if (player) {
      // Apply a force in the direction of movement
      const forceMagnitude = 0.001; // Adjust this value for acceleration
      const force = { x: data.vx * forceMagnitude, y: data.vy * forceMagnitude };
      Matter.Body.applyForce(player.body, player.body.position, force);

      // Apply rotational force based on movement
      const torque = (data.vx - data.vy) * 0.0001; // Adjust this value for rotation
      Matter.Body.setAngularVelocity(player.body, player.body.angularVelocity + torque);
    }
  });

  socket.on('disconnect', () => {
    console.log('A player disconnected:', socket.id);
    const player = players[socket.id];
    if (player) {
      Matter.World.remove(world, player.body); // Remove the player's body from the world
      delete players[socket.id];
      io.emit('playerLeft', { id: socket.id });
    }
  });
});

// Detect collisions and track the last player to touch each player
Matter.Events.on(engine, 'collisionStart', (event) => {
  const pairs = event.pairs;
  pairs.forEach((pair) => {
    const bodyA = pair.bodyA;
    const bodyB = pair.bodyB;

    // Check if the collision is between two players
    const playerA = Object.values(players).find((p) => p.body === bodyA);
    const playerB = Object.values(players).find((p) => p.body === bodyB);

    if (playerA && playerB) {
      // Update the lastTouchedBy property
      playerA.lastTouchedBy = bodyB.id;
      playerB.lastTouchedBy = bodyA.id;
    }
  });
});

// Game loop
setInterval(() => {
  // Update the physics engine
  Matter.Engine.update(engine, 1000 / 60);

  // Check for players crossing the boundaries
  for (const id in players) {
    const player = players[id];
    const { x, y } = player.body.position;

    // Check if the player has crossed the boundaries
    if (x - dotRadius < 0 || x + dotRadius > arenaSize.width || y - dotRadius < 0 || y + dotRadius > arenaSize.height) {
      // Respawn the player
      Matter.Body.setPosition(player.body, {
        x: Math.random() * arenaSize.width,
        y: Math.random() * arenaSize.height,
      });
      Matter.Body.setVelocity(player.body, { x: 0, y: 0 });

      // Award a point to the last player to touch this player
      if (player.lastTouchedBy && players[player.lastTouchedBy]) {
        players[player.lastTouchedBy].score += 1;

        // Check for game over
        if (players[player.lastTouchedBy].score >= maxScore) {
          io.emit('gameOver', { winner: player.lastTouchedBy });
          // Reset all scores
          for (const resetId in players) {
            players[resetId].score = 0;
          }
        }
      }

      // Reset the lastTouchedBy property
      player.lastTouchedBy = null;
    }
  }

  // Broadcast updated game state
  io.emit(
    'update',
    Object.fromEntries(
      Object.entries(players).map(([id, player]) => [
        id,
        { 
          x: player.body.position.x, 
          y: player.body.position.y, 
          score: player.score, 
          color: player.color,
          rotation: player.body.angle // Include rotation in the game state
        },
      ])
    )
  );
}, 1000 / 60);

server.listen(3000, () => console.log('Server running on http://localhost:3000'));
