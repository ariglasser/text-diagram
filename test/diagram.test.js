'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { parse, layout, render } = require('../text-diagram.js');

const ok = (src) => {
  const out = render(src);
  assert.strictEqual(out.error, null, JSON.stringify(out.error) + '\n' + src);
  assert.doesNotMatch(out.svg, /NaN|Infinity|undefined/);
  return out;
};
const err = (src) => {
  const out = render(src);
  assert.ok(out.error, 'expected an error for:\n' + src);
  return out.error;
};
const cell = (d, name) => { const n = d.byName.get(name); return [n.col, n.row]; };
const placed = (src) => { const d = parse(src); assert.strictEqual(d.error, null, JSON.stringify(d.error)); layout(d); return d; };

test('flow, state and class examples draw', () => {
  ok('start\nbox R "Repair" below start\ndecision P "Parts?" below R\nbox F below P\nbox O right of P\nend below F\nstart -> R\nR -> P\nP -> F "yes"\nP -> O "no"\nO -> R "arrived"\nF -> end');
  ok('start\nstate Open below start\nstate Closed below Open\nstate X right of Open\nend below Closed\nstart -> Open\nOpen -> Closed "done"\nOpen -> X "cancel"\nClosed -> end');
  ok('class Animal { +name: String; +eat(); # secret }\nclass Dog below Animal\n{\n  +bark()\n}\nDog extends Animal');
});

test('sequence with every lifeline feature draws', () => {
  ok('title "Login"\nnumbers\nlifeline Alice\nlifeline Bob\ngroup Retry\n{\n  Alice ->+ Bob : Login "login"\n  group Check {\n    Bob -> Bob "verify"\n  }\n  note "checks password" right of Login\n  Bob -->- Alice "token"\n}\nlifeline Extra right of Alice\nAlice ->> Extra "log"\nhorizontal line\nnote "all" over Alice and Bob\nAlice <-> Bob\nAlice <<->> Bob\nBob replies Alice\nAlice ->x Bob "bye" { color: blue }');
});

test('x after an arrow ends the lifeline it reaches', () => {
  const d = parse('lifeline A\nlifeline B\nA ->x B "bye"');
  const end = d.timeline.find((e) => e.kind === 'destroy');
  assert.strictEqual(end.life, d.byName.get('B'));
  assert.strictEqual(parse('lifeline A\nlifeline xB\nA ->xB').timeline.some((e) => e.kind === 'destroy'), false);
});

test('an insert moves only the shapes in the way', () => {
  const d = parse('box A\nbox B\nbox X below A\nbox Y below B\nbox C right of A');
  assert.deepStrictEqual([cell(d, 'A'), cell(d, 'C'), cell(d, 'B'), cell(d, 'X'), cell(d, 'Y')], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]]);
  const v = parse('box A\nbox B\nbox X below A\nbox Y above X');
  assert.deepStrictEqual([cell(v, 'A'), cell(v, 'Y'), cell(v, 'X'), cell(v, 'B')], [[0, 0], [0, 1], [0, 2], [1, 0]]);
});

test('the current row is the row of the last shape', () => {
  const d = parse('box A\nbox B below A\nbox C below B\nbox D above C\nbox E right of D\nbox F');
  assert.deepStrictEqual([cell(d, 'D'), cell(d, 'C'), cell(d, 'E'), cell(d, 'F')], [[0, 2], [0, 3], [1, 2], [2, 2]]);
  const s = parse('box A\nbox B below A\nbox C right of A');
  assert.strictEqual(cell(s, 'C')[1], cell(s, 'A')[1]);
});

