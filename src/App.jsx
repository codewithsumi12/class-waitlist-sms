import { useEffect, useState } from 'react';
import { auth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from './firebase.js';

function sanitize(text) {
  return text.replace(/[<>"'`]/g, '').trim();
}

function track(action, detail) {
  console.log('[Analytics] User interacted with Class Waitlist SMS Notification Job (Twilio Mock)', action, detail);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [entries, setEntries] = useState([]);
  const [smsLog, setSmsLog] = useState([]);
  const [toast, setToast] = useState('');
  const [classForm, setClassForm] = useState({ name: '', instructor: '', schedule: '', capacity: 2 });
  const [studentForm, setStudentForm] = useState({ classId: '', studentName: '', phone: '' });
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState('');

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u);
    setAuthReady(true);
  }), []);

  async function authHeaders() {
    if (!auth.currentUser) return {};
    return { Authorization: 'Bearer ' + (await auth.currentUser.getIdToken()) };
  }

  async function loadState() {
    setLoading(true);
    try {
      const res = await fetch('/api/state', { headers: await authHeaders() });
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setClasses(data.classes);
      setEntries(data.entries);
      setSmsLog(data.sms);
      if (data.classes.length && !studentForm.classId) {
        setStudentForm((f) => ({ ...f, classId: data.classes[0].id }));
      }
    } catch {
      // Static hosting fallback: start empty, data stays in memory.
      setClasses([]);
      setEntries([]);
      setSmsLog([]);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (user) loadState();
  }, [user]);

  function showToast(text) {
    setToast(text);
    setTimeout(() => setToast(''), 4000);
  }

  async function googleLogin() {
    setLoginError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      track('staff_google_login', {});
    } catch {
      setLoginError('Google sign-in was cancelled or failed. Please try again.');
    }
  }

  async function addClass(event) {
    event.preventDefault();
    const next = {};
    if (!classForm.name.trim()) next.className = 'Class name is required.';
    if (!classForm.capacity || Number(classForm.capacity) < 1) next.capacity = 'Capacity must be at least 1.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const headers = await authHeaders();
    const res = await fetch('/api/classes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        name: sanitize(classForm.name),
        instructor: sanitize(classForm.instructor),
        schedule: sanitize(classForm.schedule),
        capacity: Number(classForm.capacity),
      }),
    }).catch(() => null);
    if (res && res.ok) {
      const cls = await res.json();
      setClasses([cls, ...classes]);
      setStudentForm((f) => ({ ...f, classId: cls.id }));
      setClassForm({ name: '', instructor: '', schedule: '', capacity: 2 });
      showToast('Class added: ' + cls.name);
      track('class_added', { classId: cls.id });
    } else {
      showToast('Could not add class. Please try again.');
    }
  }

  async function addStudent(event) {
    event.preventDefault();
    const next = {};
    if (!studentForm.classId) next.studentClass = 'Please select a class.';
    if (!studentForm.studentName.trim()) next.studentName = 'Student name is required.';
    if (!/^[+\d][\d\s-]{7,}$/.test(studentForm.phone.trim())) next.phone = 'Enter a valid phone number.';
    setErrors(next);
    if (Object.keys(next).length) {
      track('validation_failed', { fields: Object.keys(next) });
      return;
    }
    const headers = await authHeaders();
    const res = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        classId: studentForm.classId,
        studentName: sanitize(studentForm.studentName),
        phone: sanitize(studentForm.phone),
      }),
    }).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      setEntries([...entries, data.entry]);
      setSmsLog([data.sms, ...smsLog]);
      setStudentForm((f) => ({ ...f, studentName: '', phone: '' }));
      showToast(
        data.entry.status === 'enrolled'
          ? data.entry.student_name + ' enrolled. SMS sent (mock).'
          : data.entry.student_name + ' added to waitlist. SMS sent (mock).'
      );
      track('student_added', { status: data.entry.status });
    } else {
      showToast('Could not add student. Please try again.');
    }
  }

  async function removeEntry(entry) {
    const headers = await authHeaders();
    const res = await fetch('/api/entries/' + entry.id, { method: 'DELETE', headers }).catch(() => null);
    if (res && res.ok) {
      const data = await res.json();
      let list = entries.filter((e) => e.id !== entry.id);
      if (data.promoted) {
        list = list.map((e) => (e.id === data.promoted.entry.id ? data.promoted.entry : e));
        setSmsLog([data.promoted.sms, ...smsLog]);
        showToast(data.promoted.entry.student_name + ' promoted from waitlist. SMS sent (mock).');
      } else {
        showToast(entry.student_name + ' removed.');
      }
      setEntries(list);
      track('entry_removed', { promoted: Boolean(data.promoted) });
    }
  }

  const enrolledCount = entries.filter((e) => e.status === 'enrolled').length;
  const waitlistCount = entries.filter((e) => e.status === 'waitlisted').length;
  const visibleClasses = classes.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  if (!authReady) {
    return (
      <div className="page">
        <main className="content">
          <div className="state" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Loading…</p>
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">SMS</div>
            <div>
              <h1>Class Waitlist SMS Notification</h1>
              <p>Waitlist management with automatic SMS alerts</p>
            </div>
          </div>
        </header>
        <main className="content">
          <section className="panel verify" aria-labelledby="login-heading">
            <h2 id="login-heading">Staff Login</h2>
            <p className="muted">Sign in with your Google account to manage class waitlists.</p>
            {loginError && <p className="error" role="alert">{loginError}</p>}
            <button type="button" className="primary" onClick={googleLogin}>
              Sign in with Google
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-mark big" aria-hidden="true">SMS</div>
        <h1>Class Waitlist</h1>
        <p className="side-sub">SMS Notification Job</p>
        <nav className="side-nav" aria-label="Sections">
          <a href="#classes-heading">Classes &amp; Waitlists</a>
          <a href="#sms-heading">SMS Log</a>
          <a href="#class-heading">Add Class</a>
          <a href="#student-heading">Add Student</a>
        </nav>
        <div className="side-stats">
          <div><strong>{classes.length}</strong><span>Classes</span></div>
          <div><strong>{enrolledCount}</strong><span>Enrolled</span></div>
          <div><strong>{waitlistCount}</strong><span>Waitlisted</span></div>
        </div>
        <div className="side-user">
          <strong>{user.email}</strong>
          <span>Staff account</span>
          <button type="button" className="logout" onClick={() => signOut(auth)}>
            Logout
          </button>
        </div>
      </aside>

      <main className="content main-area">
        <div className="layout">
          <div>
            <section className="panel" aria-labelledby="class-heading">
              <div className="panel-head">
                <h2 id="class-heading">Add Class</h2>
                <p>Set seats once</p>
              </div>
              <form onSubmit={addClass} noValidate>
                <label htmlFor="className">Class name *</label>
                <input id="className" type="text" value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  aria-invalid={Boolean(errors.className)}
                  className={errors.className ? 'invalid' : ''}
                  placeholder="e.g. Yoga Morning Batch" />
                {errors.className && <p className="error" role="alert">{errors.className}</p>}

                <label htmlFor="instructor">Instructor</label>
                <input id="instructor" type="text" value={classForm.instructor}
                  onChange={(e) => setClassForm({ ...classForm, instructor: e.target.value })}
                  placeholder="e.g. Ms. Ananya" />

                <div className="row">
                  <div>
                    <label htmlFor="schedule">Schedule</label>
                    <input id="schedule" type="text" value={classForm.schedule}
                      onChange={(e) => setClassForm({ ...classForm, schedule: e.target.value })}
                      placeholder="Mon/Wed/Fri 7 AM" />
                  </div>
                  <div>
                    <label htmlFor="capacity">Seats *</label>
                    <input id="capacity" type="number" min="1" value={classForm.capacity}
                      onChange={(e) => setClassForm({ ...classForm, capacity: e.target.value })}
                      aria-invalid={Boolean(errors.capacity)}
                      className={errors.capacity ? 'invalid' : ''} />
                    {errors.capacity && <p className="error" role="alert">{errors.capacity}</p>}
                  </div>
                </div>

                <button type="submit" className="primary">Add Class</button>
              </form>
            </section>

            <section className="panel" style={{ marginTop: 32 }} aria-labelledby="student-heading">
              <div className="panel-head">
                <h2 id="student-heading">Add Student</h2>
                <p>Seat or waitlist + SMS</p>
              </div>
              <form onSubmit={addStudent} noValidate>
                <label htmlFor="studentClass">Class *</label>
                <select id="studentClass" value={studentForm.classId}
                  onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })}
                  aria-invalid={Boolean(errors.studentClass)}
                  className={errors.studentClass ? 'invalid' : ''}>
                  <option value="">Select a class…</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {errors.studentClass && <p className="error" role="alert">{errors.studentClass}</p>}

                <label htmlFor="studentName">Student name *</label>
                <input id="studentName" type="text" value={studentForm.studentName}
                  onChange={(e) => setStudentForm({ ...studentForm, studentName: e.target.value })}
                  aria-invalid={Boolean(errors.studentName)}
                  className={errors.studentName ? 'invalid' : ''}
                  placeholder="e.g. Priya Sharma" />
                {errors.studentName && <p className="error" role="alert">{errors.studentName}</p>}

                <label htmlFor="phone">Phone (for SMS) *</label>
                <input id="phone" type="tel" value={studentForm.phone}
                  onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                  aria-invalid={Boolean(errors.phone)}
                  className={errors.phone ? 'invalid' : ''}
                  placeholder="e.g. +91 98765 43210" />
                {errors.phone && <p className="error" role="alert">{errors.phone}</p>}

                <button type="submit" className="primary">Add &amp; Send SMS</button>
              </form>
            </section>
          </div>

          <div>
            <section className="panel" aria-labelledby="classes-heading">
              <div className="panel-head">
                <h2 id="classes-heading">Classes &amp; Waitlists</h2>
                <p>{classes.length} total</p>
              </div>
              <label htmlFor="search">Search classes</label>
              <input id="search" type="search" value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by class name" />

              {loading ? (
                <div className="state" role="status" aria-live="polite">
                  <div className="spinner" aria-hidden="true" />
                  <p>Loading classes…</p>
                </div>
              ) : visibleClasses.length === 0 ? (
                <div className="state">
                  <p className="big">No data found</p>
                  <p className="muted">Add your first class using the form — it will appear here.</p>
                </div>
              ) : (
                visibleClasses.map((cls) => {
                  const classEntries = entries.filter((e) => e.class_id === cls.id);
                  const enrolled = classEntries.filter((e) => e.status === 'enrolled');
                  const waitlisted = classEntries.filter((e) => e.status === 'waitlisted');
                  return (
                    <article key={cls.id} className="class-card">
                      <div className="class-head">
                        <div>
                          <strong>{cls.name}</strong>
                          <span className="muted">
                            {[cls.instructor, cls.schedule].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        <span className="badge">{enrolled.length}/{cls.capacity} seats</span>
                      </div>

                      <h3>Enrolled ({enrolled.length})</h3>
                      {enrolled.length === 0 ? (
                        <p className="muted">No students enrolled yet.</p>
                      ) : (
                        <ul className="desk-list">
                          {enrolled.map((e) => (
                            <li key={e.id}>
                              <div><strong>{e.student_name}</strong><span>{e.phone}</span></div>
                              <button type="button" onClick={() => removeEntry(e)}>Remove</button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <h3>Waitlist ({waitlisted.length})</h3>
                      {waitlisted.length === 0 ? (
                        <p className="muted">Waitlist is empty.</p>
                      ) : (
                        <ul className="desk-list">
                          {waitlisted.map((e, i) => (
                            <li key={e.id}>
                              <div>
                                <strong>#{i + 1} {e.student_name}</strong>
                                <span>{e.phone} · SMS will be sent when a seat opens</span>
                              </div>
                              <button type="button" onClick={() => removeEntry(e)}>Remove</button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            <section className="panel" style={{ marginTop: 32 }} aria-labelledby="sms-heading">
              <div className="panel-head">
                <h2 id="sms-heading">SMS Log (Twilio Mock)</h2>
                <p>{smsLog.length} messages</p>
              </div>
              {smsLog.length === 0 ? (
                <div className="state">
                  <p className="big">No data found</p>
                  <p className="muted">SMS notifications will appear here when students are added or promoted.</p>
                </div>
              ) : (
                <ul className="sms-list">
                  {smsLog.map((sms) => (
                    <li key={sms.id}>
                      <div className="sms-meta">
                        <strong>{sms.phone}</strong>
                        <span className="badge">{sms.status}</span>
                      </div>
                      <p>{sms.message}</p>
                      <span className="muted">
                        {sms.provider} · {sms.id} · {new Date(sms.created_at).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
      <footer className="footer">
        <p>Class Waitlist SMS Notification Job · Twilio Mock</p>
        <p>Built by <strong>Suman Kumar Paswan</strong> · Software Trainee @ Prodesk IT</p>
      </footer>
    </div>
  );
}
