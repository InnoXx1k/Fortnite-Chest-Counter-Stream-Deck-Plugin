import assert from "node:assert/strict";
import { Store, cleanNote, cleanSeasons } from "../src/state.js";

const mk = () => { const s = new Store(); s._loaded = true; s._scheduleSave = () => {}; return s; };

// notes
{
  const s = mk();
  s.add(1); s.add(1);
  assert.ok(s.setGameNote(-1, "  duo   s Pepou \n"));
  assert.equal(s.gameNote, "duo s Pepou");
  s.endGame();
  assert.equal(s.games[0].note, "duo s Pepou");
  assert.equal(s.gameNote, "");
  assert.ok(s.setGameNote(s.games[0].t, "x".repeat(100)));
  assert.equal(s.games[0].note.length, 60);
  assert.ok(s.setGameNote(s.games[0].t, ""));
  assert.equal(s.games[0].note, undefined);
  assert.equal(s.setGameNote(123, "nope"), false);
  assert.equal(cleanNote(null), "");
  const back = new Store(); back._apply({ ...s.data(), games: [{ t: 5, n: 2, note: "a\u0007b" }], gameNote: "now" }, true);
  assert.equal(back.games[0].note, "a b"); assert.equal(back.gameNote, "now");
  console.log("ok notes on games and on the current game");
}

// seasons
{
  const l = cleanSeasons([{ name: "S2", start: "2026-03-19" }, { name: "S1", start: "2025-11-29" }, { name: "", start: "2026-01-01" }, { name: "bad", start: "2026-13-45" }, { name: "dup", start: "2025-11-29" }]);
  assert.deepEqual(l.map((x) => x.name), ["S1", "S2"]);
  const s = mk(); s.setSeasons(l); assert.equal(s.data().seasons.length, 2);
  console.log("ok own seasons are checked and sorted");
}

// moving a game between two data sets (profiles)
{
  const a = mk(), b = mk();
  a.add(1); a.add(1); a.add(1); a.logTreasure("gizmo"); a.logTreasure("shop"); a.setGameNote(-1, "duo"); a.endGame();
  a.add(1); a.endGame();
  b.add(1); b.endGame();
  b.logTreasure("shop", b.games[0].t);
  const t = a.games[0].t;
  const p = a.takeGame(t);
  assert.equal(a.total, 1); assert.equal(a.games.length, 1); assert.equal(a.treasures.length, 0);
  assert.equal(p.game.n, 3); assert.equal(p.treasures.length, 2);
  assert.ok(b.putGame(p));
  assert.equal(b.total, 4); assert.equal(b.games.length, 2);
  const g = b.games.find((x) => x.n === 3);
  assert.equal(g.note, "duo");
  // the token can drop only once: b already has one, so only the gizmo comes along
  assert.deepEqual(b.treasures.filter((x) => x.game === g.t).map((x) => x.id), ["gizmo"]);
  assert.equal(b.days[Object.keys(b.days)[0]], 4);
  assert.equal(a.takeGame(999), null);
  assert.equal(b.putGame({ game: { t: 1, n: 0 } }), false);
  console.log("ok a game moves with its chests, note and treasures");
}
{
  // a game put in another season by hand (⚙ in History)
  const s = new Store();
  s.add(2);
  s.endGame();
  const t = s.games[0].t;
  assert.ok(s.setGameSeason(t, "2026-06-06"));
  assert.equal(s.games[0].season, "2026-06-06");
  assert.equal(s.setGameSeason(t, "June"), false);
  assert.equal(s.games[0].season, "2026-06-06");
  assert.equal(s.setGameSeason(999, "2026-06-06"), false);
  const s2 = new Store(); s2._apply(JSON.parse(JSON.stringify(s.data())), true);
  assert.equal(s2.games[0].season, "2026-06-06");
  assert.ok(s.setGameSeason(t, ""));
  assert.equal(s.games[0].season, undefined);
  console.log("ok a game's season can be picked by hand");
}
console.log("notes tests passed");
