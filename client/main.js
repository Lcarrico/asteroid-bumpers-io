// Initialize PixiJS
const app = new PIXI.Application({
  view: document.getElementById('game-canvas'), // Ensure this matches the canvas ID in index.html
  width: 1000,
  height: 800,
  backgroundColor: 0x000000,
  antialias: true, // smooth edges
});

// Adjust the arena size to remain 800x600
const arenaSize = { width: 1000, height: 800 };

// Use the global `io` and `kd` objects provided by the CDNs
const socket = io('http://192.168.0.185:3000'); // Replace with your server's IP address

const players = {};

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

// Create a UI for entering the player's name
const nameInputContainer = document.createElement('div');
nameInputContainer.style.position = 'absolute';
nameInputContainer.style.top = '50%';
nameInputContainer.style.left = '50%';
nameInputContainer.style.transform = 'translate(-50%, -50%)';
nameInputContainer.style.backgroundColor = '#000';
nameInputContainer.style.padding = '20px';
nameInputContainer.style.borderRadius = '10px';
nameInputContainer.style.textAlign = 'center';

const nameInput = document.createElement('input');
nameInput.type = 'text';
nameInput.placeholder = 'Enter your name';
nameInput.style.marginBottom = '10px';
nameInput.style.padding = '10px';
nameInput.style.width = '200px';

const startButton = document.createElement('button');
startButton.textContent = 'Start';
startButton.style.padding = '10px 20px';
startButton.style.cursor = 'pointer';

nameInputContainer.appendChild(nameInput);
nameInputContainer.appendChild(document.createElement('br'));
nameInputContainer.appendChild(startButton);
document.body.appendChild(nameInputContainer);

let playerName = '';

// Handle the start button click
startButton.addEventListener('click', () => {
  playerName = nameInput.value.trim();
  if (playerName) {
    nameInputContainer.style.display = 'none';
    socket.emit('setName', { name: playerName });
  } else {
    alert('Please enter a name to start!');
  }
});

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

// Function to create a disintegrating effect
function createDisintegratingEffect(dot, color) {
  const particles = [];
  const numParticles = 20; // Number of particles
  for (let i = 0; i < numParticles; i++) {
    const particle = new PIXI.Graphics();
    particle.beginFill(PIXI.utils.string2hex(color || 0xffffff)); // Use the player's color
    particle.drawCircle(0, 0, Math.random() * 3 + 1); // Random particle size
    particle.endFill();
    particle.x = dot.x;
    particle.y = dot.y;
    particle.vx = (Math.random() - 0.5) * 5; // Random velocity
    particle.vy = (Math.random() - 0.5) * 5;
    particle.alpha = 1;
    particles.push(particle);
    app.stage.addChild(particle);
  }

  // Animate particles
  const particleInterval = setInterval(() => {
    particles.forEach((particle, index) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.alpha -= 0.05; // Fade out
      if (particle.alpha <= 0) {
        app.stage.removeChild(particle);
        particles.splice(index, 1);
      }
    });
    if (particles.length === 0) {
      clearInterval(particleInterval);
    }
  }, 16);
}

// Function to create a reverse effect (respawn) with an enlarged effect
function createRespawnEffect(dot, color) {
  const respawnCircle = new PIXI.Graphics();
  respawnCircle.beginFill(PIXI.utils.string2hex(color || 0xffffff), 0.5); // Use the player's color
  respawnCircle.drawCircle(0, 0, 100); // Larger initial circle
  respawnCircle.endFill();

  // Set the position to the player's location before adding to the stage
  respawnCircle.x = dot.x;
  respawnCircle.y = dot.y;

  app.stage.addChild(respawnCircle);

  // Animate shrinking circle
  const respawnInterval = setInterval(() => {
    respawnCircle.x = dot.x; // Follow the player's x position
    respawnCircle.y = dot.y; // Follow the player's y position
    respawnCircle.scale.x -= 0.1; // Shrink the circle
    respawnCircle.scale.y -= 0.1;
    respawnCircle.alpha -= 0.05; // Fade out
    if (respawnCircle.alpha <= 0) {
      app.stage.removeChild(respawnCircle);
      clearInterval(respawnInterval);
    }
  }, 16);
}

// Create a container for the top three players' scoreboard
const topThreeContainer = document.createElement('div');
topThreeContainer.style.position = 'absolute';
topThreeContainer.style.top = '10px';
topThreeContainer.style.left = '10px';
topThreeContainer.style.color = 'white';
topThreeContainer.style.fontFamily = 'Arial, sans-serif';
topThreeContainer.style.fontSize = '16px';
topThreeContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
topThreeContainer.style.padding = '10px';
topThreeContainer.style.borderRadius = '5px';
document.body.appendChild(topThreeContainer);

