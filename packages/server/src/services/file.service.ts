import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/database.js';
import { config } from '../config/index.js';
import { AppError } from '../utils/errors.js';
import type { FileRecord } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOAD_DIR = path.resolve(__dirname, '../..', config.upload.dir);
const CHUNK_DIR = path.join(UPLOAD_DIR, 'chunks');

export interface InitUploadInput {
  fileName: string;
  fileSize: number;
  mimeType: string;
  hash: string;
  totalChunks: number;
}

export interface InitUploadResult {
  fileId: number;
  uploadedChunks: number[];
  chunkSize: number;
  instantUpload: boolean;
}

export interface FileInfo {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  name: string;
  size: number;
  mimeType: string;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export class FileService {
  async initUpload(uploaderId: number, input: InitUploadInput): Promise<InitUploadResult> {
    const { fileName, fileSize, mimeType, hash, totalChunks } = input;

    // Check for instant upload (same hash exists)
    const existingFile = await db.queryOne<FileRecord>(
      `SELECT id, path, thumbnail_path FROM files WHERE hash = ? AND upload_status = 'completed'`,
      [hash]
    );

    if (existingFile) {
      // Create a new file record pointing to the same physical file
      const ext = path.extname(fileName);
      const storedName = `${uuidv4()}${ext}`;
      const filePath = this.getFilePath(mimeType, storedName);

      const result = await db.insert(
        `INSERT INTO files (uploader_id, original_name, stored_name, mime_type, size, path, thumbnail_path, hash, upload_status, total_chunks, uploaded_chunks, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', 1, 1, NOW())`,
        [uploaderId, fileName, storedName, mimeType, fileSize, existingFile.path, existingFile.thumbnail_path, hash]
      );

      return {
        fileId: result.insertId,
        uploadedChunks: Array.from({ length: totalChunks }, (_, i) => i),
        chunkSize: config.upload.chunkSize,
        instantUpload: true,
      };
    }

    // Create new file record
    const ext = path.extname(fileName);
    const storedName = `${uuidv4()}${ext}`;
    const filePath = this.getFilePath(mimeType, storedName);

    const result = await db.insert(
      `INSERT INTO files (uploader_id, original_name, stored_name, mime_type, size, path, hash, upload_status, total_chunks, uploaded_chunks)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0)`,
      [uploaderId, fileName, storedName, mimeType, fileSize, filePath, hash, totalChunks]
    );

    const fileId = result.insertId;

    // Create chunk directory
    const chunkDir = path.join(CHUNK_DIR, fileId.toString());
    await fs.mkdir(chunkDir, { recursive: true });

    // Check for existing chunks (resume upload)
    const uploadedChunks = await db.query<{ chunk_index: number }>(
      'SELECT chunk_index FROM file_chunks WHERE file_id = ? AND uploaded = TRUE',
      [fileId]
    );

    return {
      fileId,
      uploadedChunks: uploadedChunks.map(c => c.chunk_index),
      chunkSize: config.upload.chunkSize,
      instantUpload: false,
    };
  }

  async uploadChunk(fileId: number, chunkIndex: number, chunkData: Buffer, chunkHash: string): Promise<{ chunkIndex: number; uploaded: boolean; progress: number }> {
    // Get file info
    const file = await db.queryOne<FileRecord>(
      'SELECT * FROM files WHERE id = ?',
      [fileId]
    );

    if (!file) {
      throw new AppError('File not found', 'FILE_NOT_FOUND', 404);
    }

    if (file.upload_status === 'completed') {
      throw new AppError('File already completed', 'FILE_COMPLETED', 400);
    }

    // Verify chunk hash
    const calculatedHash = crypto.createHash('md5').update(chunkData).digest('hex');
    if (calculatedHash !== chunkHash) {
      throw new AppError('Chunk hash mismatch', 'CHUNK_HASH_MISMATCH', 400);
    }

    // Save chunk
    const chunkPath = path.join(CHUNK_DIR, fileId.toString(), `chunk_${chunkIndex}`);
    await fs.writeFile(chunkPath, chunkData);

    // Record chunk
    await db.query(
      `INSERT INTO file_chunks (file_id, chunk_index, chunk_hash, size, temp_path, uploaded)
       VALUES (?, ?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE uploaded = TRUE, chunk_hash = ?, size = ?`,
      [fileId, chunkIndex, chunkHash, chunkData.length, chunkPath, chunkHash, chunkData.length]
    );

    // Update uploaded chunks count
    const countResult = await db.queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM file_chunks WHERE file_id = ? AND uploaded = TRUE',
      [fileId]
    );

    const uploadedCount = countResult?.count || 0;

    await db.update(
      `UPDATE files SET uploaded_chunks = ?, upload_status = 'uploading' WHERE id = ?`,
      [uploadedCount, fileId]
    );

    const progress = Math.round((uploadedCount / file.total_chunks) * 100);

    return {
      chunkIndex,
      uploaded: true,
      progress,
    };
  }

