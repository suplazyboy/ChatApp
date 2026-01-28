import { Response, NextFunction } from 'express';
import { fileService } from '../services/file.service.js';
import { sendSuccess } from '../utils/response.js';
import type { AuthenticatedRequest } from '../types/index.js';

export class FileController {
  async initUpload(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await fileService.initUpload(req.user!.id, req.body);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async uploadChunk(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = parseInt(req.params.id);
      const chunkIndex = parseInt(req.body.chunkIndex);
      const chunkHash = req.body.hash;

      if (!req.file) {
        res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No chunk data' } });
        return;
      }

      const result = await fileService.uploadChunk(fileId, chunkIndex, req.file.buffer, chunkHash);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async completeUpload(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = parseInt(req.params.id);
      const result = await fileService.completeUpload(fileId);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getStatus(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = parseInt(req.params.id);
      const result = await fileService.getUploadStatus(fileId);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getFile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = parseInt(req.params.id);
      const file = await fileService.getFileById(fileId);
      sendSuccess(res, { file });
    } catch (error) {
      next(error);
    }
  }

  async deleteFile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = parseInt(req.params.id);
      await fileService.deleteFile(fileId, req.user!.id);
      sendSuccess(res, null, 'File deleted');
    } catch (error) {
      next(error);
    }
  }
}

export const fileController = new FileController();
