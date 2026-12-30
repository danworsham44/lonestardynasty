import json, urllib.request, datetime, pathlib
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'LSD-stock-tracker/1.0'}),timeout=60) as r:
        return json.load(r)
base='https://api.sleeper.app/v1/league/'
league='1311994122080354304'
while True:
    nxt=get(base+league).get('successor_league_id')
    if not nxt or nxt==league: break
    league=nxt
rosters=get(base+league+'/rosters')
values=get('https://api.fantasycalc.com/values/current?isDynasty=true&numQbs=2&numTeams=10&ppr=1')
assert len(rosters)==10 and len(values)>100
now=datetime.datetime.now(datetime.timezone.utc)
players={str(v['player']['sleeperId']):{'value':v['value'],'position':v['player'].get('position'),'name':v['player'].get('name')} for v in values if v.get('player',{}).get('sleeperId') and isinstance(v.get('value'),(int,float))}
teams={}
for r in rosters:
    ids=list(map(str,r.get('players') or []))
    matched=[players[i] for i in ids if i in players]
    assert matched
    teams[str(r['roster_id'])]={'value':sum(p['value'] for p in matched),'players':ids,'unmatched':[i for i in ids if i not in players],'positions':{pos:sum(p['value'] for p in matched if p['position']==pos) for pos in ['QB','RB','WR','TE']}}
for t in teams.values(): t['rank']=1+sum(x['value']>t['value'] for x in teams.values())
root=pathlib.Path('stock-data')
root.mkdir(exist_ok=True)
stamp=now.strftime('%Y-%m-%dT%H-%M-%SZ')
snap={'timestamp':now.isoformat(),'format':'superflex','league':league,'teams':teams,'players':players,'pickOwnership':get(base+league+'/traded_picks')}
(root/(stamp+'.json')).write_text(json.dumps(snap,separators=(',',':')))
p=root/'history.json'
history=json.loads(p.read_text()) if p.exists() else []
history.append({'timestamp':snap['timestamp'],'format':'superflex','league':league,'teams':{k:{'value':v['value'],'rank':v['rank']} for k,v in teams.items()}})
p.write_text(json.dumps(history,separators=(',',':')))
