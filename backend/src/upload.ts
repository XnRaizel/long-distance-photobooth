import multer from 'multer';
import { config } from './config.js';
import { HttpError } from './errors.js';

const ALLOWED = ['image/jpeg', 'image/png'];

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (ALLOWED.includes(file.mimetype)) cb(null, true);
  else cb(new HttpError(415, 'Only JPEG or PNG images are allowed.'));
};

/** 1-9 photos (depends on layout) in the "photos" field, kept in memory (never touch disk). */
export const photosUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxPhotoBytes, files: 9, fields: 8, fieldSize: 1024 },
  fileFilter,
}).array('photos', 9);

/** One finished strip PNG in the "strip" field. */
export const stripUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxStripBytes, files: 1, fields: 2, fieldSize: 1024 },
  fileFilter,
}).single('strip');
