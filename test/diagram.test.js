'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { parse, render } = require('../text-diagram.js');

const ok = (src) => {
  const out = render(src);
  assert.strictEqual(out.error, null, JSON.stringify(out.error) + '\n' + src);
  assert.doesNotMatch(out.svg, /NaN|Infinity|undefined/);
  return out;
};
const cell = (d, name) => { const n = d.byName.get(name); return [n.col, n.row]; };

test('flow, state and class examples draw', () => {
  ok('start\nbox R "Repair" below start\ndecision P "Parts?" below R\nbox F below P\nbox O right of P\nend below F\nstart -> R\nR -> P\nP -> F : yes\nP -> O : no\nO -> R : arrived\nF -> end');
  ok('start\nstate Open below start\nstate Closed below Open\nstate X right of Open\nend below Closed\nstart -> Open\nOpen -> Closed : done\nOpen -> X : cancel\nClosed -> end');
  ok('class Animal\n  +name: String\n  +eat()\n  # secret\nclass Dog below Animal\n  +bark()\nDog extends Animal');
});

test('sequence with every lifeline feature draws', () => {
  ok('title Login\nnumbers\nlifeline Alice\nparticipant Bob\ngroup Retry\n  Alice ->+ Bob : login\n  group Check\n    Bob -> Bob : verify\n  end Check\n  note "checks password"\n  Bob -->- Alice : token\nend Retry\nlifeline Extra right of Alice\nAlice ->> Extra : log\nhorizontal\nnote "below" below\nnew row\nnote "far left"\nAlice <-> Bob\nAlice <<->> Bob\nBob replies Alice\ndestroy "gone" below Bob { color: blue }\ndestroy');
});

test('an occupied spot pushes the others aside', () => {
  const d = parse('box A\nbox B\nbox C right of A');
  assert.deepStrictEqual([cell(d, 'A'), cell(d, 'C'), cell(d, 'B')], [[0, 0], [1, 0], [2, 0]]);
});

test('new row starts underneath', () => {
  assert.deepStrictEqual(cell(parse('box A\nbox B\nnew row\nbox C'), 'C'), [0, 1]);
});

test('drawing stops at the first bad line', () => {
  const out = render('box A\nbox B\nA -> Z\nbox C');
  assert.strictEqual(out.error.line, 3);
  assert.match(out.svg, />B</);
  assert.doesNotMatch(out.svg, />C</);
});

test('closing an outer group first is an error', () => {
  assert.strictEqual(render('group A\ngroup B\nend A').error.line, 3);
});

test('text and styles cannot inject markup or links', () => {
  assert.doesNotMatch(ok('box A "<script>x</script>" { background: a"onload="y }').svg, /<script|"onload=/);
  assert.ok(render('box A { onload: x }').error);
  assert.ok(render('box A { fill: url(http://example.com/x) }').error);
  assert.ok(render('box A { constructor }').error);
});

test('the script can be put inline in a page', () => {
  const src = require('fs').readFileSync(require.resolve('../text-diagram.js'), 'utf8');
  assert.doesNotMatch(src, /<\/script|<!--/i);
});

test('horizontal and vertical lines replace the line shape', () => {
  ok('box B\nvertical V right of B { height: 80px }\nhorizontal below B\nhorizontal H');
  ok('lifeline A\nhorizontal');
  assert.match(render('line').error.message, /horizontal/);
});

test('writing order sets the height of shapes placed sideways', () => {
  const late = parse('box A\nbox B below A\nbox C right of A');
  assert.strictEqual(cell(late, 'C')[1], cell(late, 'B')[1]);
  const early = parse('box A\nbox C right of A\nbox B below A');
  assert.strictEqual(cell(early, 'C')[1], cell(early, 'A')[1]);
  const beside = parse('start\nstate O below start\nstate C below O\nend below C\nstate X right of C');
  assert.strictEqual(cell(beside, 'X')[1], cell(beside, 'end')[1]);
});
