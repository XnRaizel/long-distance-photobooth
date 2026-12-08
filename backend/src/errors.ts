import type { ErrorRequestHandler } from 'express';
import multer from 'multer';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof multer.MulterError) {
    const messages: Partial<Record<string, [number, string]>> = {
      LIMIT_FILE_SIZE: [413, 'File too large. Photos must be under 2 MB (strip under 8 MB).'],
      LIMIT_FILE_COUNT: [400, 'Too many files (max 9 photos).'],
      LIMIT_UNEXPECTED_FILE: [400, `Unexpected file field "${err.field ?? ''}".`],
      LIMIT_FIELD_VALUE: [400, 'A form field is too long.'],
    };
    const [status, message] = messages[err.code] ?? [400, err.message];
    res.status(status).json({ error: message });
    return;
  }
  console.error('[error]', err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
};
