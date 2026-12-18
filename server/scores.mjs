import { DatabaseSync } from 'node:sqlite'
import { legacyMap } from '../shared/maps.mjs'
export class Scores {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS championships(id INTEGER PRIMARY KEY,ended INTEGER,ranked INTEGER,results TEXT);
      CREATE TABLE IF NOT EXISTS devices(device TEXT PRIMARY KEY,player TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS matches(
        id INTEGER PRIMARY KEY, ended INTEGER,game TEXT,ranked INTEGER,results TEXT
      );
      CREATE TABLE IF NOT EXISTS scores(
        match INTEGER,player TEXT, name TEXT,avatar INTEGER,win INTEGER, xp INTEGER,
        score INTEGER, hits INTEGER,shots INTEGER,deaths INTEGER,streak INTEGER,best REAL
      );
      CREATE INDEX IF NOT EXISTS scores_match ON scores(match);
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
  save(game, rows, time = Date.now(), mapId = legacyMap[game], mode = 'solo') {
    const people = rows.filter((p) => !p.bot),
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
          p.avatar,
          +p.win,
          p.xp,
          p.score,
          p.hits,
          p.shots,
          p.deaths,
          p.top,
          p.best || null,
        )
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  profile(id){
    const record=this.db.prepare(`SELECT COUNT(*) games,COALESCE(SUM(win),0) wins,COALESCE(MAX(score),0) best,
      COALESCE(MAX(streak),0) streak,COALESCE(SUM(xp),0) xp,
      COUNT(CASE WHEN ended>=? THEN 1 END) weekly,
      COUNT(DISTINCT CASE WHEN ended>=? THEN game END) variety
      FROM scores s JOIN matches m ON m.id=s.match WHERE s.player=? AND ranked=1`)
    const since=Date.now()-7*86400000
    const stats=record.get(since,since,id)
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
    return {...stats,records,trophies,rival,opponents,employee,level:Math.floor(Math.sqrt(stats.xp/100))+1}
  }
  rating(id){
    return this.db.prepare('SELECT (SUM(win)+2.0)/(COUNT(*)+4) value FROM scores s JOIN matches m ON m.id=s.match WHERE s.player=? AND ranked=1').get(id).value??.5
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
    const board = this.db
      .prepare(
        `WITH recent AS (
      SELECT s.*,m.game,row_number() OVER(PARTITION BY s.player ORDER BY m.id DESC) AS latest
      FROM scores s JOIN matches m ON m.id=s.match ${filter})
      SELECT player AS id,MAX(CASE WHEN latest=1 THEN name END) AS name,MAX(CASE WHEN latest=1 THEN avatar END) AS avatar,
      count(*) AS played,sum(win) AS wins,sum(xp) AS xp,sum(score) AS score,sum(hits) AS hits,
      sum(shots) AS shots,sum(deaths) AS deaths,max(streak) AS streak,min(best) AS best
      FROM recent GROUP BY player ORDER BY xp DESC,wins DESC,played ASC,name LIMIT 100`,
      )
      .all(...args)
    const history = this.db
      .prepare('SELECT ended,game,mapId,mode,results FROM matches m ' + filter + ' ORDER BY id DESC LIMIT 40')
      .all(...args)
      .map((m) => ({ ...m, results: JSON.parse(m.results) }))
    return { board, history }
  }
}
