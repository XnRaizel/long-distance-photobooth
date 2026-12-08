import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { HttpError } from '../errors.js';
import { photosUpload, stripUpload } from '../upload.js';
import { getSessionRow, removeFiles, supabase, toDto, uploadPublic, type SessionRow } from '../supabase.js';
import { FILTERS, LAYOUTS, TEMPLATES, type LayoutId, assertPhotoCount, assertValidId, cleanName, isLayoutId, makeId, makeSuffix, pickOption, sniffImage } from '../validation.js';

export const sessionsRouter = Router();

const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30, // uploads per IP per hour
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many uploads from your network. Please wait a bit and try again.' },
});

/** Validate + upload 4 photos in parallel. Returns public URLs (in order) and storage paths. */
async function uploadPhotos(files: Express.Multer.File[], prefix: string) {
  const types = files.map((f) => sniffImage(f.buffer));
  if (types.some((t) => !t)) throw new HttpError(415, 'One of the photos is not a valid JPEG/PNG image.');
  const paths = files.map((_, i) => `${prefix}-${i + 1}.${types[i]!.ext}`);
  try {
    const urls = await Promise.all(files.map((f, i) => uploadPublic(paths[i], f.buffer, types[i]!.mime)));
    return { urls, paths };
  } catch (err) {
    await removeFiles(paths);
    throw err;
  }
}

// Person A creates a session with their photos (count depends on layout).
sessionsRouter.post('/', writeLimiter, photosUpload, async (req, res) => {
  const name = cleanName(req.body?.name);
  const rawLayout: unknown = req.body?.layout;
  const layout: LayoutId = isLayoutId(rawLayout) ? rawLayout : 'strip';
  assertPhotoCount(req.files, LAYOUTS[layout]);
  const id = makeId();
  const { urls, paths } = await uploadPhotos(req.files, `${id}/a`);

  const { error } = await supabase.from('sessions').insert({
    id,
    name_a: name,
    photos_a: urls,
    photos_b: [],
    status: 'waiting',
    filter: pickOption(req.body?.filter, FILTERS, 'bw'),
    template: pickOption(req.body?.template, TEMPLATES, 'classic'),
    layout,
  });
  if (error) {
    await removeFiles(paths);
    throw new Error(`DB insert failed: ${error.message}`);
  }
  res.status(201).json({ id });
});

sessionsRouter.get('/:id', async (req, res) => {
  assertValidId(req.params.id);
  const row = await getSessionRow(req.params.id);
  if (!row) throw new HttpError(404, 'Photo strip not found. Check the link?');
  res.set('Cache-Control', 'no-store').json(toDto(row));
});

// Person B adds their photos (same count as A's). Only works once.
sessionsRouter.post('/:id/complete', writeLimiter, photosUpload, async (req, res) => {
  assertValidId(req.params.id);
  const id = req.params.id;
  const name = cleanName(req.body?.name);

  const row = await getSessionRow(id);
  if (!row) throw new HttpError(404, 'Photo strip not found.');
  if (row.status === 'complete') throw new HttpError(409, 'This strip is already finished.');
  assertPhotoCount(req.files, row.photos_a.length);

  // Unique prefix per attempt so two people racing can't overwrite each other's files.
  const { urls, paths } = await uploadPhotos(req.files, `${id}/b-${makeSuffix()}`);

  // Conditional update = atomic "only if still waiting".
  const { data, error } = await supabase
    .from('sessions')
    .update({ name_b: name, photos_b: urls, status: 'complete' })
    .eq('id', id)
    .eq('status', 'waiting')
    .select()
    .maybeSingle();
  if (error || !data) {
    await removeFiles(paths);
    if (error) throw new Error(`DB update failed: ${error.message}`);
    throw new HttpError(409, 'Someone else just finished this strip.');
  }
  res.json(toDto(data as SessionRow));
});

// Save the finished strip PNG (built in the browser). Only once per session.
sessionsRouter.post('/:id/strip', writeLimiter, stripUpload, async (req, res) => {
  assertValidId(req.params.id);
  const id = req.params.id;
  if (!req.file) throw new HttpError(400, 'Missing "strip" file.');
  if (sniffImage(req.file.buffer)?.mime !== 'image/png') throw new HttpError(415, 'The strip must be a PNG.');

  const row = await getSessionRow(id);
  if (!row) throw new HttpError(404, 'Photo strip not found.');
  if (row.status !== 'complete') throw new HttpError(409, 'This strip is not finished yet.');
  if (row.final_strip_url) {
    res.json({ finalStripUrl: row.final_strip_url });
    return;
  }

  const url = await uploadPublic(`${id}/strip.png`, req.file.buffer, 'image/png', true);
  const { error } = await supabase
    .from('sessions')
    .update({ final_strip_url: url })
    .eq('id', id)
    .is('final_strip_url', null);
  if (error) throw new Error(`DB update failed: ${error.message}`);
  res.json({ finalStripUrl: url });
});
