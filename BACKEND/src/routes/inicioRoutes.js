import express from 'express';
import { getInicioOverview, toggleInicioFavorito } from '../controllers/inicioController.js';
import { requireStoreId } from '../middlewares/requireStoreId.js';

const router = express.Router();

// Rotas protegidas por JWT (requireAuth aplicado no server.js) + isolamento Multi-Tenant (requireStoreId)
router.get('/', requireStoreId, getInicioOverview);
router.post('/favoritos', requireStoreId, toggleInicioFavorito);

export default router;
