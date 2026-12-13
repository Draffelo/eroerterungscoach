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
      say(
        e.name === 'TimeoutError'
          ? 'Die Antwort dauert länger. Öffne den gespeicherten Aufsatz erneut, um das Ergebnis zu prüfen.'
          : e.message || 'Bitte versuche es noch einmal.',
      );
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
    // Some mobile exports keep a .jpg name even when the original is WebP.
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const header = String.fromCharCode(...bytes);
    let type = file.type;
    if (type.startsWith('image/')) {
      if (header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP') type = 'image/webp';
      else if (header.startsWith('\xff\xd8\xff')) type = 'image/jpeg';
      else if (header.startsWith('\x89PNG\r\n\x1a\n')) type = 'image/png';
      else throw Error('Bitte verwende ein lesbares Foto als JPEG, WebP oder PNG.');
    }
    return { type, size: file.size, hashes };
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
  async function saveFile(id, file, slot, label) {
    const blob = await download(id, file, slot);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = label + '.' + file.type.split('/')[1];
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function importPages(files, role, existing) {
    const next = [];
    if (files.reduce((sum, f) => sum + f.size, 0) > 32000000 || files.length > 20)
      throw Error('Bitte wähle höchstens 20 Dateien mit zusammen 32 MB.');
    for (const file of files) {
      if (!accepted.split(',').includes(file.type) || !file.size || file.size > 16000000)
        throw Error('Bitte verwende ein Foto oder PDF bis 16 MB.');
      const count = file.type === 'application/pdf' ? await pdf(file, (d) => d.numPages) : 1;
      if (count + next.length + existing > 24) throw Error('Bitte wähle höchstens 24 Seiten.');
      for (let number = 1; number <= count; number++) {
        const c = await render(file, number);
        const thumb = canvas(c.width * 0.25, c.height * 0.25);
        thumb.getContext('2d').drawImage(c, 0, 0, thumb.width, thumb.height);
        next.push({
          source: file,
          number,
          role: role,
          rotation: 0,
          thumb: thumb.toDataURL('image/jpeg'),
        });
      }
    }

    return next;
  }
  // Secondary view only. Keep the uploaded file and the full-colour OCR input intact.
  function readingAid(source, originalLength) {
    const budget = Math.min(900000, 2050000 - originalLength);
    const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
    const copy = canvas(source.width * scale, source.height * scale);
    const ctx = copy.getContext('2d');
    ctx.drawImage(source, 0, 0, copy.width, copy.height);
    const pixels = ctx.getImageData(0, 0, copy.width, copy.height);
    const data = pixels.data;
    let red = 0,
      dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const excess = r - Math.max(g, b);
      if (excess > 36 && g < 150) red++;
      if (r < 120 && excess < 10) dark++;
      const gray = 1.25 * r + 1.6 * Math.max(0, excess - 16);
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    const size = copy.width * copy.height;
    if (red < size * 0.001 || dark < size * 0.004) return null;
    ctx.putImageData(pixels, 0, 0);
    for (const quality of [0.83, 0.65]) {
      const aid = copy.toDataURL('image/jpeg', quality);
      if (aid.length <= budget) return aid;
    }
    return null;
  }
  async function readPages(all) {
    for (const [i, p] of all.entries()) {
      if (p.reading) continue;
      say('Die KI liest Seite ' + (i + 1) + ' von ' + all.length + ' …');
      try {
        const sheet = p.source ? await render(p.source, p.number, p.rotation) : null;
        const image = sheet ? jpeg(sheet) : null;
        p.reading = await api('scan', {
          role: p.role,
          text: p.raw || '',
          image,
          aid: sheet && p.role === roles[0] ? readingAid(sheet, image.length) : null,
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
      const next = await importPages(
        files,
        at < 0 ? role.value : pages[at].role,
        pages.length - (at < 0 ? 0 : 1),
      );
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
        await readPages(all);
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
    page('Einmal prüfen · 1.11.3');
    const draftId = crypto.randomUUID();
    button(main, '← Seiten ändern', back);
    const intro = box(main, 'Stimmt dein Aufsatz so?');
    intro.classList.add('ownReview');
    const detected = pages.some((p) => p.reading.kind === 'Korrigiert')
      ? 'Korrigiert'
      : pages.some(({ reading: r }) => r.kind === 'Unsicher' || r.notes.length || r.grade || r.points)
        ? 'Unsicher'
        : 'Probeaufsatz';
    const notes = pages.flatMap((p, page) =>
      p.reading.notes.map((n) => ({
        ...n,
        page,
        comment: n.comment.trim() || 'Nicht lesbar',
        kind: n.comment.trim() ? n.kind : 'Unklar',
      })),
    );
    const collect = (key) => [...new Set(pages.map((p) => p.reading[key]).filter(Boolean))].join(' · ');
    const grade = collect('grade'),
      score = collect('points');
    const kind = select(
      intro,
      'Aufsatzart',
      ['Probeaufsatz', 'Korrigiert'],
      detected === 'Unsicher' ? (notes.length || grade || score ? 'Korrigiert' : 'Probeaufsatz') : detected,
    );
    if (detected === 'Unsicher')
      note(intro, 'Die Zuordnung ist unsicher. Wähle oben die passende Aufsatzart.');
    const summary = note(intro, '');
    const fold = (parent, title) => {
      const details = add(parent, 'details', '', 'ownFold');
      add(details, 'summary', title);
      return details;
    };
    const ps = pages.map((p, i) => ({
      file: p.source ? files.indexOf(p.source) : null,
      number: p.number,
      rotation: p.rotation,
      role: p.role,
      raw: p.raw || '',
      text: p.role === roles[3] ? '' : p.reading.text,
      selfEdits: p.reading.selfEdits,
      unclear: p.reading.unclear,
      evidence: p.reading.evidence,
      detected: p.reading.kind,
    }));
    // Keep separate planning sheets with the original, out of the essay and its evidence.
    const planRole = 'Schreibplan';
    const separateEssay = pages.some(
      (p) => p.role === roles[0] && !p.reading.planOnly && p.reading.text.trim(),
    );
    if (separateEssay)
      ps.forEach((p, i) => {
        if (p.role === roles[0] && pages[i].reading.planOnly === true) p.role = planRole;
      });
    const assessed = (p) => p.role !== roles[3] && p.role !== planRole;
    const plans = note(intro, '');
    const gap = (text) => /\[unklar\]/i.test(text);
    const hasGap = (p) => assessed(p) && (gap(p.text) || !p.text.trim());
    const notice = add(intro, 'p', '', 'ownWarn');
    const editor = add(intro, 'div');
    const labels = ps.map((p, i) => 'Seite ' + (i + 1) + ' · ' + p.role);
    const choose = ps.length > 1 ? select(editor, 'Alle Seiten', labels) : null;
    const body = add(editor, 'div');
    const extra = fold(intro, 'Aufgabe und Material ergänzen');
    const assignment = field(extra, 'Aufgabentext ohne Bewertung', data.task, 2, 6000);
    const materials = field(extra, 'Weitere Angaben ohne Korrektur', data.material, 2, 24000);
    const embedded = check(extra, 'Alle nötigen Fakten oder Quellen stehen schon im Aufgabentext.');
    const incomplete = check(extra, 'Es fehlen Seiten, Angaben oder Teile des Materials.');
    const join = (role, initial = '') =>
      [initial, ...ps.filter((p) => p.role === role).map((p) => p.text)].filter(Boolean).join('\n\n');
    const task = () => join(roles[1], assignment.value);
    const material = () => join(roles[2], materials.value);
    const needsMaterial =
      ['Bericht', 'Unfallbericht'].includes(data.genre) || data.genre.startsWith('Material');
    const firstGap = ps.findIndex(hasGap);
    let active = firstGap >= 0 ? firstGap : ps.findIndex((p) => p.role === roles[0]);
    function update() {
      const excluded = ps.flatMap((p, i) => (p.role === planRole ? [i + 1] : []));
      plans.hidden = !excluded.length;
      plans.textContent = excluded.length
        ? 'Schreibplan auf Seite ' + excluded.join(', ') + ' · bleibt außerhalb der Bewertung.'
        : '';
      const missing = [];
      const unclear = ps.flatMap((p, i) => (hasGap(p) ? [i + 1] : []));
      if (unclear.length)
        missing.push(
          'Leselücken auf Seite ' + unclear.join(', ') + '. Ersetze [unklar], wenn du es lesen kannst.',
        );
      const hasMaterial = !!material().trim();
      embedded.parentElement.hidden = hasMaterial || !needsMaterial;
      embedded.disabled = hasMaterial || !needsMaterial;
      const open = [];
      if (!task().trim()) open.push('Aufgabe');
      if (needsMaterial && !hasMaterial && !embedded.checked) open.push('Material');
      if (open.length) missing.push('Offen · ' + open.join(' und ') + '.');
      if (missing.length) missing.push('Teilbewertung möglich.');
      notice.hidden = !missing.length;
      notice.textContent = missing.join(' ');
      if (choose)
        ps.forEach((p, i) => (choose.options[i].textContent = labels[i] + (hasGap(p) ? ' · prüfen' : '')));
    }
    function display(i) {
      active = i;
      if (choose) choose.selectedIndex = i;
      body.replaceChildren();
      const p = ps[i],
        source = pages[i];
      if (p.role !== roles[3]) {
        const input = field(
          body,
          p.role === roles[0] ? 'Dein Text vor der Lehrerkorrektur' : p.role,
          p.text,
          7,
          24000,
        );
        input.placeholder = 'Trage hier den lesbaren Text ein.';
        input.oninput = () => {
          p.text = input.value;
          update();
        };
        input.readOnly = p.role === planRole;
        const mark = p.text.search(/\[unklar\]/i);
        if (mark >= 0) {
          input.setSelectionRange(mark, mark + 8);
          requestAnimationFrame(() => {
            if (input.isConnected)
              input.scrollTop = (input.scrollHeight * mark) / p.text.length - input.clientHeight / 2;
          });
        }
      } else note(body, 'Der Bewertungsbogen bleibt für den Vergleich gespeichert.');
      const preview = fold(body, 'Original und Erkennung ansehen');
      if (
        [roles[0], planRole].includes(p.role) &&
        ps.filter((q) => [roles[0], planRole].includes(q.role)).length > 1
      ) {
        const plan = check(preview, 'Nur Schreibplan oder Notizen auf dieser Seite');
        plan.checked = p.role === planRole;
        plan.onchange = () => {
          p.role = plan.checked ? planRole : roles[0];
          labels[i] = 'Seite ' + (i + 1) + ' · ' + p.role;
          update();
          display(i);
        };
      }

      if (source.source) {
        const img = add(preview, 'img');
        img.alt = labels[i];
        img.src = source.thumb;
        img.style.transform = 'rotate(' + p.rotation + 'deg)';
        button(preview, 'Seite vergrößern', async () => {
          img.src = jpeg(await render(source.source, p.number, p.rotation));
          img.style.transform = '';
          img.className = 'ownZoom';
        });
      } else add(preview, 'pre', p.raw);
      note(preview, p.detected + ' · ' + p.evidence);
      if (p.selfEdits) note(preview, 'Eigene Änderungen · ' + p.selfEdits);
      if (p.unclear) note(preview, 'Bei der Erkennung unsicher · ' + p.unclear);
    }
    if (choose) choose.onchange = () => display(choose.selectedIndex);
    extra.oninput = update;
    display(active);
    update();
    const panel = fold(intro, 'Lehrerkorrektur bearbeiten (optional)');
    const teacherGrade = field(panel, 'Note der Lehrkraft', grade, 0, 100);
    const points = field(panel, 'Punkte der Lehrkraft', score, 0, 200);
    const list = add(panel, 'div');
    function summarize() {
      const corrected = kind.value === 'Korrigiert';
      panel.hidden = !corrected;
      summary.textContent = corrected
        ? 'Prüfe nur deinen Text. Die Korrekturen der Lehrkraft werden automatisch getrennt gespeichert.'
        : notes.length || teacherGrade.value || points.value
          ? 'Als Probeaufsatz werden erkannte Lehrerhinweise und Noten weggelassen. Das Original bleibt erhalten.'
          : 'Prüfe nur, ob dein Text richtig gelesen wurde. Lass deine eigenen Fehler stehen.';
    }
    kind.onchange = summarize;
    summarize();
    function editNote(i = 0) {
      list.replaceChildren();
      if (!notes.length) return;
      const n = notes[i];
      const selectNote = select(
        list,
        'Hinweis',
        notes.map(
          (v, j) => j + 1 + ' · S. ' + (v.page + 1) + ' · ' + (v.quote || v.comment || v.kind).slice(0, 48),
        ),
      );
      selectNote.selectedIndex = i;
      selectNote.onchange = () => editNote(selectNote.selectedIndex);
      select(list, 'Seite', labels, labels[n.page]).onchange = (e) => {
        n.page = e.target.selectedIndex;
        editNote(i);
      };
      select(
        list,
        'Art',
        ['Zeichen', 'Ergänzung', 'Randbemerkung', 'Schlussbewertung', 'Bewertungsbogen', 'Unklar'],
        n.kind,
      ).onchange = (e) => (n.kind = e.target.value);
      field(list, 'Textstelle', n.quote, 2, 1200).oninput = (e) => (n.quote = e.target.value);
      field(list, 'Kommentar', n.comment, 2, 3000).oninput = (e) => (n.comment = e.target.value);
      button(list, 'Eintrag löschen', () => {
        notes.splice(i, 1);
        editNote(Math.max(0, i - 1));
        summarize();
      });
    }
    if (notes.length) button(panel, 'Einträge selbst bearbeiten', () => editNote());
    button(panel, 'Hinweis hinzufügen', () => {
      notes.push({ page: active, kind: 'Randbemerkung', comment: '', quote: '' });
      editNote(notes.length - 1);
      summarize();
    });

    const actions = add(intro, 'div', '', 'ownSubmit');
    button(
      actions,
      'Bestätigen und bewerten',
      async () => {
        const corrected = kind.value === 'Korrigiert';
        const doc = {
          ...data,
          detected,
          kind: kind.value,
          teacherGrade: corrected ? teacherGrade.value : '',
          points: corrected ? points.value : '',
          notes: corrected ? notes.filter((n) => n.comment.trim()) : [],
          confirmed: true,
          incomplete: incomplete.checked || ps.some((p) => assessed(p) && !p.text.trim()),
          embedded: !embedded.disabled && embedded.checked && !!task().trim(),
          pages: ps,
          answer: join(roles[0]),
          task: task(),
          material: material(),
          files: await Promise.all(files.map(manifest)),
        };
        if (doc.notes.length > 240)
          throw Error(
            'Zu viele Hinweise für den Vergleich (maximal 240). Du kannst als Probeaufsatz ohne Vergleich bewerten.',
          );
        if (doc.answer.replace(/\[unklar\]/gi, '').trim().length < 5)
          throw Error('Es ist noch kein Aufsatz lesbar. Trage deinen Text ein oder tausche das Foto aus.');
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
    } else
      note(
        b,
        f.reasons.join(' ') +
          ' Du siehst hier die Teilbewertung. Unter „Nachreichen“ kannst du später freiwillig Angaben ergänzen.',
      );
    if (f.reviewNotice) note(b, f.reviewNotice);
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
  function supplementHint(doc, f, grade) {
    const parts = [];
    if (!doc.task.trim()) parts.push('genauer Arbeitsauftrag');
    if (
      (['Bericht', 'Unfallbericht'].includes(doc.genre) || doc.genre.startsWith('Material')) &&
      !doc.material.trim() &&
      !doc.embedded
    )
      parts.push('Fakten oder Quellen zur Aufgabe');
    if (doc.incomplete) parts.push('fehlende Seiten oder Angaben');
    if (/\[unklar\]/i.test([doc.task, doc.material, doc.answer].join(' ')))
      parts.push('unleserliche Stellen');
    if (f && grade !== f.grade) parts.push('Klasse und Textsorte im Profil');
    return parts.length ? 'Noch offen · ' + parts.join(', ') : '';
  }

  function supplementForm(parent, id, version, versions, doc, hint, grade, info) {
    const intro = box(parent, 'Freiwillig ergänzen');
    if (hint) note(intro, hint);
    note(
      intro,
      'Ergänze nur die passenden Felder. Deine bisherige Bewertung kannst du später wieder öffnen.',
    );
    const form = box(parent, 'Angaben prüfen');
    const genre = select(form, 'Textsorte', info.types, doc.genre);
    const adminGrade = isAdmin()
      ? select(
          form,
          'Klassenstufe im Test',
          Array.from({ length: 9 }, (_, i) => String(i + 5)),
          String(grade),
        )
      : null;
    const currentGrade =
      !isAdmin() && Number.isInteger(info.profileGrade) && info.profileGrade !== grade
        ? check(
            form,
            'Mit der aktuellen Profilklasse ' +
              info.profileGrade +
              ' neu bewerten (bisher Klasse ' +
              grade +
              ')',
          )
        : null;
    const task = field(form, 'Genaue Aufgabe und Vorgaben aus dem Unterricht', doc.task, 4, 6000);
    const material = field(form, 'Material, Stichpunkte und Zeugenaussagen', doc.material, 5, 24000);
    const embedded = check(form, 'Alle nötigen Fakten oder Quellen stehen schon im Aufgabentext.');
    embedded.checked = !!doc.embedded;
    const answer = field(
      form,
      'Aufsatz · fehlende Seiten ergänzen oder Lesefehler berichtigen',
      doc.answer,
      7,
    );
    note(form, 'Für inhaltliche Änderungen an deinem Aufsatz nutze „Überarbeiten“.');
    const rubric = field(
      form,
      'Bewertungsbogen oder Lehrerhinweise · nur für Vergleich und Chat',
      doc.rubric || '',
      3,
      12000,
    );
    const targets = [answer, task, material, rubric];
    const attachments = box(parent, 'Foto oder PDF nachreichen');
    note(
      attachments,
      'Wähle die Art des Blatts. Die KI liest die Seiten. Prüfe den erkannten Text vor dem Speichern. Entferne persönliche Daten vorher. Die ganze Datei wird mit dem Aufsatz gespeichert.',
    );
    const role = select(attachments, 'Art der neuen Seiten', roles, 'Aufgabe');
    const pages = [];
    const pending = add(parent, 'div', '', 'ownPages');
    const filesIn = (ps) => [...new Set(ps.map((p) => p.source))];
    function thumbnails() {
      pending.replaceChildren();
      for (const [i, p] of pages.entries()) {
        const card = box(pending, 'Nachtrag ' + (i + 1));
        const image = add(card, 'img');
        image.src = p.thumb;
        image.alt = 'Nachgereichte Seite ' + (i + 1);
        image.style.transform = 'rotate(' + p.rotation + 'deg)';
        select(card, 'Gehört zu', roles, p.role).onchange = (e) => {
          p.role = e.target.value;
          p.reading = null;
        };
        button(card, '↻ Drehen', () => {
          p.rotation = (p.rotation + 90) % 360;
          p.reading = null;
          thumbnails();
        });
        button(card, '↑ Früher', () => {
          [pages[i], pages[i - 1]] = [pages[i - 1], pages[i]];
          thumbnails();
        }).disabled = !i;
        button(card, 'Entfernen', () => {
          pages.splice(i, 1);
          thumbnails();
        });
      }
    }
    async function chooseFiles(files) {
      const extra = await importPages(files, role.value, pages.length);
      if (filesIn([...pages, ...extra]).reduce((n, f) => n + f.size, 0) > 32000000)
        throw Error('Bitte wähle insgesamt höchstens 32 MB.');
      pages.push(...extra);
      dirty = true;
      thumbnails();
    }
    picker(attachments, 'Fotos oder PDF nachreichen', chooseFiles);
    picker(attachments, 'Neue Seite fotografieren', chooseFiles, true);
    button(attachments, 'Neue Seiten lesen', async () => {
      if (!pages.length) throw Error('Wähle zuerst ein Foto oder PDF.');
      await readPages(pages);
      const additions = targets.map(() => []);
      for (const p of pages) {
        const r = p.reading;
        if (p.role !== roles[3]) additions[roles.indexOf(p.role)].push(r.text);
        if (r.notes.length || r.grade || r.points || p.role === roles[3]) {
          additions[3].push(
            [
              p.role === roles[3] ? r.text : '',
              ...r.notes.map((n) => [n.quote, n.comment].filter(Boolean).join(' → ')),
              r.grade,
              r.points,
            ]
              .filter(Boolean)
              .join('\n'),
          );
        }
      }
      for (const [i, el] of targets.entries()) {
        const text = [el.value, ...additions[i]].filter(Boolean).join('\n\n');
        if (text.length > el.maxLength)
          throw Error(
            'Das Feld „' +
              el.parentElement.firstChild.textContent +
              '“ ist zu lang. Kürze es oder nimm weniger Seiten.',
          );
      }
      targets.forEach((el, i) => {
        el.value = [el.value, ...additions[i]].filter(Boolean).join('\n\n');
      });
      for (const p of pages) {
        const row = box(readPagesBox, p.role + ' · Originalseite ' + p.number);
        const img = add(row, 'img');
        img.src = p.thumb;
        img.alt = 'Gelesene Seite';
        img.style.transform = 'rotate(' + p.rotation + 'deg)';
        if ((!p.reading.text && p.role !== roles[3]) || p.reading.unclear)
          note(row, p.reading.unclear || 'Text nicht lesbar. Bitte trage ihn selbst ein.');
      }
      loaded.push(...filesIn(pages));
      pages.length = 0;
      thumbnails();
      notice.textContent =
        'Die gelesenen Seiten stehen jetzt in den Feldern. Prüfe die Reihenfolge und verschiebe Absätze bei Bedarf.';
      form.scrollIntoView({ block: 'start' });
    });
    const notice = note(form, '');
    const readPagesBox = add(parent, 'div', '', 'ownPages');
    const loaded = [];
    const controls = box(parent);
    const confirmed = check(
      controls,
      'Ich habe alles geprüft. Aufgabe, Material und Aufsatz enthalten keine Lehrernote und keine Korrekturen.',
    );
    const complete = check(controls, 'Jetzt liegen alle erforderlichen Angaben vor.');
    complete.checked = !doc.incomplete;
    parent.oninput = () => {
      dirty = true;
    };
    button(
      controls,
      version < 0 ? 'Mit diesem Text bewerten' : 'Speichern und neu bewerten',
      async () => {
        if (pages.length) throw Error('Lies zuerst die neuen Seiten oder entferne sie.');
        if (!confirmed.checked) throw Error('Bitte bestätige zuerst, dass du die Angaben geprüft hast.');
        if (embedded.checked && !task.value.trim())
          throw Error('Trage die Aufgabe ein oder entferne das Häkchen beim Aufgabentext.');
        if (embedded.checked && material.value.trim())
          throw Error('Du hast Material eingetragen. Entferne bitte das Häkchen beim Aufgabentext.');

        const slots = [...(doc.attachments || [])];
        for (const [i, file] of loaded.entries()) {
          say('Nachtrag ' + (i + 1) + ' speichern …');
          const { slot } = await api('attachment', { id, file: await manifest(file) });
          await upload(id, file, slot);
          slots.push(slot);
        }
        const supplement = {
          source: version,
          genre: genre.value,
          task: task.value,
          material: material.value,
          embedded: embedded.checked,
          rubric: rubric.value,
          complete: complete.checked,
          confirmed: true,
          attachments: [...new Set(slots)],
          anchorGrade: adminGrade
            ? Number(adminGrade.value)
            : currentGrade?.checked
              ? info.profileGrade
              : grade,
        };
        say('Ich prüfe deinen Aufsatz mit den neuen Angaben …');
        await api('grade', { id, version: versions, answer: answer.value, supplement });
        dirty = false;
        await showEssay(id, true, versions);
      },
      true,
    );
  }

  async function discussion(parent, id, version, answer, { initialQuote = '', preview = false } = {}) {
    const b = box(parent, 'Frage zu deinem Aufsatz');
    note(
      b,
      'Markiere eine Stelle im Text oder frage zum ganzen Aufsatz. Der Chat bleibt bei dieser Bewertung. Fehlende Unterlagen kannst du unter „Nachreichen“ ergänzen.',
    );
    const text = field(b, 'Dein Text zum Markieren', answer, 6);
    text.readOnly = true;
    const quote = field(b, 'Ausgewählte Stelle', initialQuote, 2, 1000);
    quote.readOnly = true;
    button(b, 'Markierung übernehmen', () => {
      const chosen = text.value.slice(text.selectionStart, text.selectionEnd).trim();
      if (!chosen || chosen.length > 1000) throw Error('Markiere bis zu 1.000 Zeichen im Aufsatz.');
      quote.value = chosen;
    });
    button(b, 'Ganzen Text besprechen', () => {
      quote.value = '';
    });
    const log = add(parent, 'section', '', 'ownThread');
    const { messages } = await api('messages', { id, version, preview });
    function bubble(turn) {
      const mine = add(log, 'article', '', 'ownQuestion');
      add(mine, 'strong', 'Du');
      if (turn.quote) add(mine, 'blockquote', turn.quote);
      add(mine, 'p', turn.question);
      const reply = box(log, 'SchreibCoach');
      if (turn.passage && turn.passage !== turn.quote) add(reply, 'blockquote', turn.passage);
      add(reply, 'p', turn.response);
      return reply;
    }
    messages.forEach(bubble);
    const compose = box(parent);
    const question = field(compose, 'Deine Frage', '', 3, 1600);
    question.placeholder = 'Warum ist meine Begründung hier noch zu kurz?';
    question.oninput = () => (dirty = !!question.value.trim());
    button(
      compose,
      'Frage senden',
      async () => {
        if (!question.value.trim()) throw Error('Schreibe zuerst deine Frage.');
        say('Der SchreibCoach liest deine Frage …');
        const turn = await api('chat', {
          id,
          version,
          turn: messages.length,
          preview,
          quote: quote.value,
          question: question.value.trim(),
        });
        messages.push(turn);
        question.value = '';
        dirty = false;
        bubble(turn).scrollIntoView({ block: 'nearest' });
      },
      true,
    );
  }

  async function showEssay(id, auto = false, desired = -1) {
    const info = await api('open', { id });
    const { document: initial, jobs } = info;
    let doc = initial,
      grade = info.grade;
    const has = (job) => jobs.some((j) => j.job === job);
    const corrected = doc.kind === 'Korrigiert';
    const versions = jobs.filter((j) => j.job.startsWith('grade-')).length;
    let version = desired >= 0 ? desired : Math.max(0, versions - 1);
    const get = (job) => api('result', { id, job });
    page(doc.title);
    const top = box(main);
    button(top, '← Meine Aufsätze', () => {
      if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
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
        if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
        dirty = false;
        say('Dein Aufsatz wird unabhängig bewertet …');
        await api('grade', { id, version: 0 });
        await showEssay(id, true);
      };
      note(
        top,
        'Dein Aufsatz ist gespeichert. Starte die Korrektur direkt. Du brauchst keine Fotos oder Lehrerhinweise erneut zu bestätigen.',
      );
      button(top, 'Korrektur starten', submit, true);
      const extras = add(main, 'div');
      button(top, 'Text prüfen oder Unterlagen nachreichen', () => {
        if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
        dirty = false;
        extras.replaceChildren();
        supplementForm(extras, id, -1, 0, doc, supplementHint(doc, null, grade), grade, info);
      });
      button(top, 'Text besprechen', async () => {
        if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
        dirty = false;
        extras.oninput = null;
        extras.replaceChildren();
        await discussion(extras, id, 0, doc.answer, { preview: true });
      });
      if (auto) await submit();
      return;
    }
    const result = await get('grade-' + version);
    const { answer, feedback: f } = result;
    doc = { ...initial, ...result.basis, answer };
    grade = doc.anchorGrade || grade;
    const original = result.original ?? version === 0;
    const hint = supplementHint(doc, f, grade);
    if (result.kind === 'supplement') note(top, 'Mit nachgereichten Angaben neu bewertet · Klasse ' + grade);
    if (!original)
      note(top, 'Du siehst eine Überarbeitung. Die Bewertung aus der Schule gehört zur Erstfassung.');
    if (versions > 1) {
      const labels = Array.from({ length: versions }, (_, i) => (i ? 'Stand ' + (i + 1) : 'Erstfassung'));
      const s = select(top, 'Fassung', labels, labels[version]);
      s.onchange = () => {
        if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) {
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
      if (dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
      dirty = false;
      view.oninput = null;
      view.replaceChildren();
      for (const { b } of tabs) b.setAttribute('aria-pressed', String(b === btn));
      await tabs.find((t) => t.b === btn).render();
      if (btn === supplement || btn === chat) nav.scrollIntoView({ block: 'start' });
    }
    const analysis = tab('Gesamtanalyse', () => feedback(view, f));
    const supplement = tab('Nachreichen', () =>
      supplementForm(view, id, version, versions, doc, hint, grade, info),
    );
    let selectedQuote = '';
    const chat = tab('Text besprechen', async () => {
      const initialQuote = selectedQuote;
      selectedQuote = '';
      await discussion(view, id, version, answer, { initialQuote });
    });
    function discussPassage(parent, text) {
      if (!text || text.length > 1000 || !answer.includes(text)) return;
      button(parent, 'Diese Stelle besprechen', () => {
        selectedQuote = text;
        return activate(chat);
      });
    }
    if (has('preview-chat-000'))
      tab('Chat vor der Bewertung', () => discussion(view, id, 0, initial.answer, { preview: true }));

    tab('Original', () => {
      for (const [i, slot] of (doc.attachments || []).entries()) {
        button(view, 'Nachtrag ' + (i + 1) + ' herunterladen', async () => {
          const file = await get('attachment-' + slot);
          await saveFile(id, file, slot, 'Nachtrag-' + (i + 1));
        });
      }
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
          await saveFile(id, file, p.file, 'Original-' + (p.file + 1));
        });
      });
    });
    tab('Text', () => {
      if (version || result.basis) add(box(view, 'Bewerteter Text'), 'pre', answer);
      if (doc.rubric) add(box(view, 'Nachgereichter Bewertungsbogen'), 'pre', doc.rubric);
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
        discussPassage(b, edit.original);
      }
    });
    let compare;
    const batches = Math.max(1, Math.ceil(doc.notes.length / 8));
    if (corrected && original) {
      const prefix = version ? 'review-' + version + '-' : 'compare-';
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
          const result = has(prefix + i)
            ? await get(prefix + i)
            : await api('compare', { id, version, batch: i });
          if (!has(prefix + i)) jobs.push({ job: prefix + i });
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
            discussPassage(row, n.quote);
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
    await activate(analysis);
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
      (title.textContent === 'Eigenen Aufsatz korrigieren' || title.textContent.startsWith('Einmal prüfen'))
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
