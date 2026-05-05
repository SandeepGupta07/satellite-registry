import { Router } from 'express';
import v1Router from './v1/index.js';

const router = Router();

// Mount versioned API namespaces
router.use('/v1', v1Router);

// Future: router.use('/v2', v2Router);

export default router;
