import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get('/', userController.search);
router.get('/:id', userController.getById);
router.put('/profile', userController.updateProfile);
router.put('/password', userController.updatePassword);

export { router as userRouter };
