import { Router } from 'express';
import { fileController } from '../controllers/file.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { chunkUpload } from '../middleware/upload.middleware.js';

const router = Router();

router.use(authenticate);

router.post('/init', fileController.initUpload);
router.post('/:id/chunk', chunkUpload.single('chunk'), fileController.uploadChunk);
router.post('/:id/complete', fileController.completeUpload);
router.get('/:id/status', fileController.getStatus);
router.get('/:id', fileController.getFile);
router.delete('/:id', fileController.deleteFile);

export { router as fileRouter };
