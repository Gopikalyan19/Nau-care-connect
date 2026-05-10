import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { addSessionNote, getSessionNotes } from '../controllers/sessionController.js';
const router = express.Router();
router.post('/add', verifyToken, addSessionNote);        // frontend calls /sessions/add
router.post('/notes', verifyToken, addSessionNote);      // legacy alias
router.get('/notes/:request_id', verifyToken, getSessionNotes);
export default router;
