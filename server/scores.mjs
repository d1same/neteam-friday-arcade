import { DatabaseSync } from 'node:sqlite'
export class Scores {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS matches(
        id INTEGER PRIMARY KEY, ended INTEGER,game TEXT,ranked INTEGER,results TEXT
      );
      CREATE TABLE IF NOT EXISTS scores(
        match INTEGER,player TEXT, name TEXT,avatar INTEGER,win INTEGER, xp INTEGER,
        score INTEGER, hits INTEGER,shots INTEGER,deaths INTEGER,streak INTEGER,best REAL
      );
      CREATE INDEX IF NOT EXISTS scores_match ON scores(match);
    `)
  }
  save(game, rows, time = Date.now()) {
    const people = rows.filter((p) => !p.bot),
      ranked = +(people.length >= 2)
    this.db.exec('BEGIN')
    try {
      const id = this.db
        .prepare('INSERT INTO matches(ended,game,ranked,results) VALUES(?,?,?,?)')
        .run(time, game, ranked, JSON.stringify(rows)).lastInsertRowid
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
  read(game, week, practice) {
    const args = [+!practice, week ? Date.now() - 7 * 86400000 : 0, game || '', game || '']
    const filter = "WHERE m.ranked=? AND m.ended>=? AND (?='' OR m.game=?)"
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
      .prepare('SELECT ended,game,results FROM matches m ' + filter + ' ORDER BY id DESC LIMIT 40')
      .all(...args)
      .map((m) => ({ ...m, results: JSON.parse(m.results) }))
    return { board, history }
  }
}
