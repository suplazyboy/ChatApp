import { Router } from 'express';
import { groupController } from '../controllers/group.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.post('/', groupController.create);
router.get('/:id', groupController.getById);
router.put('/:id', groupController.update);
router.delete('/:id', groupController.delete);

router.get('/:id/members', groupController.getMembers);
router.post('/:id/members', groupController.addMember);
router.delete('/:id/members/:userId', groupController.removeMember);
router.put('/:id/members/:userId/role', groupController.updateMemberRole);

router.post('/:id/leave', groupController.leave);
router.post('/join/:inviteCode', groupController.joinByInviteCode);

export { router as groupRouter };
