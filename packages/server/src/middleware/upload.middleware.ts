import multer from 'multer';
import { config } from '../config/index.js';

// Memory storage for chunk uploads
const storage = multer.memoryStorage();

export const chunkUpload = multer({
  storage,
  limits: {
    fileSize: config.upload.chunkSize * 1.1, // Allow 10% extra for overhead
  },
});
