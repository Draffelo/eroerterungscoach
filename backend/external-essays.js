import {
  types,
  scan,
  readableAnswer,
  externalContext,
  gradeEssay,
  compareEssay,
  practice,
  discussEssay,
} from './external-assessment.js';
const key = 'user_id=? AND module=? AND id=?';
const valid = (s, max) => typeof s === 'string' && s.length <= max;
const index = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
const block = 750000;
const roles = ['Schülertext', 'Aufgabe', 'Material', 'Bewertungsbogen'];
const hex = /^[a-f0-9]{64}$/;
function check(ok, message = 'Eingabe prüfen.', status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function validateFile(file) {
  check(
    ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) &&
      Number.isInteger(file.size) &&
      file.size > 0 &&
      file.size <= 16000000 &&
      Array.isArray(file.hashes) &&
      file.hashes.length === Math.ceil(file.size / block) &&
      file.hashes.every((h) => hex.test(h)),
  );
}
function validate(d, module) {
  check(
    d &&
      types[module]?.includes(d.genre) &&
      valid(d.title, 160) &&
      d.title.trim() &&
      valid(d.topic, 300) &&
      valid(d.answer, 18000) &&
      readableAnswer(d.answer) &&
      valid(d.task, 6000) &&
      valid(d.material, 24000) &&
      valid(d.teacherGrade, 100) &&
      valid(d.points, 200) &&
      ['Probeaufsatz', 'Korrigiert'].includes(d.kind) &&
      d.confirmed === true &&
      typeof d.incomplete === 'boolean',
    'Bitte prüfe Titel, Auftrag, Text und Zuordnung.',
  );
  check(d.embedded === undefined || typeof d.embedded === 'boolean');
  check(
    Array.isArray(d.files) &&
      d.files.length <= 20 &&
      Array.isArray(d.pages) &&
      d.pages.length > 0 &&
      d.pages.length <= 24,
  );
  let total = 0;
  for (const file of d.files) {
    validateFile(file);
    total += file.size;
  }
  check(total <= 32000000, 'Maximal 32 MB pro Aufsatz.');
  check(
    d.pages.every(
      (p) =>
        (roles.includes(p.role) || p.role === 'Schreibplan') &&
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
      d.notes.length <= 240 &&
      d.notes.every(
        (n) =>
          valid(n.kind, 60) &&
          valid(n.comment, 3000) &&
          n.comment.trim() &&
          valid(n.quote, 1200) &&
          index(n.page, d.pages.length),
      ),
    'Prüfe die Anmerkungen und Seitenzahlen (maximal 240 Hinweise).',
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
      const model =
        name === 'external_discussion'
          ? choose('/help', { models: p.models }, env)
          : image
            ? choose('/coach', { models: p.models, image, mode: 'photo' }, env)
            : route;
      if (name === 'external_discussion') model.maxTokens = 2200;
      return (await call(env, model, params, system, input, schema, name, image)).value;
    },
  };
}
// Keep student text, provider payloads and internal database messages out of errors.
function failure(action, error) {
  const message = String(error?.message || '');
  const provider = /OpenAI (\d{3})/.exec(message)?.[1];
  if (provider === '429')
    return ['KI-LIMIT', 'Die KI ist gerade ausgelastet. Versuche es in einer Minute wieder.'];
  if (provider === '401' || provider === '403')
    return [
      'KI-ZUGANG',
      'Die KI hat den Zugriff abgelehnt. Bitte gib den Fehlercode an den Administrator weiter.',
    ];
  if (provider === '404' || provider === '400')
    return [
      'KI-MODELL',
      'Die KI hat die Anfrage abgelehnt. Die Modellauswahl und das Anfrageformat müssen geprüft werden.',
    ];
  if (provider)
    return [
      'KI-' + provider,
      'Der KI-Dienst konnte die Anfrage nicht abschließen. Versuche es später erneut.',
    ];
  if (/timeout|timed out|aborted/i.test(message))
    return ['KI-ZEIT', 'Die Antwort hat zu lange gedauert. Versuche es erneut.'];
  if (/Didactics:|Berichtspaket|Prüfsumme|Wissensbasis|Wissenspaket|Wissensdokument/.test(message))
    return [
      'WISSEN',
      'Das Bewertungspaket konnte nicht geladen werden. Bitte gib den Fehlercode an den Administrator weiter.',
    ];
  if (/D1_ERROR|SQLITE/.test(message))
    return [
      'SPEICHER',
      'Auf die gespeicherten Daten konnte gerade nicht zugegriffen werden. Öffne den Aufsatz erneut.',
    ];
  if (/Bewertung nicht validierbar|KI-Ausgabe/.test(message))
    return ['KI-FORMAT', 'Die KI hat keine verlässlich auswertbare Antwort geliefert. Versuche es erneut.'];
  if (action === 'compare')
    return ['VERGLEICH', 'Der Vergleich ist unvollständig. Deine unabhängige Korrektur bleibt erhalten.'];
  if (action === 'grade') return ['BEWERTUNG', 'Die Bewertung wurde unterbrochen. Versuche es erneut.'];
  if (action === 'scan') return ['LESEN', 'Die KI konnte diese Seite nicht lesen.'];
  return ['AUFSATZ', 'Dieser Schritt wurde unterbrochen. Versuche es erneut.'];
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
      if (p.aid != null)
        check(
          p.role === 'Schülertext' &&
            !!p.image &&
            valid(p.aid, 900000) &&
            /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(p.aid),
          'Ungültige Lesehilfe.',
        );
      return reply(await scan(ai, p.role, p.text, p.image, p.aid));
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
    // Only the server-validated assessment snapshot may override the stored profile grade.
    delete doc.anchorGrade;
    const find = (job) =>
      sql('SELECT input,result FROM coach_external_results WHERE ' + key + ' AND job=?', job).first();

    // Reserve separate slots for later uploads. Never change the original manifest or readiness.
    if (action === 'attachment') {
      const file = p.file;
      validateFile(file);
      const manifest = JSON.stringify({ size: file.size, type: file.type, hashes: file.hashes });
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(manifest));
      const slot = 100 + new DataView(hash).getUint32(0);
      const job = 'attachment-' + slot;
      await db
        .prepare(
          `INSERT OR IGNORE INTO coach_external_results
        SELECT user_id,module,id,?,?, '', '', ? FROM coach_external_essays
        WHERE ${key} AND (SELECT COUNT(*) FROM coach_external_results WHERE ${key} AND job LIKE 'attachment-%')<40`,
        )
        .bind(job, new Date().toISOString(), manifest, ...scope, p.id, ...scope, p.id)
        .run();
      const saved = await find(job);
      check(
        saved?.result === manifest,
        'Die Datei konnte nicht zugeordnet werden. Maximal 40 Nachträge pro Aufsatz.',
        409,
      );
      return reply({ slot });
    }
    if (action === 'upload' || action === 'file') {
      check(index(p.file, 4300000000));
      const file =
        p.file >= 100
          ? JSON.parse((await find('attachment-' + p.file))?.result || 'null')
          : doc.files[p.file];
      check(file, 'Datei nicht gefunden.', 404);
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
    const count = await sql(
      'SELECT COUNT(*) n FROM coach_external_files WHERE ' + key + ' AND file_no<100',
    ).first();
    const ready = count.n === doc.files.reduce((n, f) => n + f.hashes.length, 0);
    if (action === 'open') {
      const rows = await sql(
        'SELECT job,created FROM coach_external_results WHERE ' +
          key +
          ' AND result IS NOT NULL ORDER BY created',
      ).all();
      return reply({
        document: doc,
        created: row.created,
        grade: row.grade,
        profileGrade: profile.grade,
        types: types[user.module],
        jobs: rows.results,
        ready,
      });
    }
    check(ready, 'Bitte zuerst die Originaldateien vollständig übertragen.', 409);
    if (action === 'result') {
      check(valid(p.job, 100));
      const entry = await find(p.job);
      check(entry?.result, 'Ergebnis noch nicht verfügbar.', 409);
      return reply(JSON.parse(entry.result));
    }
    check(['grade', 'practice', 'compare', 'chat', 'messages'].includes(action), 'Unbekannte Aktion.', 404);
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

    const context = (current, purpose) =>
      externalContext(db, user.module, current.anchorGrade || row.grade, current, purpose);
    if (action === 'grade') {
      const last = version ? await grade(version - 1) : null;
      const source = p.supplement?.source ?? version - 1;
      check(Number.isInteger(source) && source >= -1 && source < version && (source !== -1 || version === 0));
      const parent = source === version - 1 ? last : await grade(source);
      let basis = parent?.basis;
      const original = !!p.supplement && (parent?.original ?? source <= 0);
      let answer = version ? p.answer : doc.answer;
      if (p.supplement) {
        const { task, material, rubric, complete, embedded, attachments, confirmed, genre, anchorGrade } =
          p.supplement;
        check(
          confirmed === true &&
            typeof complete === 'boolean' &&
            typeof embedded === 'boolean' &&
            valid(task, 6000) &&
            valid(material, 24000) &&
            valid(rubric, 12000) &&
            types[user.module].includes(genre),
          'Bitte prüfe die Unterlagen und bestätige die Zuordnung.',
        );
        check(
          Array.isArray(attachments) &&
            attachments.length <= 40 &&
            attachments.every((x) => index(x, 4300000000) && x >= 100),
        );
        const uploaded = await sql(
          `SELECT file_no,COUNT(*) n FROM coach_external_files WHERE ${key} AND file_no>=100 GROUP BY file_no`,
        ).all();
        const manifests = await sql(
          'SELECT job,result FROM coach_external_results WHERE ' + key + " AND job LIKE 'attachment-%'",
        ).all();
        for (const slot of attachments) {
          const record = manifests.results.find((r) => r.job === 'attachment-' + slot);
          check(
            record &&
              uploaded.results.find((r) => r.file_no === slot)?.n === JSON.parse(record.result).hashes.length,
            'Bitte übertrage die vollständige Datei.',
            409,
          );
        }
        basis = {
          task: task.trim(),
          material: material.trim(),
          rubric: rubric.trim(),
          incomplete: !complete,
          embedded,
          genre,
          attachments: [...new Set(attachments)],
        };
        if (user.role === 'admin') {
          check(Number.isInteger(anchorGrade) && anchorGrade >= 5 && anchorGrade <= 13);
          basis.anchorGrade = anchorGrade;
        } else if (anchorGrade === profile.grade && Number.isInteger(anchorGrade)) {
          basis.anchorGrade = profile.grade;
        } else if (parent?.basis?.anchorGrade) basis.anchorGrade = parent.basis.anchorGrade;
        answer = p.answer;
      }
      check(valid(answer, 18000) && readableAnswer(answer), 'Prüfe die fehlenden Textstellen.');
      const current = { ...doc, ...basis, answer };
      input = p.supplement ? JSON.stringify({ answer, basis, source }) : answer;
      execute = async () => ({
        answer,
        basis,
        original: version === 0 || original,
        source,
        kind: p.supplement ? 'supplement' : version ? 'revision' : 'initial',
        feedback: await gradeEssay(ai, await context(current), answer, current.incomplete),
      });
    } else {
      const beforeGrade = version === 0 && ['messages', 'chat'].includes(action) && p.preview === true;
      const selected = beforeGrade ? { answer: doc.answer } : await grade(version);
      const { feedback, answer } = selected;
      const original = selected.original ?? version === 0;
      const current = { ...doc, ...selected.basis, answer };
      if (!original) current.kind = 'Probeaufsatz';
      const comparePrefix = version ? 'review-' + version + '-' : 'compare-';
      if (action === 'practice') {
        const rating = feedback.competencyRatings.find(
          (r) => r.competency_id === p.skill && r.points !== null,
        );
        check(rating);
        job = 'practice-' + version + '-' + p.skill;
        execute = async () => practice(ai, await context(current, 'generation'), rating);
      } else if (action === 'compare') {
        check(
          original &&
            doc.kind === 'Korrigiert' &&
            index(p.batch, Math.max(1, Math.ceil(doc.notes.length / 8))),
        );
        job = comparePrefix + p.batch;
        execute = async () =>
          compareEssay(
            ai,
            await context(current),
            current,
            feedback,
            doc.notes.slice(p.batch * 8, p.batch * 8 + 8),
          );
      } else {
        const prefix = beforeGrade ? 'preview-chat-' : 'chat-' + version + '-';
        const rows = await sql(
          'SELECT result FROM coach_external_results WHERE ' +
            key +
            ' AND job LIKE ? AND result IS NOT NULL ORDER BY job',
          prefix + '%',
        ).all();
        const messages = rows.results.map((r) => JSON.parse(r.result));
        if (action === 'messages') return reply({ messages });
        check(
          index(p.turn, 1000) &&
            p.turn <= messages.length &&
            valid(p.question, 1600) &&
            p.question.trim() &&
            valid(p.quote, 1000) &&
            answer.includes(p.quote),
          'Bitte prüfe Frage und Textstelle.',
        );
        job = prefix + String(p.turn).padStart(3, '0');
        input = JSON.stringify([p.question, p.quote]);
        execute = async () => {
          const reviews = beforeGrade
            ? { results: [] }
            : await sql(
                'SELECT result FROM coach_external_results WHERE ' +
                  key +
                  ' AND job LIKE ? AND result IS NOT NULL ORDER BY job',
                comparePrefix + '%',
              ).all();
          const comparisons = reviews.results.map((r) => JSON.parse(r.result));
          const comparison = {
            summary: comparisons[0]?.summary,
            items: comparisons
              .flatMap((c) => c.items.map(({ category, view, reason }) => ({ category, view, reason })))
              .slice(0, 24),
          };
          return discussEssay(
            ai,
            await context(current, 'coaching'),
            current,
            feedback,
            p.question,
            p.quote,
            messages.slice(-6),
            comparison,
          );
        };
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
    const [code, message] = failure(action, e);
    const saved = action === 'grade' ? ' Dein Aufsatz bleibt gespeichert. Kein neuer Upload nötig.' : '';
    return reply({ error: message + saved + ' (' + code + ')', code }, 502);
  }
}
