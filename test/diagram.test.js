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
  ok('title Login\nnumbers\nlifeline Alice\nparticipant Bob\ngroup Retry\n  Alice ->+ Bob : login\n  group Check\n    Bob -> Bob : verify\n  end Check\n  note "checks password"\n  Bob -->- Alice : token\nend Retry\nlifeline Extra right of Alice\nAlice ->> Extra : log\nhorizontalline\nnote "below" below\nnew row\nnote "far left"\nAlice <-> Bob\nAlice <<->> Bob\nBob replies Alice\ndestroy "gone" below Bob { color: blue }\ndestroy');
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

test('horizontalline and verticalline are the line shapes', () => {
  ok('box B\nverticalline V right of B { height: 80px }\nhorizontalline below B\nhorizontalline H');
  ok('lifeline A\nhorizontalline');
  for (const old of ['line', 'horizontal', 'vertical']) assert.match(render(old).error.message, /horizontalline/);
});

test('writing order sets the height of shapes placed sideways', () => {
  const late = parse('box A\nbox B below A\nbox C right of A');
  assert.strictEqual(cell(late, 'C')[1], cell(late, 'B')[1]);
  const early = parse('box A\nbox C right of A\nbox B below A');
  assert.strictEqual(cell(early, 'C')[1], cell(early, 'A')[1]);
  const beside = parse('start\nstate O below start\nstate C below O\nend below C\nstate X right of C');
  assert.strictEqual(cell(beside, 'X')[1], cell(beside, 'end')[1]);
});

const placed = (src) => { const d = parse(src); assert.strictEqual(d.error, null, JSON.stringify(d.error)); layout(d); return d; };
const { layout } = require('../text-diagram.js');

test('between sits halfway, and over covers both shapes', () => {
  const d = placed('box A\nbox B\nbox C\nbox M "Mid" between A and C\nbox O over A and B');
  const [a, b, c, m, o] = ['A', 'B', 'C', 'M', 'O'].map((n) => d.byName.get(n));
  assert.strictEqual(m.x, b.x);
  assert.strictEqual(m.y, b.y);
  assert.ok(o.x - o.w / 2 <= a.x - a.w / 2 && o.x + o.w / 2 >= b.x + b.w / 2);
  assert.strictEqual(placed('box A\nbox O over A').byName.get('O').x, placed('box A').byName.get('A').x);
});

test('shapes over others are drawn above their text', () => {
  const svg = ok('box A "under"\nbox O "top" over A').svg;
  assert.ok(svg.indexOf('>top<') > svg.indexOf('>under<'));
  assert.ok(svg.lastIndexOf('<rect') > svg.indexOf('>under<'));
});

test('notes over and between lifelines', () => {
  ok('lifeline A\nlifeline B\nlifeline C\nA -> B : hi\nnote "all" over A and C\nnote "mid" between A and B');
  ok('group G\nlifeline A\nlifeline B\nnote "x" over A B\nend G');
});

test('over and between errors', () => {
  assert.match(render('box A\nbox X between A').error.message, /two shapes/);
  assert.match(render('box A\nbox O over A\nbox P right of O').error.message, /nothing can be placed/);
  assert.match(render('lifeline A\nlifeline B\nlifeline C between A and B').error.message, /lifeline/);
  ok('box A\nbox B\nverticalline between A and B\nA -> B');
});

test('next to never goes upward', () => {
  const d = parse('box A\nbox B below A\nbox L left of B\nbox R right of B\nbox C next to B');
  assert.ok(cell(d, 'C')[1] >= cell(d, 'B')[1]);
});

test('arrow lines follow the shape pattern: arrow, "Label", position', () => {
  const d = parse('box A\nbox B\nA via bottom -> B via top "go" below\nA -> B : old form\nA extends B "is a"');
  assert.strictEqual(d.error, null);
  const [e, f, g] = d.edges;
  assert.deepStrictEqual([e.viaFrom, e.viaTo, e.label, e.where], ['bottom', 'top', 'go', 'below']);
  assert.deepStrictEqual([f.viaFrom, f.viaTo, f.label, f.where], [null, null, 'old form', null]);
  assert.strictEqual(g.label, 'is a');
  assert.match(render('box A\nbox B\nA -> B "x" : y').error.message, /not both/);
  assert.strictEqual(parse('box A\nbox B\nA -> B : say "hi"').edges[0].label, 'say "hi"');
  ok('lifeline A\nlifeline B\nA -> B "under" below\nB --> A "over" above\nA -> A "self" below');
});

test('via sets each end on its own', () => {
  const end = (src) => {
    const d = parse(src); layout(d);
    const p = d.edges[0].pts, a = d.byName.get('A'), b = d.byName.get('B');
    return { first: p[0], last: p[p.length - 1], a, b };
  };
  let r = end('box A\nbox B right of A\nA via bottom -> B via top');
  assert.deepStrictEqual(r.first, [r.a.x, r.a.y + r.a.h / 2]);
  assert.deepStrictEqual(r.last, [r.b.x, r.b.y - r.b.h / 2]);
  r = end('box A\nbox B right of A\nA -> B via left');
  assert.deepStrictEqual(r.last, [r.b.x - r.b.w / 2, r.b.y]);
  assert.deepStrictEqual(r.first, [r.a.x + r.a.w / 2, r.a.y]);
});

test('arrows can have a name that notes refer to', () => {
  const d = parse('box A\nbox B\nA -> B Go "go" below\nbox C below A\nnote "by the arrow" right of Go\nA extends C Is "is a"');
  assert.strictEqual(d.error, null, JSON.stringify(d.error));
  assert.strictEqual(d.edges[0].label, 'go');
  assert.strictEqual(d.edges[0].notes.length, 1);
  assert.strictEqual(d.edges[1].label, 'is a');
  const s = parse('lifeline P\nlifeline Q\nP -> Q Hi "hi"\nQ -> P "back"\nnote "on hi" left of Hi');
  assert.strictEqual(s.error, null);
  assert.strictEqual(s.timeline.find((e) => e.kind === 'note').msg.label, 'hi');
  assert.match(render('box A\nbox B\nA -> B Go\nbox Go').error.message, /already used/);
  assert.match(render('box A\nbox B\nA -> B Go\nbox C right of Go').error.message, /is an arrow/);
  assert.strictEqual(parse('box A\nbox B\nA -> B via top "x" below').edges[0].where, 'below');
});