test('dividers split the diagram into sections', () => {
  // horizontal: a row across everything; the next shape starts the row after it, in column 0.
  const h = parse('box A\nbox B\nhorizontal line L\nbox C\nbox D');
  assert.deepStrictEqual([cell(h, 'L')[1], cell(h, 'C'), cell(h, 'D')], [1, [0, 2], [1, 2]]);
  // vertical: a column after the band; the next shape goes right of it, on the same row.
  const v = parse('box A\nbox B\nhorizontal line\nbox C\nbox D\nvertical\nbox E');
  assert.deepStrictEqual(cell(v, 'E'), [3, 2]);
  const r = parse('box A\nbox B below A\nvertical\nbox E');
  assert.deepStrictEqual(cell(r, 'E'), [2, 1]);
  // below a shape from before a horizontal: the first row after the line, in its column.
  assert.deepStrictEqual(cell(parse('box A\nbox B\nhorizontal line\nbox C\nbox X below B'), 'X'), [1, 2]);
  // Nothing goes outside its section.
  assert.match(err('box A\nhorizontal\nbox C\nbox X right of A').message, /outside this section/);
  assert.match(err('box A\nhorizontal\nbox C\nbox X above A').message, /outside this section/);
  assert.match(err('box A\nvertical\nbox C\nbox X right of A').message, /outside this section/);
  assert.match(err('box A\nbox B below A\nvertical\nbox C\nbox X below A').message, /outside this section/);
  // left of the first shape in a section moves that shape right, not past the divider.
  const l = parse('box A\nvertical\nbox B\nbox C left of B');
  assert.deepStrictEqual([cell(l, 'C'), cell(l, 'B')], [[2, 0], [3, 0]]);
  ok('box B\nvertical line V { height: 80px }\nbox C\nhorizontal line\nbox D\nvertical line\nbox E');
  ok('lifeline A\nhorizontal line');
  ok('vertical\nbox A\nhorizontal\nvertical\nbox B');
});

test('drawing stops at the first bad line', () => {
  const out = render('box A\nbox B\nA -> Z\nbox C');
  assert.strictEqual(out.error.line, 3);
  assert.match(out.svg, />B</);
  assert.doesNotMatch(out.svg, />C</);
  assert.strictEqual(render('box A\ngroup G {\n  box B\n  box C below Nope\n}').error.line, 4);
  assert.strictEqual(render('box A\nbox B {\n fill: red\n').error.line, 2);
});

