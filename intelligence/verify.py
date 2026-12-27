from contextlib import closing
"""Offline audit and idempotent import of frozen results."""
import json,hashlib
from agent import read,H
from pipeline import ROOT,IDS,digest,load
from store import connect,record
from lab import panel,ACTIVE


def audit():
    for path in H.glob('*.json'):
        json.loads(path.read_text(encoding='utf8'),parse_constant=lambda x: int(x))
    result=read('EXPERIMENT_RESULTS')
    for name,value in result['code'].items():
        assert digest(ROOT/name)==value, name
    registry=read('STRATEGY_REGISTRY')
    assert [x['id'] for x in registry]==list(range(1,41))
    sources={x['id'] for x in read('SOURCE_INDEX')}
    assert all(set(x['context_sources'])<=sources for x in registry)
    assert len(panel()[0])==6518
    for symbol in IDS:
        assert result['datasets'][symbol]==load(symbol)[1]==read('DATA_CATALOG')[symbol]['sha256']
    runs=result['experiments']
    assert len(runs)==316 and len(result['folds'])==76
    for f in result['folds']:
        assert runs[f['evaluation']]['start']==f['start']
        assert all(runs[k]['end_exclusive']==f['start'] for k in f['train'])
        assert runs[f['stress']]['bps']==15
    with closing(connect()) as db, db:
        for key,body in runs.items():
            assert key==record(db,'experiment',body)
    print('Verified 316 experiment IDs, 76 folds, 40 strategies and 3 datasets')


if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Run without -O')
    audit()


