import { verifyStaff } from '../_auth.js';
import { ensureTables, clean } from './_db.js';

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return Response.json({ message: 'Staff login required.' }, { status: 401 });
  }
  const db = context.env.DB;
  await ensureTables(db);
  const body = await context.request.json();
  const cls = {
    id: 'CLS-' + Date.now().toString(36).toUpperCase(),
    name: clean(body.name),
    instructor: clean(body.instructor),
    schedule: clean(body.schedule),
    capacity: Math.max(1, parseInt(body.capacity, 10) || 1),
    created_at: new Date().toISOString(),
  };
  if (!cls.name) return Response.json({ message: 'Class name is required.' }, { status: 400 });
  await db.prepare('INSERT INTO classes (id, name, instructor, schedule, capacity, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(cls.id, cls.name, cls.instructor, cls.schedule, cls.capacity, cls.created_at).run();
  return Response.json(cls, { status: 201 });
}
