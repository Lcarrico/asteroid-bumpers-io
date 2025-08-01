# Dot Bumper Game

Dot Bumper is a multiplayer online game where players compete in a dynamic arena filled with AI entities and obstacles. The game uses `Matter.js` for physics simulation and `Socket.IO` for real-time communication.

## Features
- Multiplayer gameplay with real-time updates.
- AI entities that interact with players.
- Dynamic arena with gas giants and obstacles.
- Customizable player attributes and abilities.

## Prerequisites
- Node.js (v16 or higher)
- Python (v3.6 or higher)

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd io-game-testing
   ```

2. Install dependencies for the server:
   ```bash
   cd server
   npm install
   ```

3. Install dependencies for the client:
   ```bash
   cd ../client
   npm install
   ```

## Running the Game

1. Start the server:
   ```bash
   cd server
   node server.js
   ```

2. Start the client:
   ```bash
   cd ../client
   python -m http.server
   ```

3. Open the game in your browser:
   - Replace `<your-ip-address>` with your local IP address.
   - Navigate to `http://<your-ip-address>:8000` in your browser.

## Configuration

### Updating IP Address
To run the game on your local network, update the server's IP address in the client code:
1. Open `client/main.js`.
2. Replace `localhost` with your local IP address in the `Socket.IO` connection URL.

### Port Configuration
- The server runs on port `3000` by default.
- The client runs on port `8000` by default.

## Screenshots

### Screenshot 1
![Screenshot 1](screenshot1.png)

### Screenshot 2
![Screenshot 2](screenshot2.png)

## Dependencies

### Server
- `express`: Web framework for Node.js.
- `matter-js`: Physics engine.
- `socket.io`: Real-time communication library.

### Client
- `keydrown`: Keyboard input library.
- `matter-js`: Physics engine.
- `socket.io-client`: Real-time communication library.

## Development

### Running in Development Mode
1. Start the server:
   ```bash
   cd server
   node server.js
   ```

2. Start the client in development mode:
   ```bash
   cd ../client
   npm run dev
   ```

3. Open the game in your browser:
   - Replace `<your-ip-address>` with your local IP address.
   - Navigate to `http://<your-ip-address>:5173` in your browser.

## License
This project is licensed under the MIT License.