// Create a container for the current player's information
const currentPlayerContainer = document.createElement('div');
currentPlayerContainer.style.position = 'absolute';
currentPlayerContainer.style.top = '10px';
currentPlayerContainer.style.right = '10px';
currentPlayerContainer.style.color = 'white';
currentPlayerContainer.style.fontFamily = 'Arial, sans-serif';
currentPlayerContainer.style.fontSize = '16px';
currentPlayerContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
currentPlayerContainer.style.padding = '10px';
currentPlayerContainer.style.borderRadius = '5px';
document.body.appendChild(currentPlayerContainer);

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
  
      const points = player.shape.outer.flat(); // Flatten outer shape
      dot.customPoints = points;
      playerContainer.addChild(dot);

      // Set the player's position before triggering the respawn effect
      dot.x = player.x;
      dot.y = player.y;

      // Trigger respawn effect for new players
      createRespawnEffect(dot, player.color); // Use the player's color
    }

    // Check if the player has hit the wall and respawned
    if (player.justRespawned) {
      dot.x = player.x; // Ensure the position is updated
      dot.y = player.y;
      createRespawnEffect(dot, player.color); // Use the player's color
    }
  
    dot.clear();
  
    // Draw the base shape with the main color
    dot.beginFill(PIXI.utils.string2hex(player.color));
    dot.drawPolygon(dot.customPoints.map((coord) => coord * 1.5)); // Scale up the shape
    dot.endFill();
  
    // Add lighter and darker shades as overlays
    const shades = player.shades || [];
    shades.forEach((shade, index) => {
      dot.beginFill(PIXI.utils.string2hex(shade), 0.5); // Semi-transparent overlay
      const scale = 0.8 + index * 0.1; // Scale down for each shade
      const scaledPoints = dot.customPoints.map((coord, i) =>
        i % 2 === 0
          ? coord * scale * 1.5 // Scale x-coordinates
          : coord * scale * 1.5 // Scale y-coordinates
      );
      dot.drawPolygon(scaledPoints);
      dot.endFill();
    });
  
    dot.x = player.x;
    dot.y = player.y;
    dot.rotation = player.rotation || 0;
  }

  // Update the top three players' scoreboard
  const sortedPlayers = Object.values(players).sort((a, b) => b.score - a.score);
  const topThree = sortedPlayers.slice(0, 3);
  topThreeContainer.innerHTML = '<strong>Top Players:</strong><br>' +
    topThree.map((player, index) => `${index + 1}. ${player.name || 'Player'}: ${player.score}`).join('<br>');

  // Update the current player's information
  const currentPlayer = players[socket.id];
  if (currentPlayer) {
    currentPlayerContainer.innerHTML = `<strong>Your Info:</strong><br>
      Name: ${currentPlayer.name || 'Player'}<br>
      Score: ${currentPlayer.score}<br>
      Position: (${Math.round(currentPlayer.x)}, ${Math.round(currentPlayer.y)})`;
  }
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
    .map(([id, player]) => `${player.name || 'Player'} (${id}): ${player.score}`)
    .join('<br>');
});

// Function to create a disintegration effect on death
function createDisintegrationEffect(dot, color) {
  const particles = [];
  const numParticles = 30; // Number of particles
  for (let i = 0; i < numParticles; i++) {
    const particle = new PIXI.Graphics();
    particle.beginFill(PIXI.utils.string2hex(color || 0xffffff)); // Use the player's color
    particle.drawCircle(0, 0, Math.random() * 3 + 1); // Random particle size
    particle.endFill();
    particle.x = dot.x;
    particle.y = dot.y;
    particle.vx = (Math.random() - 0.5) * 5; // Random velocity
    particle.vy = (Math.random() - 0.5) * 5;
    particle.alpha = 1;
    particles.push(particle);
    app.stage.addChild(particle);
  }

  // Animate particles
  const particleInterval = setInterval(() => {
    particles.forEach((particle, index) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.alpha -= 0.05; // Fade out
      if (particle.alpha <= 0) {
        app.stage.removeChild(particle);
        particles.splice(index, 1);
      }
    });
    if (particles.length === 0) {
      clearInterval(particleInterval);
    }
  }, 16);
}

// Listen for player death (disintegration effect)
socket.on('playerDied', (data) => {
  const dot = playerContainer.children.find((child) => child.playerId === data.id);
  if (dot) {
    const player = players[data.id];
    createDisintegrationEffect(dot, player.color); // Use the player's color for the effect
    playerContainer.removeChild(dot);
  }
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
