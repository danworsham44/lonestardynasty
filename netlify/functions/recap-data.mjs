import recap from './weekly-recap.mjs';

export function formatRecap(d) {
  const lines = [`${d.league} | Season ${d.season} | Week ${d.week}`, 'MATCHUP OF THE WEEK', `${d.matchupOfTheWeek?.teams?.join(' vs ') ?? 'Unavailable'} (${d.matchupOfTheWeek?.source ?? 'unknown'})`, 'BELT', JSON.stringify(d.belt), 'RESULTS'];
  for (const g of d.games ?? []) {
    lines.push(`${g.sides.map(s => `${s.team}: ${s.points}`).join(' | ')} | margin ${g.margin} | matchup ${g.matchupId}`);
    for (const s of g.sides) {
      const players = [...(s.players ?? [])].filter(p => typeof p.points === 'number').sort((a,b)=>b.points-a.points);
      lines.push(`${s.team} starters: ${players.filter(p=>p.starter).map(p=>`${p.name ?? 'ID '+p.id} ${p.points}`).join('; ') || 'Unavailable'}`);
      lines.push(`${s.team} bench: ${players.filter(p=>!p.starter).map(p=>`${p.name ?? 'ID '+p.id} ${p.points}`).join('; ') || 'Unavailable'}`);
    }
  }
  lines.push('TOP PERFORMERS', JSON.stringify(d.topPerformers), `Closest victory matchup: ${d.closestVictory ?? 'Unavailable'}`, `Biggest blowout matchup: ${d.biggestBlowout ?? 'Unavailable'}`, 'STANDINGS (movement: positive = up)');
  for (const t of d.standings ?? []) lines.push(`${t.rank}. ${t.name} | ${t.divisionName ?? 'Unknown division'} | ${t.wins}-${t.losses}-${t.ties} | PF ${t.pf} | movement ${t.movement}`);
  lines.push(`Playoff picture: ${d.playoffPicture?.join(' | ') ?? 'Unavailable'}`, `Playoff odds: ${d.playoffOdds == null ? 'Unavailable' : JSON.stringify(d.playoffOdds)}`, 'WARNINGS', ...(d.warnings ?? []));
  return lines.join('\n')+'\n';
}
export default async function(request) {
  try {
    const result = await recap(request);
    if (!result.ok) return new Response(await result.text(), {status:result.status, headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
    return new Response(formatRecap(await result.json()), {headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=300','Netlify-Vary':'query=week'}});
  } catch (e) { return new Response(`Recap unavailable: ${e.message}`, {status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}}); }
}
export const config = { path: '/recap-data.txt' };
