import { verifyStaff } from '../../_auth.js';
import { ensureTables, sendMockSms } from '../_db.js';

// Remove an entry. If an enrolled student leaves and someone is waitlisted,
// the next student is promoted automatically and notified by SMS (mock).
export async function onRequestDelete(context) {
  if (!(await verifyStaff(context))) {
    return Response.json({ message: 'Staff login required.' }, { status: 401 });
  }
  const db = context.env.DB;
  await ensureTables(db);
  const entry = await db.prepare('SELECT * FROM entries WHERE id = ?').bind(context.params.id).first();
  if (!entry) return Response.json({ message: 'Entry not found.' }, { status: 404 });
  await db.prepare('DELETE FROM entries WHERE id = ?').bind(entry.id).run();
  let promoted = null;
  if (entry.status === 'enrolled') {
    const next = await db.prepare(
      "SELECT * FROM entries WHERE class_id = ? AND status = 'waitlisted' ORDER BY created_at ASC LIMIT 1"
    ).bind(entry.class_id).first();
    if (next) {
      await db.prepare("UPDATE entries SET status = 'enrolled' WHERE id = ?").bind(next.id).run();
      const cls = await db.prepare('SELECT * FROM classes WHERE id = ?').bind(entry.class_id).first();
      const sms = await sendMockSms(db, next.phone,
        'Good news ' + next.student_name + '! A seat opened in ' + (cls ? cls.name : 'your class') +
        ' (' + (cls ? cls.schedule || '' : '') + '). You are now enrolled. Please confirm at the front desk.');
      promoted = { entry: { ...next, status: 'enrolled' }, sms };
    }
  }
  return Response.json({ message: 'Removed.', promoted });
}
