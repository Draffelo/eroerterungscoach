"""Audit and generate guarded SQL for existing report task documents. No live DB access."""
import argparse
import hashlib
import json
from pathlib import Path
from report_content import grade5bank, editorial_fixes

MODULE = 'bericht_by_gym'
VERSION = '1.0.0'

def encode(obj):
    raw = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    return raw, hashlib.sha256(raw.encode('utf-8')).hexdigest()

def quote(value):
    return "'" + value.replace("'", "''") + "'"

def changes():
    old, new = grade5bank(original=True), grade5bank()
    assert len(old) == len(new) == 202
    assert len({t['id'] for t in old}) == 202
    for a, b in zip(old, new):
        assert {k:v for k,v in a.items() if k != 'prompt'} == {k:v for k,v in b.items() if k != 'prompt'}
        if a != b:
            yield 'task/' + a['id'], a, b
    a = [t for t in old if t['kind'] == 'regular']
    b = [t for t in new if t['kind'] == 'regular']
    if a != b:
        yield 'cycle', a, b

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    statements = []
    audit = []
    for name, old, new in changes():
        before, old_hash = encode(old)
        after, new_hash = encode(new)
        where = 'module='+quote(MODULE)+' AND version='+quote(VERSION)+' AND name='+quote(name)
        statements.append('UPDATE coach_module_documents SET payload='+quote(after)+', sha256='+quote(new_hash)+' WHERE '+where+' AND sha256='+quote(old_hash)+' AND payload='+quote(before)+';')
        audit.append('SELECT '+quote(name)+' AS document, CASE WHEN sha256='+quote(new_hash)+' AND payload='+quote(after)+" THEN 'corrected' WHEN sha256="+quote(old_hash)+" THEN 'old' ELSE 'unexpected' END AS status FROM coach_module_documents WHERE "+where+';')
        if name != 'cycle':
            print(name, old['topic'], '\n  ALT:',old['prompt'],'\n  NEU:',new['prompt'])
    args.output.write_text('-- Guarded editorial patch; execute with D1 file import.\n'+'\n'.join(statements)+'\n'+'\n'.join(audit)+'\n', encoding='utf-8')
    print(f'{len(statements)-1} task documents and one cycle document, if changed. SQL: {args.output}')
    print('Adaptive missions already stored are clarified on read by the Worker.')

if __name__ == '__main__':
    main()
