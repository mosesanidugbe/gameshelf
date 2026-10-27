import { Router } from 'express';
import {
  addGame,
  getGameDetails,
  getLibrary,
  removeLibraryEntry,
  searchGames,
  updateLibraryEntry,
} from '../controllers/library.controller.js';

const router = Router();

router.get('/search', searchGames);
router.get('/details/:providerGameId', getGameDetails);
router.get('/', getLibrary);
router.post('/', addGame);
router.patch('/:entryId', updateLibraryEntry);
router.delete('/:entryId', removeLibraryEntry);

export default router;
