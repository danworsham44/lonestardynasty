const BASE='https://api.sleeper.app/v1', ID='1311994122080354304';
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const overrides={1:["Miggy’s Wrench Mafia","Let Me See Them TD’s"],2:['DakstreetBoys','CeeDee Nutz'],3:['DemBoyz','Let Me See Them TD’s'],8:['Paper Chaser','Let Me See Them TD’s']};
const round=n=>Math.round(n*100)/100;
async function get(path){const r=await fetch(BASE+path,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(`${path}: HTTP ${r.status}`);return r.json()}
export function build(league,users,rosters,weeks,week,players={}){
 const warnings=['Playoff odds are not exported by this version; do not substitute estimates.','Historical team names use current Sleeper names.'];
 const table=rosters.map(r=>({id:Number(r.roster_id),name:users.find(u=>u.user_id===r.owner_id)?.metadata?.team_name||users.find(u=>u.user_id===r.owner_id)?.display_name||`Team ${r.roster_id}`,division:r.settings?.division,wins:0,losses:0,ties:0,pf:0}));
 const rank=()=>[...table].sort((a,b)=>b.wins-a.wins||b.ties-a.ties||b.pf-a.pf||a.id-b.id).map((t,i)=>({...t,rank:i+1}));
 const byId=id=>table.find(t=>t.id===Number(id));let holder=table.find(t=>norm(t.name)==='dakstreetboys')?.id, belt=[],motw=null,games=[],prior=[],top=[];
 for(let w=1;w<=week;w++){
 const rows=weeks[w-1];if(!Array.isArray(rows)||!rows.length)throw Error(`Week ${w} unavailable`);
 const groups=new Map();for(const m of rows){if(m.matchup_id==null)continue;const g=groups.get(m.matchup_id)||[];g.push(m);groups.set(m.matchup_id,g)}
 const pairs=[...groups.values()].filter(g=>g.length===2&&g.every(m=>byId(m.roster_id)&&typeof m.points==='number')&&g.some(m=>m.points!==0));
 if(w<Number(league.settings.playoff_week_start)&&pairs.length*2!==table.length)throw Error(`Week ${w} incomplete`);
 prior=rank();const ranks=new Map(prior.map(t=>[t.id,t.rank]));
 const quality=g=>{const [a,b]=g.map(m=>ranks.get(Number(m.roster_id)));return [a+b+2*Math.abs(a-b),a+b,Math.min(a,b),Math.min(...g.map(m=>Number(m.roster_id)))]};
 pairs.sort((a,b)=>{const x=quality(a),y=quality(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0});
 const fixed=overrides[w]&&pairs.find(g=>g.every(m=>overrides[w].some(n=>norm(n)===norm(byId(m.roster_id).name))));
 const featured=fixed||pairs[0];motw=featured?{teams:featured.map(m=>byId(m.roster_id).name),source:fixed?'commissioner':'reconstructed using website archive rule'}:null;
 games=pairs.map(g=>{const sides=g.map(m=>({id:Number(m.roster_id),team:byId(m.roster_id).name,points:m.points,players:Object.entries(m.players_points||{}).map(([id,points])=>({id,name:players[id]?.full_name||players[id]?.first_name&&`${players[id].first_name} ${players[id].last_name}`||null,points,starter:(m.starters||[]).map(String).includes(id)}))})).sort((a,b)=>b.points-a.points);return {matchupId:g[0].matchup_id,sides,winner:sides[0].points===sides[1].points?null:sides[0].team,margin:round(sides[0].points-sides[1].points)}});
 const bg=games.find(g=>g.sides.some(s=>s.id===holder));if(bg){const old=holder;if(bg.winner)holder=bg.sides[0].id;belt.push({week:w,entering:byId(old).name,holder:byId(holder).name,result:!bg.winner?'retained on tie':old===holder?'defense':'transfer',game:bg.sides.map(({team,points})=>({team,points}))})}else if(w<Number(league.settings.playoff_week_start)){holder=null;warnings.push(`Belt history incomplete at week ${w}`)}
 for(const g of games){for(const s of g.sides){const t=byId(s.id);t.pf=round(t.pf+s.points);if(!g.winner)t.ties++;else if(g.winner===s.team)t.wins++;else t.losses++}}
 }
 const standings=rank().map(t=>({...t,movement:prior.find(p=>p.id===t.id).rank-t.rank}));const atown=table.find(t=>norm(t.name)==='hauntedhitman')?.division;for(const t of standings)t.divisionName=atown==null||t.division==null?null:t.division===atown?'A-Town':'The Outsiders';
 const leaders=[...new Set(standings.map(t=>t.divisionName))].filter(Boolean).map(d=>standings.find(t=>t.divisionName===d));
 top=games.flatMap(g=>g.sides.flatMap(s=>s.players.filter(p=>p.starter&&typeof p.points==='number').map(p=>({...p,team:s.team})))).sort((a,b)=>b.points-a.points).slice(0,10);
 if(!top.length||top.some(p=>!p.name))warnings.push('Some individual player names or scoring data unavailable.');
 const wins=games.filter(g=>g.winner).sort((a,b)=>a.margin-b.margin);
 return {league:league.name,season:league.season,week,matchupOfTheWeek:motw,belt:{holder:byId(holder)?.name||null,history:belt,weekResult:belt.find(b=>b.week===week)||null},games,topPerformers:top,closestVictory:wins[0]?.matchupId??null,biggestBlowout:wins.at(-1)?.matchupId??null,standings,playoffPicture:week<Number(league.settings.playoff_week_start)&&leaders.length===2?[...leaders,...standings.filter(t=>!leaders.includes(t)).slice(0,2)].map(t=>t.name):null,playoffOdds:null,warnings};
}
export default async function(request){
 if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
 try{const [league,users,rosters,nfl]=await Promise.all([get(`/league/${ID}`),get(`/league/${ID}/users`),get(`/league/${ID}/rosters`),get('/state/nfl')]);
 const completed=String(nfl.season)===String(league.season)?Math.min(17,Number(nfl.week)-1):0;
 const week=Number(new URL(request.url).searchParams.get('week')||completed);
 if(!Number.isInteger(week)||week<1||week>completed)return Response.json({error:'Requested week is not confirmed completed by NFL week rollover',completed},{status:400});
 const weeks=await Promise.all(Array.from({length:week},(_,i)=>get(`/league/${ID}/matchups/${i+1}`)));
 const players=await get('/players/nfl').catch(()=>({}));
 return Response.json(build(league,users,rosters,weeks,week,players),{headers:{'Cache-Control':'public, max-age=300','Netlify-Vary':'query=week'}});
 }catch(e){return Response.json({error:'Recap data unavailable',detail:e.message},{status:503,headers:{'Cache-Control':'no-store'}})}
}
