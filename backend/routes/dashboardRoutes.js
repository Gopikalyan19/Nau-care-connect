import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { getRoleDashboard, changeRequestStatus, assignRequestToUser, updateUserStatus } from '../controllers/dashboardController.js';

const router = express.Router();
router.use(verifyToken);
router.get('/', getRoleDashboard);
router.put('/requests/:id/status', changeRequestStatus);
router.put('/requests/:id/assign', assignRequestToUser);
router.put('/users/:id/status', updateUserStatus);

export default router;
