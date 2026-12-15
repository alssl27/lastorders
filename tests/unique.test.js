const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../quiz-core');
const sandbox = {window:{}};
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../data/offline-questions.js'),'utf8'), sandbox);
const rounds = sandbox.window.LastOrdersOfflineRounds;
function check(game) {
  const qs = game.flatMap(r=>r.questions);
  assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);
  assert.equal(new Set(qs.map(q=>q.question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim())).size,qs.length);
  return qs;
}
test('100 full games and 100 mixed draws have unique questions',()=>{
  const orders = new Set();
  for(let i=0;i<100;i++) {
    const game=core.buildQuizRounds(core.shuffle(rounds),50);
    const qs=check(game);
    assert.equal(game.length,6);
    orders.add(qs.map(q=>q.id).join(','));
    assert.equal(check(core.buildRandomQuiz(rounds,50)).length,50);
  }
  assert.equal(orders.size,100);
});
test('aliases and duplicate IDs across eras cannot repeat',()=>{
  const q={id:1,question:'Who sang it?',options:['A','B']};
  const bank=[{id:1,questions:[q]},{id:2,questions:[{...q,id:2,question:' WHO  sang it! '},{...q,question:'Another title'}]}];
  assert.equal(check(core.buildQuizRounds(bank,50)).length,1);
  check(core.buildRandomQuiz(bank,50));
});