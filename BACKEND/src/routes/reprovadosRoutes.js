import express from 'express';
import { getReprovados, syncReprovados, geolocalizarCeps } from '../controllers/reprovadosController.js';
import { requireStoreId } from '../middlewares/requireStoreId.js';

const router = express.Router();

router.use(requireStoreId);

router.get('/', getReprovados);
router.post('/sync', syncReprovados);
router.post('/geolocalizar', geolocalizarCeps);

export default router;
