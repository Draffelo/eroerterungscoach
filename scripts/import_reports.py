"""Generiert lokales D1-Import-SQL. Sendet keine Daten und führt kein SQL aus."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from report_content import grade5bank

MODULE = 'bericht_by_gym'
VERSION = '1.0.0'
FILES = ('sources curriculum_bavaria competencies competency_levels didactic_rules writing_standards assessment_principles typical_errors teaching_methods example_tasks calibration_examples micro_tasks feedback.schema feedback.example').split()

def records(archive):
    for name in FILES:
        obj=json.loads(archive.read(name+'.json'))
        if not name.startswith('feedback.') and (obj['module']!=MODULE or obj['version']!=VERSION):
            raise ValueError('Falsches Modul oder Version: '+name)
        yield name,obj
    tasks=grade5bank()
    for task in tasks:
        yield 'task/'+task['id'],task
    yield 'cycle',[t for t in tasks if t['kind']=='regular']
    yield 'camp-index',[{k:t[k] for k in ('id','title','topic','course','level','slot','ids')} for t in tasks if t['kind']=='camp']

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    def sql(value):
        return "'"+value.replace("'","''")+"'"
    with ZipFile(args.package) as archive:
        statements=[]
        for name,obj in records(archive):
            raw=json.dumps(obj,ensure_ascii=False,separators=(',',':'))
            digest=hashlib.sha256(raw.encode()).hexdigest()
            values=','.join(map(sql,(MODULE,VERSION,name,raw,digest)))
            statements.append('INSERT INTO coach_module_documents(module,version,name,payload,sha256) VALUES('+values+') ON CONFLICT(module,version,name) DO UPDATE SET sha256=CASE WHEN sha256=excluded.sha256 THEN sha256 ELSE NULL END;')
    args.output.write_text('\n'.join(statements)+'\n',encoding='utf-8')
    print(f'{len(statements)} Dokumente für {MODULE} {VERSION}.')
if __name__=='__main__':
    main()
