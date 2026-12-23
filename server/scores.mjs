import { DatabaseSync } from 'node:sqlite'
import { legacyMap } from '../shared/maps.mjs'
import { departments } from './arena.mjs'

// 8 x 8 artwork uses the same palette as the avatar editor. A matching design
// can be drawn by anyone. Only a ranked achievement unlocks its title.
const awards=[
  ['First Responder','Win a ranked match',p=>p.wins>0,[
    '00011000','00144100','01444410','14400441','14400441','01444410','00144100','00011000']],
  ['Hot Streak','Get a five-tag streak',p=>p.streak>=5,[
    '00030000','00330000','00323030','03223330','03222330','32242233','03244230','00322300']],
  ['Sharpshooter','Hit 50% over 20+ shots in a round',p=>p.aim>0,[
    '00222200','02000020','20022002','20244202','20244202','20022002','02000020','00222200']],
  ['Department Lead','Win Department Wars',p=>p.departmentWins>0,[
    '00555500','05544550','05400450','00555500','00055000','01555510','14100141','01000010']],
  ['All-Rounder','Win in three different games',p=>p.records.filter(r=>r.wins).length>=3,[
    '00066000','00644600','06644660','64444446','06644660','00644600','00066000','00666600']],
  ['Office Legend','Lead a completed month in XP',p=>p.monthsWon>0,[
    '00044000','40022004','24022042','22422422','02222220','02166120','02222220','00444400']],
].map(([name,goal,qualified,art])=>({name,goal,qualified,badge:art.join('')}))

