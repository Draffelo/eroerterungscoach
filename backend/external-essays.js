import { types, scan, externalContext, gradeEssay, compareEssay, practice } from './external-assessment.js';
const key = 'user_id=? AND module=? AND id=?';
const valid = (s, max) => typeof s === 'string' && s.length <= max;
const index = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
const block = 750000;
const roles = ['Schülertext', 'Aufgabe', 'Material', 'Bewertungsbogen'];
const hex = /^[a-f0-9]{64}$/;
function check(ok, message = 'Eingabe prüfen.', status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function validate(d, module) {
  check(
    d &&
      types[module]?.includes(d.genre) &&
      valid(d.title, 160) &&
      d.title.trim() &&
      valid(d.topic, 300) &&
      valid(d.answer, 18000) &&
      d.answer.trim().length >= 5 &&
      valid(d.task, 6000) &&
      valid(d.material, 24000) &&
      valid(d.teacherGrade, 100) &&
      valid(d.points, 200) &&
      ['Probeaufsatz', 'Korrigiert'].includes(d.kind) &&
      d.confirmed === true &&
      typeof d.incomplete === 'boolean',
    'Bitte prüfe Titel, Auftrag, Text und Zuordnung.',
  );
  check(!/\[unklar\]/i.test(d.answer), 'Bitte kläre die markierten Stellen vor der Bewertung.');
  check(
    Array.isArray(d.files) &&
      d.files.length <= 20 &&
      Array.isArray(d.pages) &&
      d.pages.length > 0 &&
      d.pages.length <= 24,
  );
  let total = 0;
  for (const file of d.files) {
    check(
      ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) &&
        Number.isInteger(file.size) &&
        file.size > 0 &&
        file.size <= 16000000 &&
        Array.isArray(file.hashes) &&
        file.hashes.length === Math.ceil(file.size / block) &&
        file.hashes.every((h) => hex.test(h)),
    );
    total += file.size;
  }
  check(total <= 32000000, 'Maximal 32 MB pro Aufsatz.');
  check(
    d.pages.every(
      (p) =>
        roles.includes(p.role) &&
        (p.file === null || index(p.file, d.files.length)) &&
        index(p.number - 1, 24) &&
        [0, 90, 180, 270].includes(p.rotation) &&
        valid(p.text, 24000) &&
        valid(p.selfEdits, 4000) &&
        valid(p.unclear, 4000) &&
        valid(p.raw, 24000),
    ),
  );
  const confirmedText = d.pages
    .filter((p) => p.role === 'Schülertext')
    .map((p) => p.text)
    .filter(Boolean)
    .join('\n\n');
  check(confirmedText === d.answer, 'Der Text stimmt nicht mit den geprüften Seiten überein.');
  check(d.files.every((_, i) => d.pages.some((p) => p.file === i)));
  check(
    Array.isArray(d.notes) &&
      d.notes.length <= 80 &&
      d.notes.every(
        (n) =>
          valid(n.kind, 60) &&
          valid(n.comment, 3000) &&
          n.comment.trim() &&
          valid(n.quote, 1200) &&
          index(n.page, d.pages.length),
      ),
    'Prüfe die Anmerkungen und Seitenzahlen (maximal 80 Hinweise).',
  );
  check(
    d.kind === 'Korrigiert' || (!d.notes.length && !d.teacherGrade && !d.points),
    'Prüfe die Zuordnung zur Lehrerkorrektur.',
  );
  check(new TextEncoder().encode(JSON.stringify(d)).length < 460000, 'Dokument zu umfangreich.');
}
async function digest(content) {
  const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
function models(env, p, choose, params, call) {
  const route = choose('/coach', { externalEssay: true, models: p.models, extended: true }, env);
  route.maxTokens = 15000;
  return {
    env,
    route,
    params,
    call,
    async ask(system, input, schema, name, image) {
      const model = image ? choose('/coach', { models: p.models, image, mode: 'photo' }, env) : route;
      return (await call(env, model, params, system, input, schema, name, image)).value;
    },
  };
}
export async function externalRoute(action, p, user, profile, env, reply, choose, params, call) {
  const db = env.COACH_DB;
  const scope = [user.id, user.module];
  const sql = (q, ...args) => db.prepare(q).bind(...scope, p.id, ...args);
  try {
    check(
      types[user.module] && ['student', 'admin'].includes(user.role) && p.userId === undefined,
      'Kein Zugriff.',
      403,
    );
    const ai = models(env, p, choose, params, call);
    if (action === 'scan') {
      check(
        roles.includes(p.role) &&
          valid(p.text, 24000) &&
          ((!p.image && p.text.trim()) ||
            (valid(p.image, 1900000) && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(p.image))),
      );
      return reply(await scan(ai, p.role, p.text, p.image));
    }
    if (action === 'exercises') {
      const rows = await db
        .prepare(
          `SELECT id,job,json_extract(document,'$.title') title FROM coach_external_results JOIN coach_external_essays USING(user_id,module,id) WHERE user_id=? AND module=? AND job LIKE 'practice-%' AND result IS NOT NULL ORDER BY coach_external_results.created DESC`,
        )
        .bind(...scope)
        .all();
      return reply({ items: rows.results });
    }
    if (action === 'list') {
      const rows = await db
        .prepare(
          `SELECT id,grade,created,json_extract(document,'$.title') title,json_extract(document,'$.genre') genre,json_extract(document,'$.kind') kind FROM coach_external_essays WHERE user_id=? AND module=? ORDER BY created DESC`,
        )
        .bind(...scope)
        .all();
      return reply({ items: rows.results, types: types[user.module], grade: profile.grade });
    }
    check(typeof p.id === 'string' && /^[a-f0-9-]{36}$/.test(p.id));
    if (action === 'delete') {
      await sql('DELETE FROM coach_external_essays WHERE ' + key).run();
      return reply({ deleted: true });
    }
    if (action === 'create') {
      check(
        Number.isInteger(profile.grade) && profile.grade >= 5 && profile.grade <= 13,
        'Bitte zuerst die Klasse im Profil festlegen.',
        409,
      );
      validate(p.document, user.module);
      const data = JSON.stringify(p.document);
      await sql(
        'INSERT OR IGNORE INTO coach_external_essays VALUES(?,?,?,?,?,?)',
        profile.grade,
        new Date().toISOString(),
        data,
      ).run();
      const existing = await sql('SELECT document FROM coach_external_essays WHERE ' + key).first();
      check(existing?.document === data, 'Aufsatz existiert schon. Bitte erneut öffnen.', 409);
      return reply({ saved: true });
    }
    const row = await sql('SELECT * FROM coach_external_essays WHERE ' + key).first();
    check(row, 'Aufsatz nicht gefunden.', 404);
    const doc = JSON.parse(row.document);
    if (action === 'upload' || action === 'file') {
      check(index(p.file, doc.files.length));
      const file = doc.files[p.file];
      check(index(p.part, file.hashes.length));
      if (action === 'file') {
        const part = await sql(
          'SELECT content FROM coach_external_files WHERE ' + key + ' AND file_no=? AND part=?',
          p.file,
          p.part,
        ).first();
        check(part, 'Das Original ist unvollständig.', 409);
        return reply(part);
      }
      const size = Math.min(block, file.size - p.part * block);
      check(
        valid(p.content, 1000000) &&
          p.content.length === 4 * Math.ceil(size / 3) &&
          /^[A-Za-z0-9+/]+={0,2}$/.test(p.content) &&
          atob(p.content).length === size &&
          (await digest(p.content)) === file.hashes[p.part],
        'Übertragung unvollständig.',
      );
      const magic = {
        'image/png': 'iVBORw0KGgo',
        'image/jpeg': '/9j/',
        'image/webp': 'UklGR',
        'application/pdf': 'JVBERi0',
      };
      check(p.part !== 0 || p.content.startsWith(magic[file.type]), 'Das Dateiformat passt nicht.');
      await sql(
        'INSERT OR IGNORE INTO coach_external_files VALUES(?,?,?,?,?,?)',
        p.file,
        p.part,
        p.content,
      ).run();
      return reply({ stored: true });
    }
    const count = await sql('SELECT COUNT(*) n FROM coach_external_files WHERE ' + key).first();
    const ready = count.n === doc.files.reduce((n, f) => n + f.hashes.length, 0);
    if (action === 'open') {
      const rows = await sql(
        'SELECT job,created FROM coach_external_results WHERE ' +
          key +
          ' AND result IS NOT NULL ORDER BY created',
      ).all();
      return reply({ document: doc, created: row.created, grade: row.grade, jobs: rows.results, ready });
    }
    check(ready, 'Bitte zuerst die Originaldateien vollständig übertragen.', 409);
    const find = (job) =>
      sql('SELECT input,result FROM coach_external_results WHERE ' + key + ' AND job=?', job).first();
    if (action === 'result') {
      check(valid(p.job, 100));
      const entry = await find(p.job);
      check(entry?.result, 'Ergebnis noch nicht verfügbar.', 409);
      return reply(JSON.parse(entry.result));
    }
    check(['grade', 'practice', 'compare'].includes(action), 'Unbekannte Aktion.', 404);
    check(index(p.version, 1000));
    const version = p.version;
    const base = 'grade-' + version;
    const grade = async (v) => {
      const entry = await find('grade-' + v);
      check(entry?.result, 'Zuerst die Fassung bewerten.', 409);
      return JSON.parse(entry.result);
    };
    let job = base,
      execute,
      input = '';
    const context = (purpose) => externalContext(db, user.module, row.grade, doc, purpose);
    if (action === 'grade') {
      if (version) await grade(version - 1);
      input = version ? p.answer : doc.answer;
      check(valid(input, 18000) && input.trim().length >= 5 && !/\[unklar\]/i.test(input));
      execute = async () => ({
        answer: input,
        feedback: await gradeEssay(ai, await context(), input, doc.incomplete),
      });
    } else {
      const { feedback } = await grade(version);
      if (action === 'practice') {
        const rating = feedback.competencyRatings.find(
          (r) => r.competency_id === p.skill && r.points !== null,
        );
        check(rating);
        job = 'practice-' + version + '-' + p.skill;
        execute = async () => practice(ai, await context('generation'), rating);
      } else {
        check(
          version === 0 &&
            doc.kind === 'Korrigiert' &&
            index(p.batch, Math.max(1, Math.ceil(doc.notes.length / 8))),
        );
        job = 'compare-' + p.batch;
        execute = async () =>
          compareEssay(ai, await context(), doc, feedback, doc.notes.slice(p.batch * 8, p.batch * 8 + 8));
      }
    }
    // Exactly one writer per essay, operation and version. Expired leases may be taken over.
    const previous = await find(job);
    check(
      !previous || previous.input === input,
      'Diese Fassung wurde inzwischen geändert. Bitte neu öffnen.',
      409,
    );
    if (previous?.result) return reply(JSON.parse(previous.result));
    const lease = crypto.randomUUID();
    const lock = await sql(
      `INSERT INTO coach_external_results VALUES(?,?,?,?,?,?,?,NULL)
 ON CONFLICT(user_id,module,id,job) DO UPDATE SET lease=excluded.lease,created=excluded.created
 WHERE result IS NULL AND input=excluded.input AND created<?`,
      job,
      new Date().toISOString(),
      lease,
      input,
      new Date(Date.now() - 200000).toISOString(),
    ).run();
    check(lock.meta.changes, 'Bearbeitung läuft bereits. Öffne den Aufsatz später erneut.', 409);
    try {
      const result = await execute();
      const encoded = JSON.stringify(result);
      check(encoded.length < 400000, 'Ergebnis zu lang. Bitte erneut versuchen.', 502);
      const updated = await db
        .prepare('UPDATE coach_external_results SET result=? WHERE ' + key + ' AND job=? AND lease=?')
        .bind(encoded, ...scope, p.id, job, lease)
        .run();
      check(updated.meta.changes, 'Aufsatz wurde zwischenzeitlich geändert.', 409);
      return reply(result);
    } catch (e) {
      await sql(
        'DELETE FROM coach_external_results WHERE ' + key + ' AND job=? AND lease=? AND result IS NULL',
        job,
        lease,
      ).run();
      throw e;
    }
  } catch (e) {
    if (Number.isInteger(e.status)) return reply({ error: e.message }, e.status);
    return reply(
      {
        error:
          'Der Schritt konnte nicht sicher abgeschlossen werden. Bitte erneut versuchen oder die Einrichtung prüfen.',
      },
      502,
    );
  }
}
