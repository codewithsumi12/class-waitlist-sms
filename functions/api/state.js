import { verifyStaff } from '../_auth.js';
import { ensureTables } from './_db.js';

export async function onRequestGet(context) {
  if (!(await verifyStaff(context))) {
    return Response.json({ message: 'Staff login required.' }, { status: 401 });
  }
  const db = context.env.DB;
  await ensureTables(db);
  const classes = (await db.prepare('SELECT * FROM classes ORDER BY created_at DESC').all()).results;
  const entries = (await db.prepare('SELECT * FROM entries ORDER BY created_at ASC').all()).results;
  const sms = (await db.prepare('SELECT * FROM sms_log ORDER BY created_at DESC LIMIT 50').all()).results;
  return Response.json({ classes, entries, sms });
}