export class Scores {
  constructor(file) {
    this.db = new DatabaseSync(file, { timeout: 250 })
    this.boardCache = new Map()
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS championships(id INTEGER PRIMARY KEY,ended INTEGER,ranked INTEGER,results TEXT);
      CREATE TABLE IF NOT EXISTS devices(device TEXT PRIMARY KEY,player TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS matches(
        id INTEGER PRIMARY KEY, ended INTEGER,game TEXT,ranked INTEGER,results TEXT
      );
      CREATE INDEX IF NOT EXISTS matches_ranked_ended ON matches(ranked, ended);
      CREATE TABLE IF NOT EXISTS scores(
        match INTEGER,player TEXT, name TEXT,avatar INTEGER,win INTEGER, xp INTEGER,
        score INTEGER, hits INTEGER,shots INTEGER,deaths INTEGER,streak INTEGER,best REAL
      );
      CREATE INDEX IF NOT EXISTS scores_match ON scores(match);
      CREATE INDEX IF NOT EXISTS scores_player ON scores(player);
      CREATE TABLE IF NOT EXISTS department_results(
        match INTEGER, faction INTEGER, win INTEGER, control INTEGER, PRIMARY KEY(match, faction)
      );
      CREATE TABLE IF NOT EXISTS department_members(
        player TEXT PRIMARY KEY, faction INTEGER NOT NULL CHECK(faction BETWEEN 0 AND 2)
      );
      CREATE TABLE IF NOT EXISTS pulse_precision(
        player TEXT, match INTEGER, heads INTEGER, torso INTEGER, legs INTEGER, longest REAL,
        PRIMARY KEY(player, match)
      );
    `)
    if (
      !this.db
        .prepare('PRAGMA table_info(matches)')
        .all()
        .some((c) => c.name === 'mapId')
    ) {
      this.db.exec(`BEGIN;
      ALTER TABLE matches ADD COLUMN mapId TEXT;
      UPDATE matches SET mapId=CASE game WHEN 'pulse' THEN 'plaza' WHEN 'apex' THEN 'coast' ELSE 'belt' END;
      COMMIT;`)
    }
    if (
      !this.db
        .prepare('PRAGMA table_info(matches)')
        .all()
        .some((c) => c.name === 'mode')
    )
      this.db.exec("ALTER TABLE matches ADD COLUMN mode TEXT DEFAULT 'solo'")
  }
  saveCup(result){
    this.db.prepare('INSERT INTO championships(ended,ranked,results) VALUES(?,?,?)')
      .run(Date.now(),+(result.board.length>1),JSON.stringify(result))
  }
  cups(practice){
    return this.db.prepare('SELECT ended,results FROM championships WHERE ranked=? ORDER BY id DESC LIMIT 12')
      .all(+!practice).map(row=>({ended:row.ended,...JSON.parse(row.results)}))
  }
  linkedPlayer(id) {
    return this.db.prepare('SELECT player FROM devices WHERE device=?').get(id)?.player || id
  }
  link(id, player) {
    this.db.prepare('INSERT INTO devices (device,player) VALUES (?,?)').run(id, player)
  }
  linkedDevices(player) {
    return this.db.prepare('SELECT device FROM devices WHERE player=?').all(player).map((r) => r.device)
  }
  unlink(player, device = '') {
    if (device) return this.db.prepare('DELETE FROM devices WHERE player=? AND device=?').run(player, device).changes
    return this.db.prepare('DELETE FROM devices WHERE player=?').run(player).changes
  }
  draft(roster){
    if(roster.length!==9)throw new RangeError('Department Wars needs nine seats including bots')
    const seats=new Array(9),filled=[0,0,0],members=[0,0,0]
    const newcomers=[],overflow=[],bots=[]
    const home=this.db.prepare('SELECT faction FROM department_members WHERE player=?')
    const remember=this.db.prepare('INSERT INTO department_members(player,faction) VALUES(?,?)')
    const assign=(p,faction)=>{
      seats[faction+3*filled[faction]]=p
      filled[faction]++
    }
    const openTeam=()=>[0,1,2].sort((a,b)=>filled[a]-filled[b]||members[a]-members[b])[0]
    this.db.exec('BEGIN')
    try{
      for(const row of this.db.prepare('SELECT faction,COUNT(*) n FROM department_members GROUP BY faction').all())
        members[row.faction]=row.n
      // Reserve returning colleagues' places before assigning newcomers.
      // Overflow transfers only apply to this match, never to their profile.
      for(const player of roster){
        if(player.bot){bots.push(player);continue}
        const faction=home.get(player.id)?.faction
        if(faction==null)newcomers.push(player)
        else if(filled[faction]<3)assign(player,faction)
        else overflow.push(player)
      }
      for(const player of newcomers){
        const faction=openTeam()
        assign(player,faction)
        remember.run(player.id,faction)
        members[faction]++
      }
      for(const player of overflow)assign(player,openTeam())
      for(let i=0;i<9;i++)if(!seats[i])seats[i]=bots.shift()
      this.db.exec('COMMIT')
      return seats
    }catch(error){
      try{this.db.exec('ROLLBACK')}catch{}
      throw error
    }
  }
  save(game, rows, time = Date.now(), mapId = legacyMap[game], mode = 'solo', leavers = []) {
    const people = [...rows.filter((p) => !p.bot), ...leavers.filter((p) => !p.bot)],
      ranked = +(people.length >= 2)
    this.db.exec('BEGIN')
    try {
      const id = this.db
        .prepare('INSERT INTO matches(ended,game,ranked,results,mapId,mode) VALUES(?,?,?,?,?,?)')
        .run(time, game, ranked, JSON.stringify(rows), mapId, mode).lastInsertRowid
      const insert = this.db.prepare('INSERT INTO scores VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      for (const p of people)
        insert.run(
          id,
          p.id,
          p.name,
          p.avatar ?? 0,
          +p.win,
          p.xp,
          p.score,
          p.hits,
          p.shots,
          p.deaths,
          p.top,
          p.best || null,
        )
      if(ranked&&mode==='departments'){
        // Late joiners can first appear after the opening draft.
        const home=this.db.prepare('INSERT OR IGNORE INTO department_members(player,faction) VALUES(?,?)')
        for(const p of people)if(p.faction!=null)home.run(p.id,p.faction)
        const insertTeam=this.db.prepare('INSERT INTO department_results VALUES(?,?,?,?)')
        for(const faction of departments.keys()){
          const player=rows.find(p=>p.faction===faction)
          if(player)insertTeam.run(id,faction,+player.win,player.control??0)
        }
      }
      if(ranked&&game==='pulse'&&mode!=='range'&&mode!=='roof'){
        const add=this.db.prepare('INSERT INTO pulse_precision VALUES(?,?,?,?,?,?)')
        for(const p of people)add.run(p.id,id,p.heads||0,p.torso||0,p.legs||0,p.longest||0)
      }
      this.db.exec('COMMIT')
      this.boardCache.clear()
      if(ranked)this.honorCache=null
    } catch (error) {
      try { this.db.exec('ROLLBACK') } catch {}
      throw error
    }
  }
  honors(){
    const now=new Date()
    const start=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)
    if(this.honorCache?.start===start)return this.honorCache.result
    const teams=this.db.prepare(`SELECT faction,COUNT(*) played,SUM(win) wins,SUM(control) control
      FROM department_results GROUP BY faction`).all()
    const standings=departments.map((name,faction)=>({name,faction,played:0,wins:0,control:0,
      ...teams.find(t=>t.faction===faction)})).sort((a,b)=>b.wins-a.wins||b.control-a.control)
    // The month closes at midnight UTC. Use the last display name that the
    // winner used during that month, even if they subsequently rename.
    const champions=this.db.prepare(`WITH results AS (
      SELECT strftime('%Y-%m',m.ended/1000,'unixepoch') month,
        player,name,s.xp,s.win,m.ended,m.id FROM scores s JOIN matches m ON m.id=s.match
      WHERE m.ranked=1 AND m.ended<?),
      names AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY month,player ORDER BY ended DESC,id DESC) recent FROM results),
      totals AS (SELECT month,player,MAX(CASE WHEN recent=1 THEN name END) name,
        SUM(xp) xp,SUM(win) wins,COUNT(*) played FROM names GROUP BY month,player),
      positions AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY month ORDER BY xp DESC,wins DESC,played,name,player) pos FROM totals)
      SELECT month,player,name,xp,wins FROM positions WHERE pos=1 ORDER BY month DESC`).all(start)
    const monthsWon=new Map()
    for(const c of champions)monthsWon.set(c.player,(monthsWon.get(c.player)||0)+1)
    const records=this.db.prepare(`WITH highs AS (
      SELECT m.game,m.mode,m.mapId,s.name,s.score,ROW_NUMBER() OVER(
        PARTITION BY m.game ORDER BY s.score DESC,m.ended,m.id,s.player) pos
      FROM scores s JOIN matches m ON m.id=s.match WHERE m.ranked=1 AND s.score>0)
      SELECT game,mode,mapId,name,score FROM highs WHERE pos=1 ORDER BY game`).all()
    // Deliberately separate records with different units. Desk scores count
    // whole seconds upright. Exclude winners, zero-shot rounds and practice.
    const specials=this.db.prepare(`WITH awards AS (
      SELECT 'Fastest lap' award,s.name,m.mapId,s.best value,'s' unit,s.best priority,m.id
        FROM scores s JOIN matches m ON s.match=m.id WHERE m.ranked=1 AND m.game='apex' AND s.best>0
      UNION ALL SELECT 'Longest laser tag',s.name,m.mapId,p.longest,'m',-p.longest,m.id
        FROM pulse_precision p JOIN scores s ON p.player=s.player AND p.match=s.match
        JOIN matches m ON p.match=m.id WHERE p.longest>0 AND m.ranked=1
      UNION ALL SELECT 'Best aim · 20+ shots',s.name,m.mapId,100.0*s.hits/s.shots,'%',-1.0*s.hits/s.shots,m.id
        FROM pulse_precision p JOIN scores s ON p.player=s.player AND p.match=s.match
        JOIN matches m ON p.match=m.id WHERE m.ranked=1 AND s.shots>=20
      UNION ALL SELECT 'Fastest trip downstairs',s.name,m.mapId,s.score,'s',s.score,m.id
        FROM scores s JOIN matches m ON s.match=m.id WHERE m.ranked=1 AND m.mode='collapse'
        AND s.deaths>0 AND s.win=0 AND s.score>=0
    ), ranked AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY award ORDER BY priority,id,name) pos FROM awards)
    SELECT award,name,mapId,ROUND(value,2) value,unit FROM ranked WHERE pos=1 ORDER BY award`).all()
    const result={departments:standings,records,specials,
      champions:champions.slice(0,12).map(({month,name,xp,wins})=>({month,name,xp,wins}))}
    this.honorCache={start,result,monthsWon}
    return result
  }
  title(id,badge){
    if(!awards.some(a=>a.badge===badge))return ''
    return this.profile(id).titles.find(t=>t.badge===badge&&t.earned)?.name??''
  }
  profile(id){
    const record=this.db.prepare(`SELECT COUNT(*) games,COALESCE(SUM(win),0) wins,COALESCE(MAX(score),0) best,
      COALESCE(MAX(streak),0) streak,COALESCE(SUM(xp),0) xp,
      COUNT(CASE WHEN shots>=20 AND hits*2>=shots THEN 1 END) aim,
      COUNT(CASE WHEN mode='departments' AND win=1 THEN 1 END) departmentWins,
      COUNT(CASE WHEN ended>=? THEN 1 END) weekly,
      COUNT(DISTINCT CASE WHEN ended>=? THEN game END) variety
      FROM scores s JOIN matches m ON m.id=s.match WHERE s.player=? AND ranked=1`)
    const since=Date.now()-7*86400000
    const stats=record.get(since,since,id)
    stats.department=this.db.prepare('SELECT faction FROM department_members WHERE player=?').get(id)?.faction??-1
    // Keep old standings intact without treating missing pre-v8 hit regions
    // as misses. Range plates and the push-only Roof mode are not duels.
    const precision=this.db.prepare(`SELECT COUNT(*) games,COALESCE(SUM(s.hits),0) hits,COALESCE(SUM(s.shots),0) shots,
      COALESCE(SUM(p.heads),0) heads,COALESCE(SUM(p.torso),0) torso,COALESCE(SUM(p.legs),0) legs,
      COALESCE(MAX(p.longest),0) longest FROM pulse_precision p JOIN scores s
      ON s.match=p.match AND s.player=p.player WHERE p.player=?`).get(id)
    precision.accuracy=precision.shots?Math.round(1000*precision.hits/precision.shots)/10:0
    const opponents=this.db.prepare(`SELECT b.name,COUNT(*) games,SUM(CASE WHEN b.win>a.win THEN 1 ELSE 0 END) losses,
      SUM(CASE WHEN b.win<a.win THEN 1 ELSE 0 END) wins
      FROM scores a JOIN scores b ON b.match=a.match AND a.player<>b.player
      JOIN matches m ON m.id=a.match WHERE a.player=? AND m.ranked=1
      GROUP BY b.player ORDER BY games DESC,losses DESC LIMIT 8`).all(id)
    const rival=opponents[0]
    const employee=this.db.prepare(`SELECT s.name,SUM(s.xp) xp FROM scores s JOIN matches m ON m.id=s.match
       WHERE ranked=1 AND ended>=? GROUP BY s.player ORDER BY xp DESC,SUM(s.win) DESC,s.player LIMIT 1`).get(since)
    const records=this.db.prepare(`SELECT game,MAX(score) best,SUM(win) wins,MAX(streak) streak FROM scores s
      JOIN matches m ON m.id=s.match WHERE s.player=? AND ranked=1 GROUP BY game`).all(id)
    const trophies=[
      stats.wins>0&&'First win',stats.streak>=5&&'On fire',stats.games>=25&&'Regular',
      records.filter(r=>r.wins).length>=4&&'All rounder',stats.weekly>=5&&'Work week',stats.variety>=3&&'Explorer'
    ].filter(Boolean)
    this.honors()
    const monthsWon=this.honorCache.monthsWon.get(id)||0
    const titles=awards.map(({name,goal,badge,qualified})=>({name,goal,badge,earned:qualified({...stats,records,monthsWon})}))
    return {...stats,precision,records,trophies,rival,opponents,employee,monthsWon,titles,level:Math.floor(Math.sqrt(stats.xp/100))+1}
  }
  rating(id){
    return this.db.prepare('SELECT (SUM(win)+2.0)/(COUNT(*)+4) value FROM scores s JOIN matches m ON m.id=s.match WHERE s.player=? AND ranked=1').get(id).value??.5
  }
  close() {
    try { this.db.close() } catch {}
  }
  board(game, week, practice, limit = 100, mapId = '', mode = '') {
    const bucket = week === 'month' ? Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1) : week ? Math.floor(Date.now() / 30000) : 0
    const cacheKey = `${game||''}|${week}|${+!practice}|${limit}|${mapId}|${mode}|${bucket}`
    const cached = this.boardCache.get(cacheKey)
    if (cached) return cached
    const args = [
      +!practice,
      week==='month'?Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),1):week ? Date.now() - 7 * 86400000 : 0,
      game || '',
      game || '',
      mapId,
      mapId,
      mode,
      mode,
      limit,
    ]
    const filter =
      "WHERE m.ranked=? AND m.ended>=? AND (?='' OR m.game=?) AND (?='' OR m.mapId=?) AND (?='' OR m.mode=?)"
    const rows = this.db
      .prepare(
        `WITH recent AS (
      SELECT s.*,m.game,row_number() OVER(PARTITION BY s.player ORDER BY m.id DESC) AS latest
      FROM scores s JOIN matches m ON m.id=s.match ${filter})
      SELECT player AS id,MAX(CASE WHEN latest=1 THEN name END) AS name,MAX(CASE WHEN latest=1 THEN avatar END) AS avatar,
      count(*) AS played,sum(win) AS wins,sum(xp) AS xp,sum(score) AS score,sum(hits) AS hits,
      sum(shots) AS shots,sum(deaths) AS deaths,max(streak) AS streak,min(best) AS best
      FROM recent GROUP BY player ORDER BY xp DESC,wins DESC,played ASC,name LIMIT ?`,
      )
      .all(...args)
    if (this.boardCache.size > 64) this.boardCache.clear()
    this.boardCache.set(cacheKey, rows)
    return rows
  }
  read(game, week, practice, mapId = '', mode = '') {
    const args = [
      +!practice,
      week==='month'?Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),1):week ? Date.now() - 7 * 86400000 : 0,
      game || '',
      game || '',
      mapId,
      mapId,
      mode,
      mode,
    ]
    const filter =
      "WHERE m.ranked=? AND m.ended>=? AND (?='' OR m.game=?) AND (?='' OR m.mapId=?) AND (?='' OR m.mode=?)"
    const board = this.board(game, week, practice, 100, mapId, mode)
    const history = this.db
      .prepare('SELECT ended,game,mapId,mode,results FROM matches m ' + filter + ' ORDER BY id DESC LIMIT 40')
      .all(...args)
      .map((m) => ({ ...m, results: JSON.parse(m.results) }))
    return { board, history, ...this.honors() }
  }
}
