import express from 'express';
import { requireDeveloper, getDevStoresHealth } from '../controllers/devController.js';

const router = express.Router();

router.get('/stores-health', requireDeveloper, getDevStoresHealth);

export default router;