  async completeUpload(fileId: number): Promise<FileInfo> {
    const file = await db.queryOne<FileRecord>(
      'SELECT * FROM files WHERE id = ?',
      [fileId]
    );

    if (!file) {
      throw new AppError('File not found', 'FILE_NOT_FOUND', 404);
    }

    // Verify all chunks uploaded
    const countResult = await db.queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM file_chunks WHERE file_id = ? AND uploaded = TRUE',
      [fileId]
    );

    const uploadedCount = countResult?.count || 0;

    if (uploadedCount < file.total_chunks) {
      throw new AppError('Not all chunks uploaded', 'CHUNKS_INCOMPLETE', 400);
    }

    // Merge chunks
    const finalPath = path.join(UPLOAD_DIR, file.path);
    await fs.mkdir(path.dirname(finalPath), { recursive: true });

    const writeStream = createWriteStream(finalPath);

    for (let i = 0; i < file.total_chunks; i++) {
      const chunkPath = path.join(CHUNK_DIR, fileId.toString(), `chunk_${i}`);
      const chunkData = await fs.readFile(chunkPath);
      writeStream.write(chunkData);
    }

    await new Promise<void>((resolve, reject) => {
      writeStream.end((err: Error | null) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Generate thumbnail and get media info
    let thumbnailPath: string | null = null;
    let mediaInfo: { width?: number; height?: number; duration?: number } = {};

    try {
      if (file.mime_type.startsWith('image/')) {
        thumbnailPath = await this.generateImageThumbnail(finalPath, file.stored_name);
        mediaInfo = await this.getImageInfo(finalPath);
      }
      // Note: Video thumbnail generation requires ffmpeg, skipped for now
    } catch (error) {
      console.error('Failed to process media:', error);
    }

    // Update file record
    await db.update(
      `UPDATE files SET
        upload_status = 'completed',
        thumbnail_path = ?,
        width = ?,
        height = ?,
        duration = ?,
        completed_at = NOW()
       WHERE id = ?`,
      [thumbnailPath, mediaInfo.width || null, mediaInfo.height || null, mediaInfo.duration || null, fileId]
    );

    // Clean up chunks
    const chunkDir = path.join(CHUNK_DIR, fileId.toString());
    await fs.rm(chunkDir, { recursive: true, force: true });
    await db.delete('DELETE FROM file_chunks WHERE file_id = ?', [fileId]);

    return {
      id: fileId,
      url: `/uploads/${file.path}`,
      thumbnailUrl: thumbnailPath ? `/uploads/${thumbnailPath}` : null,
      name: file.original_name,
      size: file.size,
      mimeType: file.mime_type,
      width: mediaInfo.width || null,
      height: mediaInfo.height || null,
      duration: mediaInfo.duration || null,
    };
  }

  async getUploadStatus(fileId: number): Promise<{
    fileId: number;
    status: string;
    totalChunks: number;
    uploadedChunks: number[];
    progress: number;
  }> {
    const file = await db.queryOne<FileRecord>(
      'SELECT id, upload_status, total_chunks, uploaded_chunks FROM files WHERE id = ?',
      [fileId]
    );

    if (!file) {
      throw new AppError('File not found', 'FILE_NOT_FOUND', 404);
    }

    const chunks = await db.query<{ chunk_index: number }>(
      'SELECT chunk_index FROM file_chunks WHERE file_id = ? AND uploaded = TRUE ORDER BY chunk_index',
      [fileId]
    );

    return {
      fileId: file.id,
      status: file.upload_status,
      totalChunks: file.total_chunks,
      uploadedChunks: chunks.map(c => c.chunk_index),
      progress: Math.round((file.uploaded_chunks / file.total_chunks) * 100),
    };
  }

  async getFileById(fileId: number): Promise<FileInfo> {
    const file = await db.queryOne<FileRecord>(
      'SELECT * FROM files WHERE id = ? AND upload_status = ?',
      [fileId, 'completed']
    );

    if (!file) {
      throw new AppError('File not found', 'FILE_NOT_FOUND', 404);
    }

    return {
      id: file.id,
      url: `/uploads/${file.path}`,
      thumbnailUrl: file.thumbnail_path ? `/uploads/${file.thumbnail_path}` : null,
      name: file.original_name,
      size: file.size,
      mimeType: file.mime_type,
      width: file.width,
      height: file.height,
      duration: file.duration,
    };
  }

  async deleteFile(fileId: number, userId: number): Promise<void> {
    const file = await db.queryOne<FileRecord>(
      'SELECT * FROM files WHERE id = ?',
      [fileId]
    );

    if (!file) {
      throw new AppError('File not found', 'FILE_NOT_FOUND', 404);
    }

    if (file.uploader_id !== userId) {
      throw new AppError('Not authorized to delete this file', 'FORBIDDEN', 403);
    }

    // Delete physical files
    try {
      const filePath = path.join(UPLOAD_DIR, file.path);
      await fs.unlink(filePath);

      if (file.thumbnail_path) {
        const thumbPath = path.join(UPLOAD_DIR, file.thumbnail_path);
        await fs.unlink(thumbPath);
      }
    } catch {
      // Ignore file not found errors
    }

    // Delete database record
    await db.delete('DELETE FROM files WHERE id = ?', [fileId]);
  }

  private getFilePath(mimeType: string, storedName: string): string {
    let subDir = 'files';
    if (mimeType.startsWith('image/')) subDir = 'images';
    else if (mimeType.startsWith('video/')) subDir = 'videos';
    else if (mimeType.startsWith('audio/')) subDir = 'audio';

    return `${subDir}/${storedName}`;
  }

  private async generateImageThumbnail(filePath: string, storedName: string): Promise<string> {
    try {
      const sharp = (await import('sharp')).default;
      const thumbName = storedName.replace(/(\.[^.]+)$/, '_thumb$1');
      const thumbPath = `images/thumbnails/${thumbName}`;
      const fullThumbPath = path.join(UPLOAD_DIR, thumbPath);

      await fs.mkdir(path.dirname(fullThumbPath), { recursive: true });

      await sharp(filePath)
        .resize(200, 200, { fit: 'cover' })
        .toFile(fullThumbPath);

      return thumbPath;
    } catch (error) {
      console.error('Failed to generate thumbnail:', error);
      return null as any;
    }
  }

  private async getImageInfo(filePath: string): Promise<{ width: number; height: number }> {
    try {
      const sharp = (await import('sharp')).default;
      const metadata = await sharp(filePath).metadata();
      return { width: metadata.width || 0, height: metadata.height || 0 };
    } catch {
      return { width: 0, height: 0 };
    }
  }
}

export const fileService = new FileService();
