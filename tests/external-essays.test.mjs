import test from 'node:test';
import assert from 'node:assert/strict';
import { compareEssay, gradeEssay, scan } from '../backend/external-assessment.js';
const answer = 'Der Grund ist wichtig.';
const doc = {
  answer,
  teacherGrade: 'Note 4',
  points: '13 Punkte',
  notes: [{ kind: 'Randbemerkung', quote: 'Grund', comment: 'Ganz falsch!' }],
};
const ctx = {
  grade: 10,
  learner_grade: 10,
  external: true,
  weights: { K03: 100 },
  targets: [{ id: 'K03', name: 'Begründung' }],
  sources: [{ id: 'test' }],
  task: { form: 'Erörterung', student_task: 'Erörtere.', materials: [] },
  rules: [
    {
      id: 'S',
      statement: 'Alternative Gliederung',
      authority: 'didaktischer_vorschlag',
      evidence_ids: ['test'],
    },
  ],
};
test('Only reviewed text reaches the independent model. Missing context prevents overall marks.', async () => {
  let calls = 0;
  const ai = {
    route: { category: 'essay' },
    call: async (env, r, p, system, input, schema, name, image) => {
      calls++;
      assert.equal(image, null);
      assert.equal(input.answer, answer);
      assert.doesNotMatch(JSON.stringify(input), /Note 4|Ganz falsch|13 Punkte/);
      return {
        model: 'fixture',
        value: {
          criteria: [
            {
              competency_id: 'K03',
              status: 'beobachtet',
              level: 4,
              points: 80,
              reason: 'Textbeleg',
              quote: 'Grund',
              next_action: 'Begründung prüfen.',
              evidence_ids: ['test'],
            },
          ],
          overall: 'Geprüft.',
          expert_hint: 'Warum?',
          completion: { fulfilled: true, standard: 'Erfüllt', strength: 'Klar.', improve: '', question: '' },
          language_errors: [],
          style_suggestions: [],
          revision_comparison: null,
        },
      };
    },
  };
  assert.equal((await gradeEssay(ai, ctx, answer, false)).gradeEstimate, 2);
  assert.equal(
    (
      await gradeEssay(
        ai,
        { ...ctx, task: { form: 'Erörterung', student_task: '', materials: [] } },
        answer,
        false,
      )
    ).gradeEstimate,
    null,
  );
  assert.equal((await gradeEssay(ai, ctx, answer, true)).qualityScore, null);
  assert.equal((await gradeEssay(ai, { ...ctx, learner_grade: 7 }, answer, false)).gradeEstimate, null);
  assert.equal(calls, 4);
});
test('Agreement and disagreement keep a real rule. Unknown anchors, unclear margins and false curriculum claims are downgraded.', async () => {
  const categories = [
    'Zustimmung',
    'Besonders gelungene Lehrerkorrektur',
    'Teilweise Zustimmung',
    'Begründete abweichende Einschätzung',
  ];
  const item = {
    category: categories[3],
    index: 0,
    confidence: 'hoch',
    basis: 'Didaktische Empfehlung',
    view: 'Andere Reihenfolge zulässig.',
    reason: 'Die Argumente hängen zusammen.',
    ruleId: 'S',
    taskLink: 'Offener Aufbau',
    gradeLink: 'Klasse 10',
    advice: 'Begründe die Reihenfolge.',
  };
  const compare = async (patch, note = {}) =>
    (
      await compareEssay(
        { ask: async () => ({ summary: 'Test', items: [{ ...item, ...patch }] }) },
        ctx,
        doc,
        { language: { edits: [] } },
        [{ ...doc.notes[0], ...note }],
      )
    ).items[0];
  for (const category of categories) assert.equal((await compare({ category })).category, category);
  assert.equal((await compare({})).refs[0].id, 'test');
  for (const result of [
    await compare({ ruleId: 'fake' }),
    await compare({ basis: 'Lehrplan' }),
    await compare({}, { kind: 'Unklar' }),
    await compare({}, { quote: 'Kein Textbeleg' }),
  ])
    assert.equal(result.category, 'Nicht sicher beurteilbar');
});
test('Reading instructions explicitly cover same-colour edits, uncertain authorship and faithful transcription', async () => {
  await scan(
    {
      ask: async (system, input, schema, name, image) => {
        assert.match(system, /gleichfarbige/);
        assert.match(system, /Farbe allein reicht nie/);
        assert.match(system, /wortgetreu/);
        assert.match(system, /unklar/);
        assert.ok(schema.required.includes('selfEdits'));
        assert.ok(schema.required.includes('notes'));
        assert.equal(image, 'fixture');
      },
    },
    'Schülertext',
    '',
    'fixture',
  );
});
