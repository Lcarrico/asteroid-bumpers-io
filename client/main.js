// Initialize PixiJS
const app = new PIXI.Application({
  view: document.getElementById('game-canvas'), // Ensure this matches the canvas ID in index.html
  width: 800,
  height: 600,
  backgroundColor: 0x000000,
  antialias: true, // smooth edges
});

// Use the global `io` and `kd` objects provided by the CDNs
const socket = io('http://192.168.0.185:3000'); // Replace with your server's IP address

const players = {};
const arenaSize = { width: 800, height: 600 };

// Create a container for background particles
const backgroundParticleContainer = new PIXI.Container();
app.stage.addChildAt(backgroundParticleContainer, 0); // Add behind everything else

// Function to create background particles
function createBackgroundParticles() {
  for (let i = 0; i < 100; i++) {
    const particle = new PIXI.Graphics();
    particle.beginFill(0xffffff, Math.random() * 0.5 + 0.3); // Semi-transparent white particles
    particle.drawCircle(0, 0, Math.random() * 2 + 1); // Random particle size
    particle.endFill();
    particle.x = Math.random() * arenaSize.width;
    particle.y = Math.random() * arenaSize.height;
    particle.vx = (Math.random() - 0.5) * 0.5; // Slow random velocity
    particle.vy = (Math.random() - 0.5) * 0.5;
    backgroundParticleContainer.addChild(particle);
  }
}

// Update background particles in the game loop
function updateBackgroundParticles() {
  backgroundParticleContainer.children.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;

    // Wrap particles around the edges of the canvas
    if (particle.x < 0) particle.x = arenaSize.width;
    if (particle.x > arenaSize.width) particle.x = 0;
    if (particle.y < 0) particle.y = arenaSize.height;
    if (particle.y > arenaSize.height) particle.y = 0;
  });
}

// Initialize background particles
createBackgroundParticles();

// Create a container for players
const playerContainer = new PIXI.Container();
app.stage.addChild(playerContainer);

// Create a scoreboard
const scoreboard = document.getElementById('scoreboard');

// Log when the client connects to the server
socket.on('connect', () => {
  console.log('Connected to server with ID:', socket.id);
});

// Log errors if the connection fails
socket.on('connect_error', (err) => {
  console.error('Connection error:', err);
});

// Listen for initialization
socket.on('init', (data) => {
  console.log('Received init event:', data); // Log the initial game state
  Object.assign(players, data.players); // Ensure players are being initialized
  Object.assign(arenaSize, data.arenaSize);
});

// Listen for game state updates
socket.on('update', (state) => {
  console.log('Rendering players:', state); // Log player positions
  Object.assign(players, state);

  // Render players
  const renderedPlayerIds = new Set(Object.keys(players));
  playerContainer.children.forEach((child) => {
    if (!renderedPlayerIds.has(child.playerId)) {
      playerContainer.removeChild(child); // Remove players no longer in the game
    }
  });

  for (const id in players) {
    const player = players[id];
    let dot = playerContainer.children.find((child) => child.playerId === id);

    if (!dot) {
      dot = new PIXI.Graphics();
      dot.playerId = id;
    
      // 🌑 Generate once: noisy circle points
      const radius = 20;
      const points = [];
      const segments = 12;
    
      for (let i = 0; i < segments; i++) {
        const angle = (Math.PI * 2 * i) / segments;
        const noise = 0.8 + Math.random() * 0.4;
        points.push(Math.cos(angle) * radius * noise);
        points.push(Math.sin(angle) * radius * noise);
      }
    
      dot.customPoints = points; // 💾 cache it
    
      playerContainer.addChild(dot);
    }

    // Update the dot's appearance and position
    dot.clear();
    dot.beginFill(PIXI.utils.string2hex(player.color));
    dot.drawPolygon(dot.customPoints); // 🔁 reuse cached points
    dot.endFill();
    dot.x = player.x;
    dot.y = player.y;

    // Apply rotation
    dot.rotation = player.rotation || 0; // Use the rotation property from the server
  }

  // Update scoreboard
  scoreboard.innerHTML = Object.entries(players)
    .map(([id, player]) => `Player ${id}: ${player.score}`)
    .join('<br>');
});

// Listen for playerLeft event
socket.on('playerLeft', (data) => {
  console.log('Player left:', data.id); // Log the player who left
  delete players[data.id]; // Remove the player from the local state

  // Remove the player's dot from the screen
  const dot = playerContainer.children.find((child) => child.playerId === data.id);
  if (dot) {
    playerContainer.removeChild(dot);
  }

  // Update the scoreboard
  scoreboard.innerHTML = Object.entries(players)
    .map(([id, player]) => `Player ${id}: ${player.score}`)
    .join('<br>');
});

// Handle player input
const movement = { vx: 0, vy: 0 };

// Use the global `kd` object provided by the CDN
kd.W.down(() => (movement.vy = -2));
kd.W.up(() => (movement.vy = 0));
kd.S.down(() => (movement.vy = 2));
kd.S.up(() => (movement.vy = 0));
kd.A.down(() => (movement.vx = -2));
kd.A.up(() => (movement.vx = 0));
kd.D.down(() => (movement.vx = 2));
kd.D.up(() => (movement.vx = 0));

kd.run(() => {
  kd.tick();
  updateBackgroundParticles(); // Update background particles
  socket.emit('move', movement); // Emit movement to server
});
