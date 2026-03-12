import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import searchController from '../controllers/searchController';

const router = Router();

router.use(authenticate);

router.get('/', searchController.globalSearch.bind(searchController));

export default router;
