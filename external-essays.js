(() => {
  const roles = ['Schülertext', 'Aufgabe', 'Material', 'Bewertungsbogen'];
  const accepted = 'image/jpeg,image/png,image/webp,application/pdf';
  const block = 750000;
  const add = (parent, tag, text = '', cls = '') => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const box = (p, title) => {
    const e = add(p, 'section', '', 'ownCard');
    if (title) add(e, 'h3', title);
    return e;
  };
  const note = (p, t) => add(p, 'p', t, 'ownNote');
  const dialog = add(document.body, 'dialog', '', 'ownEssay');
  dialog.setAttribute('aria-labelledby', 'ownTitle');
  const header = add(dialog, 'header');
  const title = add(header, 'h2', 'Meine Aufsätze');
  title.id = 'ownTitle';
  const close = add(header, 'button', 'Schließen');
  const status = add(dialog, 'div', '', 'ownStatus');
  status.setAttribute('role', 'status');
  const main = add(dialog, 'div', '', 'ownMain');
  let working = false,
    dirty = false,
    api,
    config;
  const say = (t) => (status.textContent = t);
  function leave() {
    if (working || (dirty && !confirm('Deine ungespeicherten Änderungen verwerfen?'))) return;
    dirty = false;
    dialog.close();
    main.replaceChildren();
    api = null;
    config = null;
  }
  close.onclick = leave;
  dialog.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  async function run(fn) {
    if (working) return;
    working = true;
    main.inert = true;
    close.disabled = true;
    say('');
    try {
      await fn();
      say('');
    } catch (e) {
      say(e.message || 'Bitte versuche es noch einmal.');
    } finally {
      working = false;
      main.inert = false;
      close.disabled = false;
    }
  }
  function button(p, t, fn, primary = false) {
    const b = add(p, 'button', t, primary ? 'primary' : '');
    b.type = 'button';
    b.onclick = () => run(fn);
    return b;
  }
  function page(label) {
    title.textContent = label;
    main.replaceChildren();
    main.scrollTop = 0;
  }
  function field(p, label, value = '', rows = 0, max = 18000) {
    const l = add(p, 'label', label);
    const a = add(l, rows ? 'textarea' : 'input');
    a.value = value;
    a.maxLength = max;
    if (rows) a.rows = rows;
    return a;
  }
  function select(p, label, options, selected) {
    const s = add(add(p, 'label', label), 'select');
    for (const v of options) s.add(new Option(v, v));
    if (options.includes(selected)) s.value = selected;
    return s;
  }
  function check(p, label) {
    const l = add(p, 'label', '', 'ownCheck'),
      c = add(l, 'input');
    c.type = 'checkbox';
    add(l, 'span', label);
    return c;
  }
  function picker(p, label, onFiles, camera = false, single = false) {
    const f = add(add(p, 'label', label), 'input');
    f.type = 'file';
    f.accept = camera ? 'image/jpeg,image/png,image/webp' : accepted;
    f.multiple = !single && !camera;
    if (camera) f.capture = 'environment';
    f.onchange = () => {
      const files = Array.from(f.files);
      f.value = '';
      if (files.length) run(() => onFiles(files));
    };
  }
  async function pdf(file, fn) {
    const lib = await import('./vendor/pdfjs/pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
    const task = lib.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
      useWasm: false,
      disableFontFace: true,
      maxImageSize: 24000000,
      stopAtErrors: true,
    });
    try {
      const doc = await task.promise;
      if (doc.numPages > 24) throw Error('Zu viele Seiten.');
      return await fn(doc);
    } catch {
      throw Error(
        'PDF nicht lesbar, geschützt oder zu groß. Bitte mit höchstens 24 Seiten oder mit Fotos versuchen.',
      );
    } finally {
      await task.destroy();
    }
  }
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d');
    g.fillStyle = 'white';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  async function render(file, n, rotation = 0) {
    if (file.type === 'application/pdf')
      return pdf(file, async (doc) => {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: 2100 / Math.max(base.width, base.height),
          rotation: (page.rotate + rotation) % 360,
        });
        const c = canvas(viewport.width, viewport.height);
        await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
        return c;
      });
    const bmp = await createImageBitmap(file);
    try {
      if (bmp.width * bmp.height > 50000000) throw Error('Bild zu groß. Bitte verkleinern.');
      const factor = Math.min(1, 2100 / Math.max(bmp.width, bmp.height));
      const w = bmp.width * factor,
        h = bmp.height * factor;
      const c = rotation % 180 ? canvas(h, w) : canvas(w, h);
      const g = c.getContext('2d');
      g.translate(c.width / 2, c.height / 2);
      g.rotate((rotation * Math.PI) / 180);
      g.drawImage(bmp, -w / 2, -h / 2, w, h);
      return c;
    } finally {
      bmp.close();
    }
  }
  function jpeg(c) {
    for (const q of [0.9, 0.8, 0.68, 0.55]) {
      const url = c.toDataURL('image/jpeg', q);
      if (url.length <= 1900000) return url;
    }
    throw Error('Seite zu groß. Bitte fotografiere den Text erneut.');
  }
  async function hash(data) {
    const bytes = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function manifest(file) {
    const hashes = [];
    for (let i = 0; i < file.size; i += block)
      hashes.push(await hash(await file.slice(i, i + block).arrayBuffer()));
    return { type: file.type, size: file.size, hashes };
  }
  async function upload(id, file, n) {
    for (let i = 0; i < file.size; i += block) {
      const content = await new Promise((ok, no) => {
        const reader = new FileReader();
        reader.onerror = () => no(Error('Datei ist nicht lesbar.'));
        reader.onload = () => ok(reader.result.split(',')[1]);
        reader.readAsDataURL(file.slice(i, i + block));
      });
      await api('upload', { id, file: n, part: i / block, content });
    }
  }
  async function download(id, file, n) {
    const parts = [];
    for (let part = 0; part < file.hashes.length; part++) {
      const { content } = await api('file', { id, file: n, part });
      const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
      if ((await hash(bytes)) !== file.hashes[part]) throw Error('Original unvollständig.');
      parts.push(bytes);
    }
    return new Blob(parts, { type: file.type });
  }
  function start() {
    page('Eigenen Aufsatz korrigieren');
    const pages = [];
    const info = box(main, '1 · Dein Aufsatz');
    note(
      info,
      'Klasse ' +
        config.grade +
        ' · Deine eigenen Aufsätze zählen getrennt. Du bekommst dafür keine Sterne oder Münzen.',
    );
    const name = field(info, 'Titel', '', 0, 160),
      topic = field(info, 'Thema (optional)', '', 0, 300);
    const genre = select(info, 'Textsorte', config.types);
    const uploadBox = box(main, '2 · Text und Unterlagen');
    note(
      uploadBox,
      'Entferne Namen und persönliche Angaben vor dem Hochladen. Die KI liest die ausgewählten Seiten. Beim Bestätigen werden die vollständigen Originaldateien im Konto gespeichert, auch ausgelassene Seiten derselben PDF.',
    );
    const typed = field(
      uploadBox,
      'Dein Schreibblatt · tippen, einfügen oder mit dem Stift schreiben',
      '',
      7,
    );
    const task = field(uploadBox, 'Ursprüngliche Aufgabe (falls bekannt)', '', 2, 6000);
    const material = field(uploadBox, 'Material zur Aufgabe', '', 2, 24000);
    const role = select(uploadBox, 'Was möchtest du hinzufügen?', roles);
    note(uploadBox, 'Bis zu 24 Seiten · JPEG, PNG, WebP oder PDF · 16 MB je Datei, zusammen 32 MB');
    const area = add(main, 'div', '', 'ownPages');
    const filesIn = (ps) => [...new Set(ps.map((p) => p.source))];
    async function insert(files, at = -1) {
      const next = [];
      if (files.reduce((sum, f) => sum + f.size, 0) > 32000000 || files.length > 20)
        throw Error('Bitte wähle höchstens 20 Dateien mit zusammen 32 MB.');
      for (const file of files) {
        if (!accepted.split(',').includes(file.type) || !file.size || file.size > 16000000)
          throw Error('Bitte verwende ein Foto oder PDF bis 16 MB.');
        const count = file.type === 'application/pdf' ? await pdf(file, (d) => d.numPages) : 1;
        if (count + next.length + pages.length - (at < 0 ? 0 : 1) > 24)
          throw Error('Bitte wähle höchstens 24 Seiten.');
        for (let number = 1; number <= count; number++) {
          const c = await render(file, number);
          const thumb = canvas(c.width * 0.25, c.height * 0.25);
          thumb.getContext('2d').drawImage(c, 0, 0, thumb.width, thumb.height);
          next.push({
            source: file,
            number,
            role: at < 0 ? role.value : pages[at].role,
            rotation: 0,
            thumb: thumb.toDataURL('image/jpeg'),
          });
        }
      }
      const updated = pages.slice();
      updated.splice(at < 0 ? pages.length : at, at < 0 ? 0 : 1, ...next);
      const originals = filesIn(updated);
      if (
        updated.length + (typed.value.trim() ? 1 : 0) > 24 ||
        originals.length > 20 ||
        originals.reduce((n, f) => n + f.size, 0) > 32000000
      )
        throw Error('Zu viele Seiten oder Dateien (maximal 20 Dateien, 24 Seiten und 32 MB).');
      pages.splice(0, pages.length, ...updated);
      dirty = true;
      draw();
    }
    picker(uploadBox, 'Fotos oder PDF auswählen', insert);
    picker(uploadBox, 'Seite fotografieren', insert, true);
    function draw() {
      area.replaceChildren();
      pages.forEach((p, i) => {
        const b = box(area, 'Seite ' + (i + 1));
        const img = add(b, 'img');
        img.alt = 'Vorschau Seite ' + (i + 1);
        img.src = p.thumb;
        img.style.transform = 'rotate(' + p.rotation + 'deg)';
        select(b, 'Gehört zu', roles, p.role).onchange = (e) => {
          p.role = e.target.value;
          p.reading = null;
          dirty = true;
        };
        const swap = (j) => {
          [pages[i], pages[j]] = [pages[j], pages[i]];
          dirty = true;
          draw();
        };
        button(b, '↑ Früher', () => swap(i - 1)).disabled = !i;
        button(b, '↓ Später', () => swap(i + 1)).disabled = i === pages.length - 1;
        button(b, '↻ Drehen', () => {
          p.rotation = (p.rotation + 90) % 360;
          p.reading = null;
          dirty = true;
          draw();
        });
        button(b, 'Entfernen', () => {
          pages.splice(i, 1);
          dirty = true;
          draw();
        });
        picker(b, 'Austauschen', (files) => insert(files, i), false, true);
      });
    }
    const controls = box(main);
    note(
      controls,
      'Fehlt die Aufgabe, kannst du trotzdem Rückmeldung zu Sprache und Aufbau bekommen. Vor der Bewertung prüfst du den erkannten Text.',
    );
    let keyboard = null;
    button(
      controls,
      'Seiten lesen und Zuordnung prüfen →',
      async () => {
        if (!name.value.trim()) throw Error('Gib deinem Aufsatz einen Titel.');
        if (!typed.value.trim() && !pages.some((p) => p.role === roles[0]))
          throw Error('Schreibe deinen Text oder lade ihn hoch.');
        if (typed.value !== keyboard?.raw)
          keyboard = { raw: typed.value, role: roles[0], number: 1, rotation: 0 };
        const all = typed.value.trim() ? [keyboard, ...pages] : pages;
        if (all.length > 24) throw Error('Maximal 24 Seiten einschließlich Schreibblatt.');
        for (const [i, p] of all.entries()) {
          if (p.reading) continue;
          say('Die KI liest Seite ' + (i + 1) + ' von ' + all.length + ' …');
          try {
            p.reading = await api('scan', {
              role: p.role,
              text: p.raw || '',
              image: p.source ? jpeg(await render(p.source, p.number, p.rotation)) : null,
            });
          } catch (e) {
            if (e.status === 429)
              throw Error(
                'Bitte warte eine Minute und tippe dann erneut auf „Seiten lesen“. Bereits gelesene Seiten bleiben hier erhalten.',
              );
            throw Error(
              'Seite ' + (i + 1) + ' · ' + e.message + ' Du kannst die Seite austauschen und fortfahren.',
            );
          }
        }
        dirty = true;
        const saved = Array.from(main.children);
        review(
          {
            title: name.value.trim(),
            topic: topic.value.trim(),
            genre: genre.value,
            task: task.value,
            material: material.value,
          },
          all,
          filesIn(pages),
          () => {
            page('Eigenen Aufsatz korrigieren');
            main.append(...saved);
          },
        );
      },
      true,
    );
  }
  function review(data, pages, files, back) {
    page('Text überprüfen');
    const draftId = crypto.randomUUID();
    button(main, '← Zurück zu den Seiten', back);
    const intro = box(main, '3 · Wer hat was geschrieben?');
    const detected = pages.some((p) => p.reading.kind === 'Korrigiert')
      ? 'Korrigiert'
      : pages.some((p) => p.reading.kind === 'Unsicher')
        ? 'Unsicher'
        : 'Probeaufsatz';
    note(
      intro,
      'Erkannt · ' +
        detected +
        ' · Bitte prüfe die Zuordnung. Gleichfarbige Einträge können verwechselt werden.',
    );
    const kind = select(intro, 'Deine Auswahl', ['Unsicher', 'Probeaufsatz', 'Korrigiert'], detected);
    const teacherGrade = field(
      intro,
      'Note der Lehrkraft',
      pages
        .map((p) => p.reading.grade)
        .filter(Boolean)
        .join(' · '),
      0,
      100,
    );
    const points = field(
      intro,
      'Punkte der Lehrkraft',
      pages
        .map((p) => p.reading.points)
        .filter(Boolean)
        .join(' · '),
      0,
      200,
    );
    const notes = [];
    const edits = pages.map((p, i) => {
      const r = p.reading;
      const b = box(main, 'Seite ' + (i + 1) + ' · ' + p.role);
      note(b, r.kind + ' · ' + r.evidence);
      const split = add(b, 'div', '', 'ownSplit');
      if (p.source) split.append(addPreview(p));
      else add(split, 'pre', p.raw);
      const right = add(split, 'div');
      if (r.unclear) add(right, 'p', 'Bitte klären · ' + r.unclear, 'ownWarn');
      if (r.selfEdits) note(right, 'Eigene Änderungen · ' + r.selfEdits);
      const input =
        p.role === roles[3]
          ? null
          : field(
              right,
              p.role === 'Schülertext' ? 'Nur dein Text, mit den ursprünglichen Fehlern' : p.role,
              r.text,
              9,
              24000,
            );
      for (const n of r.notes) notes.push({ ...n, page: i });
      return () => ({
        file: p.source ? files.indexOf(p.source) : null,
        number: p.number,
        rotation: p.rotation,
        role: p.role,
        raw: p.raw || '',
        text: input?.value || '',
        selfEdits: r.selfEdits,
        unclear: r.unclear,
        evidence: r.evidence,
        detected: r.kind,
      });
    });
    function addPreview(p) {
      const wrap = document.createElement('div');
      const img = add(wrap, 'img');
      img.src = p.thumb;
      img.alt = 'Originalseite';
      img.style.transform = 'rotate(' + p.rotation + 'deg)';
      button(wrap, 'Seite vergrößern', async () => {
        img.src = jpeg(await render(p.source, p.number, p.rotation));
        img.style.transform = '';
        img.className = 'ownZoom';
      });
      return wrap;
    }
    const extra = box(main, 'Aufgabe und Material');
    const assignment = field(extra, 'Aufgabentext ohne Bewertung', data.task, 3, 6000);
    const materials = field(extra, 'Weitere Angaben ohne Korrektur', data.material, 3, 24000);
    const incomplete = check(extra, 'Es fehlen Seiten, Angaben oder Teile des Materials.');
    const panel = box(main, 'Anmerkungen der Lehrkraft');
    note(
      panel,
      'Ein Hinweis pro Eintrag. Übernimm die genaue Stelle aus deinem Text. Bei einer Schlussbemerkung darf sie leer bleiben.',
    );
    const annotationList = add(panel, 'div');
    function annotations() {
      annotationList.replaceChildren();
      notes.forEach((n, i) => {
        const row = box(annotationList);
        select(
          row,
          'Seite',
          pages.map((_, j) => String(j + 1)),
          String(n.page + 1),
        ).onchange = (e) => (n.page = Number(e.target.value) - 1);
        select(
          row,
          'Art',
          ['Zeichen', 'Ergänzung', 'Randbemerkung', 'Schlussbewertung', 'Bewertungsbogen', 'Unklar'],
          n.kind,
        ).onchange = (e) => (n.kind = e.target.value);
        field(row, 'Textstelle', n.quote, 2, 1200).oninput = (e) => (n.quote = e.target.value);
        field(row, 'Hinweis', n.comment, 2, 3000).oninput = (e) => (n.comment = e.target.value);
        button(row, 'Hinweis entfernen', () => {
          notes.splice(i, 1);
          annotations();
        });
      });
    }
    annotations();
    button(panel, 'Hinweis hinzufügen', () => {
      notes.push({ page: 0, kind: 'Randbemerkung', comment: '', quote: '' });
      annotations();
      kind.value = 'Korrigiert';
    });
    const actions = box(main);
    const confirmed = check(
      actions,
      'Ich habe alle Seiten geprüft. In Schülertext, Aufgabe und Material stehen keine Lehrerkorrekturen, Punkte oder Noten.',
    );
    button(
      actions,
      'Speichern und unabhängig korrigieren',
      async () => {
        if (kind.value === 'Unsicher' || !confirmed.checked)
          throw Error('Wähle die Aufsatzart und bestätige die Prüfung.');
        if (kind.value === 'Probeaufsatz' && (teacherGrade.value || points.value || notes.length))
          throw Error('Entferne falsch erkannte Lehrereinträge oder wähle „Korrigiert“.');
        const ps = edits.map((fn) => fn());
        const join = (role, initial = '') =>
          [initial, ...ps.filter((p) => p.role === role).map((p) => p.text)].filter(Boolean).join('\n\n');
        const doc = {
          ...data,
          detected,
          kind: kind.value,
          teacherGrade: teacherGrade.value,
          points: points.value,
          notes,
          confirmed: true,
          incomplete: incomplete.checked,
          pages: ps,
          answer: join(roles[0]),
          task: join(roles[1], assignment.value),
          material: join(roles[2], materials.value),
          files: await Promise.all(files.map(manifest)),
        };
        if (ps.some((p) => p.role !== roles[3] && !p.text.trim()) && !doc.incomplete)
          throw Error('Prüfe leere Seiten oder kennzeichne fehlende Angaben.');
        const id = draftId;
        await api('create', { id, document: doc });
        dirty = false;
        try {
          for (const [i, file] of files.entries()) {
            say('Original ' + (i + 1) + ' speichern …');
            await upload(id, file, i);
          }
        } catch (e) {
          await showEssay(id);
          throw e;
        }
        await showEssay(id, true);
      },
      true,
    );
  }
  const date = (iso) => new Date(iso).toLocaleDateString('de-DE');
  async function history() {
    page('Meine Aufsätze');
    button(main, 'Neuer Aufsatz', start, true);
    const { items } = await api('list');
    if (!items.length) note(main, 'Hier findest du deine Aufsätze, sobald du sie gespeichert hast.');
    for (const r of items) {
      const b = box(main, r.title);
      note(b, [date(r.created), r.genre, 'Klasse ' + r.grade, r.kind].join(' · '));
      button(b, 'Ansehen', () => showEssay(r.id), true);
      button(b, 'Löschen', async () => {
        if (!confirm('„' + r.title + '“ mit allen Dateien, Korrekturen und Übungen löschen?')) return;
        await api('delete', { id: r.id });
        await history();
      });
    }
  }
  function sources(p, refs) {
    if (!refs?.length) return;
    const d = add(p, 'details');
    add(d, 'summary', 'Fundstellen ansehen');
    for (const ref of refs) {
      const label = ref.id + ' · ' + ref.section;
      if (/^https?:\/\//.test(ref.url)) {
        const link = add(d, 'a', label);
        link.href = ref.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      } else note(d, label);
    }
  }
  function teacher(p, doc) {
    add(p, 'h3', 'Bewertung der Lehrkraft');
    note(p, 'Note · ' + (doc.teacherGrade || 'unbekannt') + ' · Punkte · ' + (doc.points || 'unbekannt'));
    for (const n of doc.notes) {
      const row = box(p, 'Seite ' + (n.page + 1) + ' · ' + n.kind);
      if (n.quote) add(row, 'blockquote', n.quote);
      add(row, 'p', n.comment, 'ownTeacher');
    }
  }
  function feedback(p, f) {
    const b = box(p, 'Unabhängige Einschätzung');
    if (f.qualityScore !== null) {
      add(b, 'strong', f.qualityScore + ' %', 'ownScore');
      note(
        b,
        'Unverbindliche Note ' +
          f.gradeEstimate +
          ' nach dem Schlüssel des SchreibCoachs. Die Schule kann anders gewichten.',
      );
    } else note(b, f.reasons.join(' ') + ' Deshalb gibt es keine Gesamtwertung.');
    add(b, 'p', f.overall);
    for (const [title, value] of [
      ['Deine Stärken', f.strength],
      ['Dein nächster Schritt', f.improve],
      ['Aufgabe erfüllt?', f.standard],
      ['Expertentipp', f.tip],
    ]) {
      if (value) {
        add(b, 'h4', title);
        add(b, 'p', value);
      }
    }
    const labels = { R: 'Rechtschreibung', Z: 'Zeichensetzung', G: 'Grammatik', A: 'Ausdruck' };
    for (const entry of f.repeated || [])
      note(b, (labels[entry.kind] || entry.kind) + ' · ' + entry.count + ' Hinweise im Rotstift');
    for (const r of f.competencyRatings) {
      const d = add(p, 'details', '', 'ownCard');
      add(
        d,
        'summary',
        r.label + ' · ' + (r.points === null ? r.status.replaceAll('_', ' ') : r.points + ' %'),
      );
      if (r.quote) add(d, 'blockquote', r.quote);
      add(d, 'p', r.reason);
      if (r.next_action) note(d, r.next_action);
      sources(
        d,
        f.sources.filter((s) => r.evidence_ids.includes(s.id)),
      );
    }
    note(
      p,
      'Wissen ' +
        f.knowledgeVersion +
        ' · Bewertung ' +
        f.assessmentVersion +
        ' · Vergleichsstufe ' +
        f.grade +
        ' · ' +
        f.model,
    );
  }
  function practiceCard(p, ex) {
    const b = box(p, ex.title);
    add(b, 'pre', ex.material);
    add(b, 'p', ex.task);
    field(b, 'Deine Übung · nur zum Ausprobieren', '', 5);
    const d = add(b, 'details');
    add(d, 'summary', 'Tipp und Selbstkontrolle');
    note(d, ex.hint);
    for (const point of ex.checks) check(d, point);
  }
  async function showEssay(id, auto = false, desired = -1) {
    const info = await api('open', { id });
    const { document: doc, jobs, grade } = info;
    const has = (job) => jobs.some((j) => j.job === job);
    const corrected = doc.kind === 'Korrigiert';
    const versions = jobs.filter((j) => j.job.startsWith('grade-')).length;
    let version = desired >= 0 ? desired : Math.max(0, versions - 1);
    const get = (job) => api('result', { id, job });
    page(doc.title);
    const top = box(main);
    button(top, '← Meine Aufsätze', () => {
      if (dirty && !confirm('Deine ungespeicherte Überarbeitung verwerfen?')) return;
      dirty = false;
      return history();
    });
    note(
      top,
      [doc.topic, doc.genre, 'Klasse ' + grade, doc.kind, date(info.created)].filter(Boolean).join(' · '),
    );
    if (!info.ready) {
      note(top, 'Der Upload wurde unterbrochen. Wähle die Originaldateien noch einmal aus.');
      picker(top, 'Originale ergänzen', async (files) => {
        for (const file of files) {
          const fileData = await manifest(file);
          const matches = doc.files
            .map((f, i) => (JSON.stringify(fileData) === JSON.stringify(f) ? i : -1))
            .filter((i) => i >= 0);
          if (!matches.length) throw Error('Diese Datei gehört nicht zum Aufsatz.');
          for (const n of matches) await upload(id, file, n);
        }
        await showEssay(id);
      });
      return;
    }
    if (!versions) {
      const submit = async () => {
        say('Dein Aufsatz wird unabhängig bewertet …');
        await api('grade', { id, version: 0 });
        await showEssay(id, true);
      };
      note(
        top,
        'Dein Aufsatz ist gespeichert. Du kannst die Korrektur hier starten oder nach einem Abbruch fortsetzen.',
      );
      button(top, 'Korrektur starten', submit, true);
      if (auto) await submit();
      return;
    }
    const { answer, feedback: f } = await get('grade-' + version);
    if (version)
      note(top, 'Du siehst eine Überarbeitung. Die Bewertung aus der Schule gehört zur Erstfassung.');
    if (versions > 1) {
      const labels = Array.from({ length: versions }, (_, i) => (i ? 'Fassung ' + (i + 1) : 'Erstfassung'));
      const s = select(top, 'Fassung', labels, labels[version]);
      s.onchange = () => {
        if (dirty && !confirm('Deine ungespeicherte Überarbeitung verwerfen?')) {
          s.selectedIndex = version;
          return;
        }
        dirty = false;
        run(() => showEssay(id, false, s.selectedIndex));
      };
    }
    const nav = add(main, 'nav', '', 'ownTabs'),
      view = add(main, 'section', '', 'ownView');
    const tabs = [];
    function tab(label, render) {
      const b = button(nav, label, () => activate(b));
      tabs.push({ b, render });
      return b;
    }
    async function activate(btn) {
      if (dirty && !confirm('Deine ungespeicherte Überarbeitung verwerfen?')) return;
      dirty = false;
      view.replaceChildren();
      for (const { b } of tabs) b.setAttribute('aria-pressed', String(b === btn));
      await tabs.find((t) => t.b === btn).render();
    }
    const analysis = tab('Gesamtanalyse', () => feedback(view, f));
    tab('Original', () => {
      doc.pages.forEach((p, i) => {
        const b = box(view, 'Seite ' + (i + 1) + ' · ' + p.role);
        if (p.file === null) {
          add(b, 'pre', p.raw);
          return;
        }
        const file = doc.files[p.file];
        button(b, 'Originalseite ansehen', async () => {
          const blob = await download(id, file, p.file);
          const img = add(b, 'img');
          img.src = jpeg(await render(blob, p.number, 0));
          img.alt = 'Unveränderte Ausrichtung';
        });
        button(b, 'Originaldatei herunterladen', async () => {
          const blob = await download(id, file, p.file);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Original-' + (p.file + 1) + '.' + file.type.split('/')[1];
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        });
      });
    });
    tab('Text', () => {
      if (version) add(box(view, 'Überarbeitung'), 'pre', answer);
      add(box(view, 'Aufgabe'), 'pre', doc.task || 'Nicht angegeben');
      if (doc.material) add(box(view, 'Material'), 'pre', doc.material);
      doc.pages.forEach((p, i) => {
        const b = box(view, 'Ursprüngliche Seite ' + (i + 1) + ' · ' + p.role);
        add(b, 'pre', p.text);
        if (p.selfEdits) note(b, 'Deine Änderungen · ' + p.selfEdits);
        if (p.unclear) note(b, 'Bei der Erkennung unsicher · ' + p.unclear);
      });
    });
    tab('KI-Rotstift', () => {
      redpen({ answer, feedback: f }, view);
      for (const edit of f.language.edits) {
        const b = box(view, edit.optional ? 'Freiwilliger Stilvorschlag' : 'Korrektur · ' + edit.kind);
        add(b, 'p', edit.original + ' → ' + edit.replacement);
        note(b, edit.reason);
      }
    });
    let compare;
    const batches = Math.max(1, Math.ceil(doc.notes.length / 8));
    if (corrected && version === 0) {
      tab('Lehrerkorrektur', () => teacher(view, doc));
      compare = tab('Direktvergleich', async () => {
        const split = add(view, 'div', '', 'ownSplit');
        const left = box(split, 'Lehrkraft'),
          right = box(split, 'SchreibCoach');
        note(
          left,
          'Note · ' + (doc.teacherGrade || 'unbekannt') + ' · Punkte · ' + (doc.points || 'unbekannt'),
        );
        note(
          right,
          f.gradeEstimate
            ? 'Unverbindlich · ' + f.gradeEstimate + ' (' + f.qualityScore + ' %)'
            : f.reasons.join(' '),
        );
        const retry = button(view, 'Vergleich fortsetzen', () => activate(compare));
        for (let i = 0; i < batches; i++) {
          say('Hinweise vergleichen · ' + (i + 1) + ' von ' + batches);
          const result = has('compare-' + i)
            ? await get('compare-' + i)
            : await api('compare', { id, version: 0, batch: i });
          if (!has('compare-' + i)) jobs.push({ job: 'compare-' + i });
          if (i === 0) add(view, 'p', result.summary, 'ownNote');
          result.items.forEach((item, j) => {
            const n = doc.notes[i * 8 + j],
              row = box(view, 'Seite ' + (n.page + 1) + ' · ' + item.category);
            if (n.quote) add(row, 'blockquote', n.quote);
            const parts = add(row, 'div', '', 'ownSplit');
            const a = add(parts, 'section'),
              b = add(parts, 'section');
            add(a, 'h4', 'Lehrkraft · ' + n.kind);
            add(a, 'p', n.comment, 'ownTeacher');
            add(b, 'h4', 'SchreibCoach · ' + item.basis);
            add(b, 'p', item.view);
            add(row, 'p', item.reason);
            for (const t of [item.taskLink, item.gradeLink, item.rule]) if (t) note(row, t);
            note(row, 'Sicherheit · ' + item.confidence);
            add(row, 'strong', item.advice);
            sources(row, item.refs);
          });
        }
        retry.remove();
      });
    }
    tab('Lernziele', () => {
      if (f.tip) note(view, f.tip);
      const targets = f.goals.length
        ? f.goals
        : f.competencyRatings
            .filter((c) => c.points !== null)
            .slice(0, 3)
            .map((c) => ({ id: c.competency_id, label: c.label, step: c.reason }));
      if (!targets.length) note(view, 'Für eine Übung brauchen wir noch eine sicher bewertbare Textstelle.');
      for (const t of targets) {
        const b = box(view, t.label);
        add(b, 'p', t.step);
        const job = 'practice-' + version + '-' + t.id;
        const go = button(b, has(job) ? 'Übung öffnen' : 'Übung fürs Trainingslager erstellen', async () => {
          const ex = has(job) ? await get(job) : await api('practice', { id, version, skill: t.id });
          if (!has(job)) jobs.push({ job });
          go.remove();
          practiceCard(b, ex);
        });
      }
    });
    if (version)
      tab('Fassungen vergleichen', async () => {
        const first = await get('grade-0');
        const columns = add(view, 'div', '', 'ownSplit');
        for (const [label, value] of [
          ['Erstfassung', first],
          ['Fassung ' + (version + 1), { answer, feedback: f }],
        ]) {
          const b = box(columns, label);
          note(
            b,
            value.feedback.qualityScore === null ? 'Ohne Gesamtwert' : value.feedback.qualityScore + ' %',
          );
          add(b, 'pre', value.answer);
        }
        for (const r of f.competencyRatings) {
          const old = first.feedback.competencyRatings.find((x) => x.competency_id === r.competency_id);
          if (old?.points != null && r.points != null)
            note(view, r.label + ' · ' + old.points + ' % → ' + r.points + ' % · ' + r.reason);
        }
      });
    if (version === versions - 1)
      tab('Überarbeiten', () => {
        const edit = field(view, 'Deine neue Fassung', answer, 15);
        edit.oninput = () => (dirty = true);
        button(
          view,
          'Neue Fassung bewerten',
          async () => {
            if (edit.value.trim() === answer.trim()) throw Error('Ändere zuerst etwas in deinem Text.');
            say('Die neue Fassung wird bewertet …');
            await api('grade', { id, version: versions, answer: edit.value });
            dirty = false;
            await showEssay(id);
          },
          true,
        );
      });
    await activate(auto && compare ? compare : analysis);
  }
  async function training() {
    page('Übungen aus meinen Aufsätzen');
    const { items } = await api('exercises');
    if (!items.length)
      note(main, 'Wähle bei deinem Aufsatz „Lernziele“. Dort kannst du eine Übung erstellen.');
    for (const item of items) {
      const b = box(main, item.title + ' · Fassung ' + (Number(item.job.split('-')[1]) + 1));
      const btn = button(b, 'Übung öffnen', async () => {
        const ex = await api('result', { id: item.id, job: item.job });
        btn.remove();
        practiceCard(b, ex);
      });
    }
    button(main, 'Meine Aufsätze', history);
  }
  function open(mode) {
    if (dialog.open) return;
    const auth = token,
      scope = activeModule;
    api = (action, p = {}) => accountApi('/pilot/external-' + action, p, auth, scope);
    dialog.showModal();
    page('Meine Aufsätze');
    run(async () => {
      say('Wird geladen …');
      if (mode === 'new') config = await api('list');
      if (mode === 'new' && !Number.isInteger(config.grade))
        throw Error('Bitte zuerst die Klasse im Profil festlegen.');
      if (mode === 'new') start();
      else if (mode === 'camp') await training();
      else await history();
    });
  }
  main.addEventListener('input', (e) => {
    if (
      e.target.closest('.ownMain') &&
      ['Eigenen Aufsatz korrigieren', 'Text überprüfen'].includes(title.textContent)
    )
      dirty = true;
  });
  window.externalEssays = {
    open,
    async camp(parent) {
      const session = token;
      const scope = activeModule;
      try {
        const { items } = await accountApi('/pilot/external-exercises', {}, session, scope);
        if (!items?.length || session !== token || activeModule !== scope || !parent.isConnected) return;
      } catch {
        return;
      }
      const b = add(parent, 'button', 'Übungen aus meinen Aufsätzen');
      b.onclick = () => open('camp');
    },
  };
})();
