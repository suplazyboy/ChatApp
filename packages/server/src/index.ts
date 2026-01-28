import { createServer } from 'http';
import { app } from './app.js';
import { config } from './config/index.js';
import { db } from './config/database.js';
import { WebSocketService } from './websocket/index.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  // Test database connection
  const dbConnected = await db.testConnection();
  if (!dbConnected) {
    console.error('Failed to connect to database. Exiting...');
    process.exit(1);
  }
  console.log('Database connected successfully');

  // Create upload directories
  const uploadDirs = [
    path.resolve(__dirname, '..', config.upload.dir),
    path.resolve(__dirname, '..', config.upload.dir, 'chunks'),
    path.resolve(__dirname, '..', config.upload.dir, 'images'),
    path.resolve(__dirname, '..', config.upload.dir, 'images', 'thumbnails'),
    path.resolve(__dirname, '..', config.upload.dir, 'videos'),
    path.resolve(__dirname, '..', config.upload.dir, 'videos', 'thumbnails'),
    path.resolve(__dirname, '..', config.upload.dir, 'audio'),
    path.resolve(__dirname, '..', config.upload.dir, 'files'),
  ];

  for (const dir of uploadDirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`Created directory: ${dir}`);
    }
  }

  // Create HTTP server
  const server = createServer(app);

  // Initialize WebSocket server
  const wsService = new WebSocketService(server);
  console.log('WebSocket server initialized');

  // Store wsService in app for access in routes
  app.set('wsService', wsService);

  // Start server
  server.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
    console.log(`Environment: ${config.nodeEnv}`);
    console.log(`API: http://localhost:${config.port}/api`);
    console.log(`WebSocket: ws://localhost:${config.port}/ws`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\nShutting down...');
    server.close(async () => {
      await db.close();
      console.log('Server closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
