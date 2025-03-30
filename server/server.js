const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors'); // Add this line
const { updateGameState, getGameState } = require('./gameState');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins (or specify your client URL)
    methods: ['GET', 'POST'],
  },
});

app.use(cors()); // Enable CORS for Express
app.use(express.static('../client'));

const players = {};
const arenaSize = { width: 800, height: 600 };
const dotRadius = 20;
const maxScore = 5;

io.on('connection', (socket) => {
  console.log('A player connected:', socket.id);

  // Add new player to the game state
  players[socket.id] = {
    x: Math.random() * arenaSize.width,
    y: Math.random() * arenaSize.height,
    vx: 0,
    vy: 0,
    score: 0,
    color: `hsl(${Math.random() * 360}, 100%, 50%)`,
    stunned: false, // Add a stunned property
  };

  // Send initial game state to the new player
  socket.emit('init', { id: socket.id, players, arenaSize });

  // Broadcast new player to others
  socket.broadcast.emit('playerJoined', { id: socket.id, player: players[socket.id] });

  socket.on('move', (data) => {
    const player = players[socket.id];
    if (player) {
      player.vx = data.vx; // Update velocity
      player.vy = data.vy;
    }
  });

  socket.on('disconnect', () => {
    console.log('A player disconnected:', socket.id);
    delete players[socket.id];
    io.emit('playerLeft', { id: socket.id }); // Notify clients that a player left
  });
});

// Game loop
setInterval(() => {
  // Update player positions
  for (const id in players) {
    const player = players[id];

    // Skip movement updates if the player is stunned
    if (!player.stunned) {
      player.x += player.vx;
      player.y += player.vy;
    }

    // Keep players within bounds and handle wall collisions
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
        // Calculate collision angle
        const angle = Math.atan2(dy, dx);

        // Calculate new velocities for both players
        const force = 2; // Adjust force as needed
        const p1vx = Math.cos(angle) * force;
        const p1vy = Math.sin(angle) * force;
        const p2vx = -Math.cos(angle) * force;
        const p2vy = -Math.sin(angle) * force;

        // Apply velocity changes
        p1.vx += p1vx;
        p1.vy += p1vy;
        p2.vx += p2vx;
        p2.vy += p2vy;

        // Stun the player who is hit (p2 in this case)
        if (!p2.stunned) {
          p2.stunned = true;
          p2.vx = 0;
          p2.vy = 0;

          // Remove the stun after 500ms
          setTimeout(() => {
            p2.stunned = false;
          }, 500);
        }
      }
    }
  }

  // Broadcast updated game state
  io.emit('update', players);
}, 1000 / 60);

server.listen(3000, () => console.log('Server running on http://localhost:3000'));
