import { Router } from 'express';
import { conversationController } from '../controllers/conversation.controller.js';
import { messageController } from '../controllers/message.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', conversationController.list);
router.get('/:id', conversationController.getById);
router.post('/', conversationController.create);

// Messages within a conversation
router.get('/:id/messages', messageController.list);
router.put('/:id/read', messageController.markAsRead);

export { router as conversationRouter };
