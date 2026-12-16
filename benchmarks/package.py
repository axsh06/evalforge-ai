from pathlib import Path
from app.metrics import score,aggregate,paired
import json,itertools

folder=Path("benchmarks")
runs=[]
for (model,prompt),items in itertools.groupby(map(json.loads,(folder/'results.jsonl').read_text().splitlines()),lambda x:(x['model'],x['prompt'])):
    rows=list(items)
    runs.append(dict(name=model.split(':')[-1].upper()+' / '+prompt,model=model,rows=[{**x,'metrics':score(x)} for x in rows],summary=aggregate(rows)))
data=dict(runs=runs,atlas=json.loads((folder/'atlas.json').read_text()),nexus=json.loads((folder/'nexus.json').read_text()),paired=paired(runs[1]['rows'],runs[2]['rows']))
Path('frontend/public/bench.json').write_text(json.dumps(data,ensure_ascii=False))
Path('frontend/public/suite.jsonl').write_bytes(Path('datasets/suite.jsonl').read_bytes())
print(data['paired'])
