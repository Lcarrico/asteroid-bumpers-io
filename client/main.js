// Initialize PixiJS with dynamic dimensions
const app = new PIXI.Application({
  view: document.getElementById('game-canvas'),
  resizeTo: window, // Automatically resize to the window
  backgroundColor: 0x000000,
  antialias: true,
});

// Define the game world size
const worldSize = { width: 10000, height: 10000 };

// Create a container for the game world
const worldContainer = new PIXI.Container();
app.stage.addChild(worldContainer);

// Adjust the arena size dynamically to match the world size
const arenaSize = { width: worldSize.width, height: worldSize.height };

// Create a camera container to follow the player
const cameraContainer = new PIXI.Container();
worldContainer.addChild(cameraContainer);

// Create a container for background particles
const backgroundParticleContainer = new PIXI.Container();
cameraContainer.addChild(backgroundParticleContainer);

// Create a container for players
const playerContainer = new PIXI.Container();
cameraContainer.addChild(playerContainer);

// Create a container for the minimap
const minimapContainer = new PIXI.Container();
minimapContainer.position.set(10, app.screen.height - 210); // Bottom-left corner
app.stage.addChild(minimapContainer);

// Create the minimap background
const minimapBackground = new PIXI.Graphics();
minimapBackground.beginFill(0x000000, 0.8); // Semi-transparent black
minimapBackground.drawRect(0, 0, 200, 200); // Minimap size
minimapBackground.endFill();
minimapContainer.addChild(minimapBackground);

// Create a container for minimap elements
const minimapElements = new PIXI.Container();
minimapContainer.addChild(minimapElements);

// Function to create background particles (stars)
function createBackgroundParticles() {
  for (let i = 0; i < 2000; i++) { // Increase the number of stars to 2000
    const particle = new PIXI.Graphics();
    particle.beginFill(0xffffff, Math.random() * 0.5 + 0.3); // Semi-transparent white particles
    particle.drawCircle(0, 0, Math.random() * 2 + 1); // Random particle size
    particle.endFill();
    particle.x = Math.random() * worldSize.width;
    particle.y = Math.random() * worldSize.height;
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

    // Wrap particles around the edges of the world
    if (particle.x < 0) particle.x = worldSize.width;
    if (particle.x > worldSize.width) particle.x = 0;
    if (particle.y < 0) particle.y = worldSize.height;
    if (particle.y > worldSize.height) particle.y = 0;
  });
}

// Initialize background particles
createBackgroundParticles();

// Use the global `io` and `kd` objects provided by the CDNs
const socket = io('http://192.168.0.185:3000'); // Replace with your server's IP address

const players = {};

// Function to update the camera position
function updateCamera(player) {
  if (player) {
    cameraContainer.x = -player.x + app.screen.width / 2;
    cameraContainer.y = -player.y + app.screen.height / 2;

    // Clamp the camera to the world bounds
    cameraContainer.x = Math.min(0, Math.max(cameraContainer.x, -worldSize.width + app.screen.width));
    cameraContainer.y = Math.min(0, Math.max(cameraContainer.y, -worldSize.height + app.screen.height));
  }
}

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

// Add instructions below the input and button
const instructions = document.createElement('div');
instructions.style.marginTop = '15px';
instructions.style.color = 'white';
instructions.style.fontSize = '14px';
instructions.style.textAlign = 'left';
instructions.innerHTML = `
  <strong>How to Play:</strong><br>
  - Use <strong>W</strong>, <strong>A</strong>, <strong>S</strong>, <strong>D</strong> to move.<br>
  - Press <strong>Space</strong> to activate a shockwave.<br>
  - Avoid gas giants and knock other players and AI into them to gain points.<br>
  - Survive and climb the leaderboard!
`;