test('text and styles cannot inject markup or links', () => {
  assert.doesNotMatch(ok('box A "<script>x</script>" { background: a"onload="y }').svg, /<script|"onload=/);
  assert.match(err('box A { onload: x }').message, /Unknown style property/);
  assert.match(err('box A { fill: url(http://example.com/x) }').message, /url/);
  assert.doesNotMatch(ok('box A { text: fill: url(x) }').svg, /fill="url/);
});

test('the script can be put inline in a page', () => {
  const src = require('fs').readFileSync(require.resolve('../text-diagram.js'), 'utf8');
  assert.doesNotMatch(src, /<\/script|<!--/i);
});

test('a block is a style, members or text, by its content or its type word', () => {
  const d = parse('styledef Warn { fill: red }\nbox A { fill: blue }\nbox B {\n  first line\n  second line\n}\nclass C { + a; - b(); # c }\nbox D { text: color: red }\nbox E Warn\nbox F { Warn; stroke: black }');
  assert.strictEqual(d.error, null, JSON.stringify(d.error));
  const n = (k) => d.byName.get(k);
  assert.strictEqual(n('A').style.fill, 'blue');
  assert.strictEqual(n('B').label, 'first line\nsecond line');
  assert.deepStrictEqual(n('C').members, ['+ a', '- b()', '# c']);
  assert.strictEqual(n('D').label, 'color: red');
  assert.strictEqual(n('E').style.fill, 'red');
  assert.deepStrictEqual([n('F').style.fill, n('F').style.stroke], ['red', 'black']);
  assert.strictEqual(parse('box A { background:red border-color: blue }').byName.get('A').style.stroke, 'blue');
  assert.match(err('box A { + a }').message, /class/);
  assert.match(err('box A "x" { two labels }').message, /one label/);
});

test('a group holds statements in braces, in the common form', () => {
  const d = placed('box A\ngroup G "Retry loop" below A\n{\n  box B\n  box C\n} { background: #fee; shape: round }');
  const g = d.groups[0];
  assert.deepStrictEqual([g.label, g.style.shape, g.style.fill], ['Retry loop', 'round', '#fee']);
  assert.deepStrictEqual(g.nodes.map((n) => n.name), ['B', 'C']);
  assert.deepStrictEqual(cell(d, 'B'), [0, 1]);
  for (const s of ['circle', 'diamond', 'square']) ok('group G { shape: ' + s + ' } {\n  box A\n}');
  assert.match(err('box A { shape: round }').message, /only on a group/);
  assert.match(err('group G { shape: star } { box A }').message, /shape must be/);
  ok('group Outer {\n  group Inner {\n    box A\n  }\n  box B\n}');
});

test('old words say what to write instead', () => {
  assert.match(err('new row').message, /horizontal/);
  assert.match(err('participant A').message, /lifeline/);
  assert.match(err('lifeline A\nlifeline B\ndestroy').message, /x after the arrow/);
  assert.match(err('horizontalline').message, /horizontal line/);
  assert.match(err('style W { fill: red }').message, /styledef/);
  assert.match(err('box A\nbox B\nA via top -> B').message, /"at"/);
  assert.match(err('box A\nbox C next to A').message, /next to/);
});

test('between sits halfway, and over covers both shapes', () => {
  const d = placed('box A\nbox B\nbox C\nbox M "Mid" between A and C\nbox O over A and B');
  const [a, b, m, o] = ['A', 'B', 'M', 'O'].map((n) => d.byName.get(n));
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
  ok('lifeline A\nlifeline B\nlifeline C\nA -> B "hi"\nnote "all" over A and C\nnote "mid" between A and B');
  ok('group G {\n  lifeline A\n  lifeline B\n  note "x" over A and B\n}');
});

test('position errors', () => {
  assert.match(err('box A\nbox X between A').message, /two shapes/);
  assert.match(err('box A\nbox O over A\nbox P right of O').message, /nothing can be placed/);
  assert.match(err('lifeline A\nlifeline B\nlifeline C between A and B').message, /lifeline/);
  assert.match(err('box A\nbox B\nbox C right of A and B').message, /Cannot read "and B"/);
});

test('a connection: ends, sides, name after a colon, label and its position', () => {
  const d = parse('box A\nbox B\nA at bottom -> B at T : Go "go" below\nA extends B "is a"');
  assert.strictEqual(d.error, null, JSON.stringify(d.error));
  const [e, f] = d.edges;
  assert.deepStrictEqual([e.viaFrom, e.viaTo, e.label, e.where], ['bottom', 'top', 'go', 'below']);
  assert.strictEqual(f.label, 'is a');
  assert.ok(f.relation);
  assert.match(err('box A\nbox B\nA -> B : log it').message, /one-word name/);
  assert.match(err('box A\nbox B\nA -> B Login').message, /after a colon/);
  ok('lifeline A\nlifeline B\nA -> B "under" below\nB --> A "over" above\nA -> A "self" below\nA calls+ B\nB replies- A');
});

test('at sets each end on its own', () => {
  const end = (src) => {
    const d = placed(src);
    const p = d.edges[0].pts, a = d.byName.get('A'), b = d.byName.get('B');
    return { first: p[0], last: p[p.length - 1], a, b };
  };
  let r = end('box A\nbox B right of A\nA at bottom -> B at top');
  assert.deepStrictEqual(r.first, [r.a.x, r.a.y + r.a.h / 2]);
  assert.deepStrictEqual(r.last, [r.b.x, r.b.y - r.b.h / 2]);
  r = end('box A\nbox B right of A\nA -> B at left');
  assert.deepStrictEqual(r.last, [r.b.x - r.b.w / 2, r.b.y]);
  assert.deepStrictEqual(r.first, [r.a.x + r.a.w / 2, r.a.y]);
});

test('connections can have a name that notes refer to', () => {
  const d = parse('box A\nbox B\nA -> B : Go "go" below\nbox C below A\nnote "by the arrow" right of Go\nA extends C : Is "is a"');
  assert.strictEqual(d.error, null, JSON.stringify(d.error));
  assert.strictEqual(d.edges[0].notes.length, 1);
  const s = parse('lifeline P\nlifeline Q\nP -> Q : Hi "hi"\nQ -> P "back"\nnote "on hi" left of Hi');
  assert.strictEqual(s.error, null);
  assert.strictEqual(s.timeline.find((e) => e.kind === 'note').msg.label, 'hi');
  assert.match(err('box A\nbox B\nA -> B : Go\nbox Go').message, /already used/);
  assert.match(err('box A\nbox B\nA -> B : Go\nbox C right of Go').message, /is a connection/);
});

test('a label can sit outside a shape, at a side', () => {
  const d = placed('circle C "Sync" at bottom');
  const n = d.byName.get('C');
  assert.strictEqual(n.labelAt, 'bottom');
  assert.strictEqual(n.w, 60);
  ok('box A "left" at L\nstart "go" at right');
});

test('names use only A to Z, digits and _', () => {
  assert.match(err('box Ab-c').message, /cannot be a name/);
  assert.match(err('box right').message, /Write "right of"/);
});
