import { verifyStaff } from '../_auth.js';
import { ensureTables, clean, sendMockSms } from './_db.js';

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return Response.json({ message: 'Staff login required.' }, { status: 401 });
  }
  const db = context.env.DB;
  await ensureTables(db);
  const body = await context.request.json();
  const classId = clean(body.classId);
  const studentName = clean(body.studentName);
  const phone = clean(body.phone);
  if (!classId || !studentName || !phone) {
    return Response.json({ message: 'Missing required fields.' }, { status: 400 });
  }
  const cls = await db.prepare('SELECT * FROM classes WHERE id = ?').bind(classId).first();
  if (!cls) return Response.json({ message: 'Class not found.' }, { status: 404 });
  const enrolled = await db.prepare("SELECT COUNT(*) AS n FROM entries WHERE class_id = ? AND status = 'enrolled'")
    .bind(classId).first();
  const status = enrolled.n < cls.capacity ? 'enrolled' : 'waitlisted';
  const entry = {
    id: 'ENT-' + Date.now().toString(36).toUpperCase(),
    class_id: classId, student_name: studentName, phone, status,
    created_at: new Date().toISOString(),
  };
  await db.prepare('INSERT INTO entries (id, class_id, student_name, phone, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(entry.id, entry.class_id, entry.student_name, entry.phone, entry.status, entry.created_at).run();
  const message = status === 'enrolled'
    ? 'Hi ' + studentName + ', you are enrolled in ' + cls.name + ' (' + (cls.schedule || '') + '). See you in class!'
    : 'Hi ' + studentName + ', ' + cls.name + ' is full. You are on the waitlist and we will SMS you when a seat opens.';
  const sms = await sendMockSms(db, phone, message);
  return Response.json({ entry, sms }, { status: 201 });
}