nameInputContainer.appendChild(nameInput);
nameInputContainer.appendChild(document.createElement('br'));
nameInputContainer.appendChild(startButton);
nameInputContainer.appendChild(instructions); // Append instructions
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

  // Render gas giants
  if (data.gasGiants) {
    renderGasGiants(data.gasGiants); // Ensure gas giants are rendered
  }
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
    cameraContainer.addChild(particle); // Add to the camera container
  }

  // Animate particles
  const particleInterval = setInterval(() => {
    particles.forEach((particle, index) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.alpha -= 0.05; // Fade out
      if (particle.alpha <= 0) {
        cameraContainer.removeChild(particle);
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

  // Set the position to the player's location before adding to the camera container
  respawnCircle.x = dot.x;
  respawnCircle.y = dot.y;

  cameraContainer.addChild(respawnCircle); // Add to the camera container

  // Animate shrinking circle
  const respawnInterval = setInterval(() => {
    respawnCircle.x = dot.x; // Follow the player's x position
    respawnCircle.y = dot.y; // Follow the player's y position
    respawnCircle.scale.x -= 0.1; // Shrink the circle
    respawnCircle.scale.y -= 0.1;
    respawnCircle.alpha -= 0.05; // Fade out
    if (respawnCircle.alpha <= 0) {
      cameraContainer.removeChild(respawnCircle);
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

// Create a single crown graphic for the 1st place player
const firstPlaceCrown = new PIXI.Graphics();
firstPlaceCrown.beginFill(0xFFD700); // Gold color
firstPlaceCrown.drawPolygon([
  -10, 0, // Left point
  0, -15, // Top point
  10, 0, // Right point
  5, 5, // Bottom-right
  -5, 5, // Bottom-left
]);
firstPlaceCrown.endFill();
cameraContainer.addChild(firstPlaceCrown); // Add the crown to the camera container

// Create crowns for 2nd and 3rd place players
const secondPlaceCrown = new PIXI.Graphics();
secondPlaceCrown.beginFill(0xC0C0C0); // Silver color
secondPlaceCrown.drawPolygon([
  -10, 0, // Left point
  0, -15, // Top point
  10, 0, // Right point
  5, 5, // Bottom-right
  -5, 5, // Bottom-left
]);
secondPlaceCrown.endFill();
cameraContainer.addChild(secondPlaceCrown); // Add the crown to the camera container

const thirdPlaceCrown = new PIXI.Graphics();
thirdPlaceCrown.beginFill(0xCD7F32); // Bronze color
thirdPlaceCrown.drawPolygon([
  -10, 0, // Left point
  0, -15, // Top point
  10, 0, // Right point
  5, 5, // Bottom-right
  -5, 5, // Bottom-left
]);
thirdPlaceCrown.endFill();
cameraContainer.addChild(thirdPlaceCrown); // Add the crown to the camera container

// Create arrow graphics for the top 3 players
const directionalArrows = [
  new PIXI.Graphics(), // Arrow for 1st place
  new PIXI.Graphics(), // Arrow for 2nd place
  new PIXI.Graphics(), // Arrow for 3rd place
];

// Initialize arrow styles
directionalArrows.forEach((arrow, index) => {
  let color;
  if (index === 0) color = 0xFFD700; // Gold for 1st place
  else if (index === 1) color = 0xC0C0C0; // Silver for 2nd place
  else if (index === 2) color = 0xCD7F32; // Bronze for 3rd place

  arrow.beginFill(color);
  arrow.drawPolygon([
    0, 0, // Tip of the arrow
    -10, 20, // Bottom-left
    10, 20, // Bottom-right
  ]);
  arrow.endFill();
  arrow.visible = false; // Hide initially
  app.stage.addChild(arrow); // Add to the stage
});

// Function to update the crowns' positions to follow the top 3 players
function updateTopThreeCrowns() {
  // Get the top 3 players (excluding AIs)
  const sortedPlayers = Object.values(players)
    .filter((p) => !p.name.startsWith('AI_')) // Exclude AIs
    .sort((a, b) => b.score - a.score); // Sort by score in descending order

  const topThree = sortedPlayers.slice(0, 3);

  // Update the 1st place crown
  if (topThree[0]) {
    firstPlaceCrown.visible = true;
    firstPlaceCrown.x = topThree[0].x;
    firstPlaceCrown.y = topThree[0].y - 40;
  } else {
    firstPlaceCrown.visible = false;
  }

  // Update the 2nd place crown
  if (topThree[1]) {
    secondPlaceCrown.visible = true;
    secondPlaceCrown.x = topThree[1].x;
    secondPlaceCrown.y = topThree[1].y - 40;
  } else {
    secondPlaceCrown.visible = false;
  }

  // Update the 3rd place crown
  if (topThree[2]) {
    thirdPlaceCrown.visible = true;
    thirdPlaceCrown.x = topThree[2].x;
    thirdPlaceCrown.y = topThree[2].y - 40;
  } else {
    thirdPlaceCrown.visible = false;
  }
}

// Function to update directional arrows
function updateDirectionalArrows() {
  const currentPlayer = players[socket.id];
  if (!currentPlayer) return;

  // Get the top 3 players
  const sortedPlayers = Object.values(players)
    .filter((p) => !p.name.startsWith('AI_')) // Exclude AIs
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // Update each arrow
  directionalArrows.forEach((arrow, index) => {
    const targetPlayer = sortedPlayers[index];
    if (!targetPlayer) {
      arrow.visible = false; // Hide arrow if no target player
      return;
    }

    // Calculate the relative position of the target player
    const dx = targetPlayer.x - currentPlayer.x;
    const dy = targetPlayer.y - currentPlayer.y;

    // Check if the target player is off-screen
    const screenX = dx + app.screen.width / 2;
    const screenY = dy + app.screen.height / 2;
    const isOffScreen = screenX < 0 || screenX > app.screen.width || screenY < 0 || screenY > app.screen.height;

    if (isOffScreen) {
      // Calculate the angle and position the arrow at the screen edge
      const angle = Math.atan2(dy, dx);
      const edgeX = Math.cos(angle) * (app.screen.width / 2 - 20); // Offset from edge
      const edgeY = Math.sin(angle) * (app.screen.height / 2 - 20);

      arrow.x = app.screen.width / 2 + edgeX;
      arrow.y = app.screen.height / 2 + edgeY;
      arrow.rotation = angle + Math.PI / 2; // Rotate to face the target
      arrow.visible = true;
    } else {
      arrow.visible = false; // Hide arrow if the target is on-screen
    }
  });
}

// Function to create or update the shockwave cooldown bar
function updateShockwaveBar(dot, cooldown, maxCooldown) {
  if (!dot.shockwaveBar) {
    // Create the bar if it doesn't exist
    dot.shockwaveBar = new PIXI.Graphics();
    cameraContainer.addChild(dot.shockwaveBar); // Add to the camera container
  }

  const barWidth = 40; // Width of the bar
  const barHeight = 5; // Height of the bar
  const progress = Math.max(0, 1 - cooldown / maxCooldown); // Calculate progress (0 to 1)

  dot.shockwaveBar.clear();
  dot.shockwaveBar.beginFill(0x555555); // Background color (gray)
  dot.shockwaveBar.drawRect(-barWidth / 2, 35, barWidth, barHeight); // Background bar
  dot.shockwaveBar.endFill();

  dot.shockwaveBar.beginFill(0x00ff00); // Foreground color (green)
  dot.shockwaveBar.drawRect(-barWidth / 2, 35, barWidth * progress, barHeight); // Progress bar
  dot.shockwaveBar.endFill();

  // Position the bar relative to the player's position in the world
  dot.shockwaveBar.x = dot.x;
  dot.shockwaveBar.y = dot.y;
}

// Function to update the minimap
function updateMinimap() {
  minimapElements.removeChildren(); // Clear previous elements

  // Scale factor to fit the world into the minimap
  const scaleX = 200 / worldSize.width;
  const scaleY = 200 / worldSize.height;

  // Render other players on the minimap
  Object.values(players).forEach((player) => {
    const playerDot = new PIXI.Graphics();
    playerDot.beginFill(0xFF0000); // Red for other players
    playerDot.drawCircle(0, 0, 3); // Small dot for players
    playerDot.endFill();
    playerDot.x = player.x * scaleX;
    playerDot.y = player.y * scaleY;
    minimapElements.addChild(playerDot);
  });

  // Render the current player on the minimap
  const currentPlayer = players[socket.id];
  if (currentPlayer) {
    const currentPlayerDot = new PIXI.Graphics();
    currentPlayerDot.beginFill(0x00FF00); // Green for the current player
    currentPlayerDot.drawCircle(0, 0, 5); // Slightly larger dot for the current player
    currentPlayerDot.endFill();
    currentPlayerDot.x = currentPlayer.x * scaleX;
    currentPlayerDot.y = currentPlayer.y * scaleY;
    minimapElements.addChild(currentPlayerDot);
  }
}

// Create a container for the skill system
const skillContainer = document.createElement('div');
skillContainer.style.position = 'absolute';
skillContainer.style.bottom = '10px';
skillContainer.style.right = '10px';
skillContainer.style.left = 'auto';
skillContainer.style.transform = 'none';
skillContainer.style.flexDirection = 'column';
skillContainer.style.alignItems = 'flex-end';
skillContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
skillContainer.style.padding = '10px';
skillContainer.style.borderRadius = '10px';
skillContainer.style.display = 'flex';
skillContainer.style.gap = '20px';
skillContainer.style.color = 'white';
skillContainer.style.fontFamily = 'Arial, sans-serif';
skillContainer.style.fontSize = '14px';
document.body.appendChild(skillContainer);

// Skill state
const skills = {
  mass: 0,
  acceleration: 0,
  shockwave: 0,
  freePoints: 0,
  currentLevel: 0,
};

// Add a label to display the number of remaining skill points
const skillPointsLabel = document.createElement('div');
skillPointsLabel.textContent = `Skill Points: ${skills.freePoints}`;
skillPointsLabel.style.marginBottom = '10px';
skillPointsLabel.style.fontWeight = 'bold';
skillContainer.appendChild(skillPointsLabel);

// Function to create a skill UI element with the plus button on the left
function createSkillElement(skillName) {
  const skillElement = document.createElement('div');
  skillElement.style.display = 'flex';
  skillElement.style.alignItems = 'center';
  skillElement.style.marginBottom = '10px';

  const skillButton = document.createElement('button');
  skillButton.textContent = '+';
  skillButton.style.cursor = 'pointer';
  skillButton.style.padding = '5px 10px';
  skillButton.style.border = 'none';
  skillButton.style.borderRadius = '5px';
  skillButton.style.backgroundColor = '#555';
  skillButton.style.color = 'white';
  skillButton.style.marginRight = '10px';

  const skillLabel = document.createElement('div');
  skillLabel.textContent = `${skillName.charAt(0).toUpperCase() + skillName.slice(1)}: ${skills[skillName]}`;

  skillButton.addEventListener('click', () => {
    if (skills.freePoints > 0) {
      skills[skillName] += 1; // Increment the skill value
      skills.freePoints -= 1; // Decrement the free points
      skillLabel.textContent = `${skillName.charAt(0).toUpperCase() + skillName.slice(1)}: ${skills[skillName]}`;
      skillPointsLabel.textContent = `Skill Points: ${skills.freePoints}`;
      updateSkillUI();
    }
  });

  skillElement.appendChild(skillButton);
  skillElement.appendChild(skillLabel);
  return skillElement;
}

// Add skill elements to the skill container
['mass', 'acceleration', 'shockwave'].forEach((skillName) => {
  skillContainer.appendChild(createSkillElement(skillName));
});

// Function to update the skill UI
function updateSkillUI() {
  skillContainer.querySelectorAll('button').forEach((button) => {
    button.disabled = skills.freePoints <= 0;
  });
  skillPointsLabel.textContent = `Skill Points: ${skills.freePoints}`;
}

// Function to calculate the current level and free points
function updatePlayerLevel(score) {
  const newLevel = Math.floor(score / 10);
  if (newLevel > skills.currentLevel) {
    skills.freePoints += newLevel - skills.currentLevel;
    skills.currentLevel = newLevel;
    updateSkillUI();
  }
}

// Function to calculate the player's adjusted attributes based on skills
function calculatePlayerAttributes() {
  const baseAttributes = {
    mass: 10, // Default base mass
    acceleration: 0.002, // Default base acceleration force
    shockwaveRadius: 150, // Default base shockwave radius
    shockwaveStrength: 0.15, // Default base shockwave strength
  };

  return {
    mass: baseAttributes.mass + (skills.mass || 0) * 0.4, // Add skill points to base mass
    acceleration: baseAttributes.acceleration + (skills.acceleration || 0) * 0.0002, // Add skill points to base acceleration
    shockwaveRadius: baseAttributes.shockwaveRadius + (skills.shockwave || 0) * 10, // Add skill points to base radius
    shockwaveStrength: baseAttributes.shockwaveStrength + (skills.shockwave || 0) * 0.01, // Add skill points to base strength
  };
}

// Update the player's attributes dynamically
function updatePlayerAttributes() {
  const currentPlayer = players[socket.id];
  if (!currentPlayer) return;

  const attributes = calculatePlayerAttributes();

  // Send updated attributes to the server
  socket.emit('updateAttributes', attributes);
}

// Adjust movement force to use the player's updated acceleration directly
kd.W.down(() => {
  const attributes = calculatePlayerAttributes();
  movement.vy = -1; // Direction remains -1
  socket.emit('updateAttributes', attributes); // Ensure updated attributes are sent to the server
});
kd.W.up(() => (movement.vy = 0));
kd.S.down(() => {
  const attributes = calculatePlayerAttributes();
  movement.vy = 1; // Direction remains 1
  socket.emit('updateAttributes', attributes); // Ensure updated attributes are sent to the server
});
kd.S.up(() => (movement.vy = 0));
kd.A.down(() => {
  const attributes = calculatePlayerAttributes();
  movement.vx = -1; // Direction remains -1
  socket.emit('updateAttributes', attributes); // Ensure updated attributes are sent to the server
});
kd.A.up(() => (movement.vx = 0));
kd.D.down(() => {
  const attributes = calculatePlayerAttributes();
  movement.vx = 1; // Direction remains 1
  socket.emit('updateAttributes', attributes); // Ensure updated attributes are sent to the server
});
kd.D.up(() => (movement.vx = 0));

// Listen for skill changes and update attributes
skillContainer.querySelectorAll('button').forEach((button) => {
  button.addEventListener('click', updatePlayerAttributes);
});

// Handle player input
const movement = { vx: 0, vy: 0 };

// Use the global `kd` object provided by the CDN
kd.W.down(() => (movement.vy = -1)); // Set movement direction
kd.W.up(() => (movement.vy = 0));
kd.S.down(() => (movement.vy = 1));
kd.S.up(() => (movement.vy = 0));
kd.A.down(() => (movement.vx = -1));
kd.A.up(() => (movement.vx = 0));
kd.D.down(() => (movement.vx = 1));
kd.D.up(() => (movement.vx = 0));

// Listen for game state updates
socket.on('update', (state) => {
  Object.assign(players, state); // Update players and AI (combined state)

  // Render players and AI
  const renderedIds = new Set(Object.keys(players));
  playerContainer.children.forEach((child) => {
    if (!renderedIds.has(child.playerId) && !renderedIds.has(child.aiId)) {
      playerContainer.removeChild(child); // Remove entities no longer in the game
    }
  });

  for (const id in players) {
    const entity = players[id];
    let dot = playerContainer.children.find((child) => child.playerId === id || child.aiId === id);

    if (!dot) {
      dot = new PIXI.Graphics();
      if (id.startsWith('ai_')) {
        dot.aiId = id; // Mark as AI
      } else {
        dot.playerId = id; // Mark as player
      }

      const points = entity.shape.outer.flat(); // Flatten outer shape
      dot.customPoints = points;
      playerContainer.addChild(dot);

      // Set the entity's position before triggering the respawn effect
      dot.x = entity.x;
      dot.y = entity.y;

      // Trigger respawn effect for new entities
      createRespawnEffect(dot, entity.color); // Use the entity's color
    }

    // Check if the entity has hit the wall and respawned
    if (entity.justRespawned) {
      dot.x = entity.x; // Ensure the position is updated
      dot.y = entity.y;
      createRespawnEffect(dot, entity.color); // Use the entity's color
    }

    dot.clear();

    // Draw the base shape with the main color
    dot.beginFill(PIXI.utils.string2hex(entity.color));
    dot.drawPolygon(dot.customPoints.map((coord) => coord * 1.5)); // Scale up by 20%
    dot.endFill();

    // Add lighter and darker shades as overlays
    const shades = entity.shades || [];
    shades.forEach((shade, index) => {
      dot.beginFill(PIXI.utils.string2hex(shade), 0.5); // Semi-transparent overlay
      const scale = 0.8 + index * 0.1; // Scale down for each shade
      const scaledPoints = dot.customPoints.map((coord, i) =>
        i % 2 === 0
          ? coord * scale * 1.5 // Scale x-coordinates by 20%
          : coord * scale * 1.5 // Scale y-coordinates by 20%
      );
      dot.drawPolygon(scaledPoints);
      dot.endFill();
    });

    dot.x = entity.x;
    dot.y = entity.y;

    // Always rotate the player
    dot.rotation += 0.05; // Increment rotation for continuous spinning

    // Update the shockwave cooldown bar for the current player
    if (id === socket.id) {
      updateShockwaveBar(dot, shockwaveCooldown, maxShockwaveCooldown);
    }

    // Update the camera to follow the current player
    if (id === socket.id) {
      updateCamera(entity);
    }
  }

  // Update the top three players' scoreboard
  const sortedPlayers = Object.values(players).filter((p) => !p.name.startsWith('AI_')).sort((a, b) => b.score - a.score);
  const topThree = sortedPlayers.slice(0, 3);
  topThreeContainer.innerHTML = '<strong>Top Players:</strong><br>' +
    topThree.map((player, index) => {
      let color;
      if (index === 0) color = '#FFD700'; // Gold for 1st place
      else if (index === 1) color = '#C0C0C0'; // Silver for 2nd place
      else if (index === 2) color = '#CD7F32'; // Bronze for 3rd place

      return `<span style="color: ${color};">${index + 1}. ${player.name || 'Player'}: ${player.score}</span>`;
    }).join('<br>');

  // Update the current player's information
  const currentPlayer = players[socket.id];
  if (currentPlayer) {
    currentPlayerContainer.innerHTML = `<strong>Your Info:</strong><br>
      Name: ${currentPlayer.name || 'Player'}<br>
      Score: ${currentPlayer.score}<br>
      Position: (${Math.round(currentPlayer.x)}, ${Math.round(currentPlayer.y)})`;

    // Update the player's level and free points
    updatePlayerLevel(currentPlayer.score);
  }

  // Update crowns for the top three players
  updateTopThreeCrowns();
});

// Listen for player and AI death (disintegration effect)
socket.on('playerDied', (data) => {
  const dot = playerContainer.children.find((child) => child.playerId === data.id || child.aiId === data.id);
  if (dot) {
    const entity = players[data.id];
    createDisintegrationEffect(dot, entity.color); // Use the entity's color for the effect

    // Remove the shockwave bar if it exists
    if (dot.shockwaveBar) {
      cameraContainer.removeChild(dot.shockwaveBar);
      dot.shockwaveBar = null;
    }

    playerContainer.removeChild(dot);

    // Reset skills and free points if the current player died
    if (data.id === socket.id) {
      skills.mass = 0;
      skills.acceleration = 0;
      skills.shockwave = 0;
      skills.freePoints = 0;
      skills.currentLevel = 0;

      // Update the skill UI to reflect the reset
      updateSkillUI();

      // Refresh the player's attributes and UI
      updatePlayerAttributes();
      updatePlayerLevel(0); // Reset level and free points
      currentPlayerContainer.innerHTML = `<strong>Your Info:</strong><br>
        Name: ${playerName || 'Player'}<br>
        Score: 10<br>
        Position: (0, 0)`; // Reset position and score in the UI

      // Reset the skill labels in the skill UI
      skillContainer.querySelectorAll('div').forEach((skillElement) => {
        const skillName = skillElement.textContent.split(':')[0].toLowerCase();
        if (skills[skillName] !== undefined) {
          skillElement.textContent = `${skillName.charAt(0).toUpperCase() + skillName.slice(1)}: 0`;
        }
      });
    }
  }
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
    cameraContainer.addChild(particle); // Add to the camera container
  }

  // Animate particles
  const particleInterval = setInterval(() => {
    particles.forEach((particle, index) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.alpha -= 0.05; // Fade out
      if (particle.alpha <= 0) {
        cameraContainer.removeChild(particle);
        particles.splice(index, 1);
      }
    });
    if (particles.length === 0) {
      clearInterval(particleInterval);
    }
  }, 16);
}

// Listen for AI death (disintegration effect)
socket.on('aiDied', (data) => {
  const dot = playerContainer.children.find((child) => child.aiId === data.id);
  if (dot) {
    createDisintegrationEffect(dot, data.color); // Use the AI's color for the effect

    // Remove the AI's dot from the screen
    playerContainer.removeChild(dot);
  }
});

// Function to create a shockwave animation
function createShockwaveAnimation(x, y, color) {
  const shockwave = new PIXI.Graphics();
  shockwave.lineStyle(4, PIXI.utils.string2hex(color || 0xffffff), 0.8); // Use the provided color
  shockwave.drawCircle(0, 0, 10); // Start with a small circle
  shockwave.x = x;
  shockwave.y = y;
  cameraContainer.addChild(shockwave);

  let scale = 1;
  const interval = setInterval(() => {
    scale += 0.5; // Expand the shockwave
    shockwave.scale.set(scale);
    shockwave.alpha -= 0.05; // Gradually fade out
    if (shockwave.alpha <= 0) {
      cameraContainer.removeChild(shockwave);
      clearInterval(interval);
    }
  }, 16); // Run at ~60 FPS
}

// Listen for shockwave events from the server
socket.on('shockwave', (data) => {
  createShockwaveAnimation(data.x, data.y, data.color);
});

let shockwaveCooldown = 0; // Cooldown timer for the shockwave ability
const maxShockwaveCooldown = 300; // Maximum cooldown (e.g., 5 seconds)

// Listen for the spacebar to activate the shockwave
kd.SPACE.down(() => {
  if (shockwaveCooldown <= 0) {
    const currentPlayer = players[socket.id];
    if (currentPlayer) {
      const attributes = calculatePlayerAttributes();
      socket.emit('shockwave', {
        x: currentPlayer.x,
        y: currentPlayer.y,
        radius: attributes.shockwaveRadius,
        strength: attributes.shockwaveStrength,
      });
      shockwaveCooldown = maxShockwaveCooldown; // Reset cooldown
    }
  }
});

// Update the cooldown timer
function updateShockwaveCooldown() {
  if (shockwaveCooldown > 0) {
    shockwaveCooldown -= 1;
  }
}

// Add cooldown update to the game loop
kd.run(() => {
  kd.tick();
  updateBackgroundParticles(); // Update background particles
  updateShockwaveCooldown(); // Update shockwave cooldown
  updateMinimap(); // Update the minimap
  updateDirectionalArrows(); // Update directional arrows
  socket.emit('move', movement); // Emit movement to server
});

const gasGiants = []; // Array to store gas giants

// Function to generate a star shape
function generateStarShape(radius, spikes, innerRadiusFactor) {
  const points = [];
  const angleStep = Math.PI / spikes;

  for (let i = 0; i < spikes * 2; i++) {
    const angle = i * angleStep;
    const r = i % 2 === 0 ? radius : radius * innerRadiusFactor; // Alternate between outer and inner radius
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    points.push(x, y);
  }

  return points;
}

// Function to render gas giants
function renderGasGiants(data) {
  data.forEach((giant) => {
    const gasGiant = new PIXI.Graphics();
    gasGiant.beginFill(0xFF4500); // Dark orange color

    // Generate and draw the star shape with more spikes and shorter tips
    const starPoints = generateStarShape(giant.radius, giant.spikes, giant.innerRadiusFactor);
    gasGiant.drawPolygon(starPoints);

    gasGiant.endFill();
    gasGiant.x = giant.x; // Set the x position
    gasGiant.y = giant.y; // Set the y position
    cameraContainer.addChild(gasGiant); // Add to the camera container for rendering
    gasGiants.push(gasGiant); // Store the gas giant for future reference
  });
}
