import { Router } from 'express';
import {
  getCurrentUser,
  login,
  logout,
  register,
  requestEmailVerification,
  updateUsername,
  verifyEmail,
} from '../controllers/auth.controller.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', getCurrentUser);
router.patch('/username', updateUsername);
router.post('/email-verification', requestEmailVerification);
router.post('/verify-email', verifyEmail);
router.post('/logout', logout);

export default router;
