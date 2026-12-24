/* text-diagram: draws diagrams from a small text syntax, placed with words.
 * One file, no dependencies. Syntax: docs/syntax.md
 *   TextDiagram.render(source) -> { svg, width, height, error }
 *   <text-diagram><pre>...</pre></text-diagram>
 */
(function (root) {
  'use strict';

  var NAME = '[\\p{L}\\p{N}_]+';
  var SHAPES = ['box', 'circle', 'decision', 'state', 'class', 'start', 'end', 'lifeline', 'participant', 'note', 'horizontalline', 'verticalline', 'destroy'];
  // An arrow line has the same shape as a shape line: the arrow, then "Label", then a position.
  var SIDE = '(?:\\s+via\\s+(left|right|top|bottom))?';
  var LABEL = '(?:\\s*"([^"]*)"(?:\\s+(above|below))?)?\\s*(?::\\s*(.*))?$';
  var ARROW_NAME = '(?:\\s+(?!(?:via|above|below)(?![\\p{L}\\p{N}_]))(' + NAME + '))?';
  var ARROW_RE = new RegExp('^(' + NAME + ')' + SIDE + '(?:\\s*(<<->>|<->|-->|->>|->|-\\.-|--)([+-]{0,2})\\s*|\\s+(calls|replies|sends)\\s+)(' + NAME + ')' + SIDE + ARROW_NAME + LABEL, 'u');
  var REL_RE = new RegExp('^(' + NAME + ')\\s+(extends|implements|has|uses)\\s+(' + NAME + ')' + ARROW_NAME + LABEL, 'u');
  function arrowLabel(quoted, colon) {
    if (quoted !== undefined && colon !== undefined) fail('Give the label in quotes or after ":", not both');
    return quoted !== undefined ? quoted : colon || '';
  }
  var WORDS = { calls: '->', replies: '-->', sends: '->>' };
  var RESERVED = ['left', 'right', 'above', 'below', 'next', 'over', 'between'];
  var CSS = { background: 'fill', 'border-color': 'stroke', 'border-width': 'stroke-width' };
  var ALLOWED = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'opacity', 'fill-opacity',
    'stroke-opacity', 'font-size', 'font-weight', 'font-style', 'font-family', 'rx', 'ry', 'color', 'width', 'height'];

  function fail(msg) { var e = new Error(msg); e.diagram = true; throw e; }

  /* ---------- parsing ---------- */

  function declarations(text, styles) {
    var out = {};
    text.split(';').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var colon = part.indexOf(':');
      if (colon < 0) {
        if (!Object.prototype.hasOwnProperty.call(styles, part)) fail('Unknown style "' + part + '"');
        Object.assign(out, styles[part]);
        return;
      }
      var key = part.slice(0, colon).trim().toLowerCase();
      var value = part.slice(colon + 1).trim();
      if (key === 'border-style') {
        if (value === 'dashed') out['stroke-dasharray'] = '6 4';
        else if (value === 'dotted') out['stroke-dasharray'] = '2 3';
        else if (value === 'solid') out['stroke-dasharray'] = 'none';
        else fail('border-style must be solid, dashed or dotted');
        return;
      }
      key = Object.prototype.hasOwnProperty.call(CSS, key) ? CSS[key] : key;
      if (ALLOWED.indexOf(key) < 0) fail('Unknown style property "' + key + '"');
      if (/url\s*\(|\\/i.test(value)) fail('url() is not allowed in styles');
      out[key] = value;
    });
    return out;
  }

  // Splits a trailing { ... } off a line. Braces inside quotes are left alone.
  function splitStyle(line, styles) {
    if (line.charAt(line.length - 1) !== '}') return { text: line, style: {} };
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      if (line[i] === '"') quoted = !quoted;
      else if (line[i] === '{' && !quoted) {
        return { text: line.slice(0, i).trim(), style: declarations(line.slice(i + 1, -1), styles) };
      }
    }
    return { text: line, style: {} };
  }

  function position(text) {
    if (!text) return null;
    var o = text.match(new RegExp('^(over|between)\\s+(' + NAME + ')(?:\\s+(?:and\\s+)?(' + NAME + '))?$', 'u'));
    if (o) {
      if (o[1] === 'between' && !o[3]) fail('between needs two shapes, such as "between A and B"');
      return { dir: o[1], target: o[2], target2: o[3] || o[2] };
    }
    var m = text.match(new RegExp('^(?:(right|left)\\s+of|(above|below)|(next)\\s+to)\\s+(' + NAME + ')$', 'u'));
    if (m) return { dir: m[1] || m[2] || m[3], target: m[4] };
    if (/^(left|right|above|below)$/.test(text)) return { dir: text, target: null };
    fail('Cannot read the position "' + text + '"');
  }

  function parse(source) {
    var d = {
      nodes: [], floats: [], byName: new Map(), edges: [], timeline: [], groups: [], title: null, numbers: false,
      error: null, lifeRow: null
    };
    var styles = Object.create(null);
    var open = [];
    var prev = null;      // last placed grid shape
    var lastArrow = null; // edge or timeline message
    var lastClass = null;
    var arrows = new Map(); // named arrows
    function nameArrow(name, e) {
      if (!name) return;
      if (d.byName.has(name) || arrows.has(name)) fail('"' + name + '" is already used');
      arrows.set(name, e);
    }
    var newRow = false;
    var seq = 0;

    function lifelines() { return d.nodes.filter(function (n) { return n.shape === 'lifeline'; }); }
    function node(name) {
      var n = d.byName.get(name);
      if (!n && arrows.has(name)) fail('"' + name + '" is an arrow. Only a note can be placed by an arrow');
      if (!n) fail('"' + name + '" has not been written yet');
      return n;
    }
    function inGroups(kind, item) { open.forEach(function (g) { g[kind].push(item); }); }

    function place(n, col, row, dir) {
      var taken = d.nodes.some(function (o) { return o.col === col && o.row === row; });
      if (taken) {
        d.nodes.forEach(function (o) {
          if (dir === 'left') { if (o.col <= col) o.col--; }
          else if (dir === 'below') { if (o.row >= row) o.row++; }
          else if (dir === 'above') { if (o.row <= row) o.row--; }
          else if (o.col >= col) o.col++;
        });
        if (d.lifeRow !== null) {
          var first = lifelines()[0];
          if (first) d.lifeRow = first.row;
        }
      }
      n.col = col; n.row = row;
    }

    function free(col, row) { return !d.nodes.some(function (o) { return o.col === col && o.row === row; }); }

    function addShape(n, pos) {
      var rows = d.nodes.map(function (o) { return o.row; });
      var cols = d.nodes.map(function (o) { return o.col; });
      // The height reached so far. Shapes placed sideways never sit above it,
      // so writing order sets the height. Notes, lines and lifelines are exempt.
      var exempt = n.shape === 'note' || n.shape === 'line' || n.shape === 'lifeline';
      var level = function (row) {
        return exempt ? row : d.nodes.reduce(function (max, o) {
          return o.shape === 'note' || o.shape === 'line' ? max : Math.max(max, o.row);
        }, row);
      };
      if (pos && !pos.target) fail('A position needs a shape name, such as "' + pos.dir + ' of A"');
      // over and between float above the grid: they take no place in it.
      if (pos && (pos.dir === 'over' || pos.dir === 'between')) {
        if (n.shape === 'lifeline') fail('A lifeline cannot be ' + pos.dir + ' other shapes');
        n.float = { dir: pos.dir, a: node(pos.target), b: node(pos.target2) };
        newRow = false;
        d.floats.push(n);
        if (n.name) d.byName.set(n.name, n);
        inGroups('nodes', n);
        return;
      }
      if (pos && node(pos.target).float) fail('"' + pos.target + '" is over or between other shapes, so nothing can be placed beside it');
      if (pos) {
        var t = node(pos.target);
        if (pos.dir === 'next') {
          // Never upward: only an explicit "above" puts a shape higher.
          var spots = [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [2, 0], [-2, 0], [0, 2]];
          var s = spots.find(function (p) { return free(t.col + p[0], t.row + p[1]); }) || [1, 0];
          place(n, t.col + s[0], t.row + s[1], 'right');
        } else {
          var dc = pos.dir === 'right' ? 1 : pos.dir === 'left' ? -1 : 0;
          var dr = pos.dir === 'below' ? 1 : pos.dir === 'above' ? -1 : 0;
          place(n, t.col + dc, dr ? t.row + dr : level(t.row), pos.dir);
        }
      } else if (n.shape === 'lifeline' && lifelines().length) {
        var right = lifelines().reduce(function (a, b) { return b.col > a.col ? b : a; });
        place(n, right.col + 1, right.row, 'right');
      } else if (!d.nodes.length) {
        place(n, 0, 0);
      } else if (newRow || !prev) {
        place(n, Math.min.apply(null, cols), Math.max.apply(null, rows) + 1);
      } else {
        place(n, prev.col + 1, level(prev.row), 'right');
      }
      newRow = false;
      d.nodes.push(n);
      if (n.name) d.byName.set(n.name, n);
      if (n.shape === 'lifeline' && d.lifeRow === null) d.lifeRow = n.row;
      if (n.shape !== 'line') prev = n;
      inGroups('nodes', n);
    }

    function event(item) {
      d.timeline.push(item);
      inGroups('events', item);
      return item;
    }

    function addArrow(a, viaFrom, type, mods, b, viaTo, label, where, style) {
      var from = node(a), to = node(b);
      var e = { from: from, to: to, type: type, label: label, viaFrom: viaFrom || null, viaTo: viaTo || null,
        where: where || null, style: style, notes: [], above: [], mods: mods || '' };
      if (from.shape === 'lifeline' && to.shape === 'lifeline') {
        e.kind = 'msg';
        event(e);
      } else {
        if (e.mods) fail('+ and - need two lifelines');
        d.edges.push(e);
        inGroups('edges', e);
      }
      lastArrow = e;
    }

    function attach(note, arrow) {
      if (arrow.kind === 'msg') {
        note.msg = arrow;
        if (note.dir === 'above') arrow.above.push(note);
        else event(note);
      } else {
        arrow.notes.push(note);
      }
    }

    function addNote(label, pos, style) {
      var note = { kind: 'note', shape: 'note', label: label, style: style, dir: pos && pos.dir };
      if (pos && pos.target && arrows.has(pos.target)) {
        attach(note, arrows.get(pos.target));
        return;
      }
      var target = pos && pos.target ? node(pos.target) : null;
      var seqMode = lifelines().length > 0;
      if (target && target.shape === 'lifeline' && pos.target2) {
        var other = node(pos.target2);
        if (other.shape !== 'lifeline') fail('A note ' + pos.dir + ' a lifeline can name only lifelines');
        note.span = [target, other];
        event(note);
      } else if (target && target.shape === 'lifeline') {
        note.life = target;
        event(note);
      } else if (target) {
        addShape(note, pos);
      } else if (newRow && seqMode) {
        note.farLeft = true;
        newRow = false;
        event(note);
      } else if (lastArrow && !newRow) {
        attach(note, lastArrow);
      } else if (seqMode) {
        note.life = lifelines()[lifelines().length - 1];
        note.dir = note.dir || 'right';
        event(note);
      } else {
        if (pos) fail('There is no arrow for this note to sit by');
        addShape(note, null);
      }
    }

    function statement(raw) {
      var indented = /^\s/.test(raw);
      var line = raw.trim();
      if (!line) return;
      if (indented && lastClass && /^[+\-#]/.test(line) && !ARROW_RE.test(line)) {
        lastClass.members.push(line);
        return;
      }
      if (line.charAt(0) === '#') return;
      lastClass = null;
      var m;

      if (line === 'new row') { newRow = true; return; }
      if (line === 'numbers') { d.numbers = true; return; }
      if ((m = line.match(/^title\s+(.+)$/))) { d.title = m[1].replace(/^"(.*)"$/, '$1'); return; }
      if ((m = line.match(new RegExp('^style\\s+(' + NAME + ')\\s*\\{(.*)\\}$', 'u')))) {
        styles[m[1]] = declarations(m[2], styles);
        return;
      }
      if ((m = line.match(new RegExp('^group\\s+(' + NAME + ')$', 'u')))) {
        if (RESERVED.indexOf(m[1]) >= 0) fail('A group cannot be named "' + m[1] + '"');
        var g = { name: m[1], nodes: [], edges: [], events: [], depth: open.length };
        d.groups.push(g);
        event({ kind: 'open', group: g });
        open.push(g);
        return;
      }
      if ((m = line.match(new RegExp('^end\\s+(' + NAME + ')(?:\\s*\\{.*\\})?$', 'u'))) && RESERVED.indexOf(m[1]) < 0) {
        var top = open[open.length - 1];
        if (!top || top.name !== m[1]) {
          fail(open.some(function (x) { return x.name === m[1]; })
            ? 'Close group "' + top.name + '" before "' + m[1] + '"'
            : 'There is no open group "' + m[1] + '"');
        }
        open.pop();
        event({ kind: 'close', group: top });
        return;
      }

      var split = splitStyle(line, styles);
      var text = split.text, style = split.style;

      if ((m = text.match(ARROW_RE))) {
        addArrow(m[1], m[2], m[3] || WORDS[m[5]], m[4], m[6], m[7], arrowLabel(m[9], m[11]), m[10], style);
        nameArrow(m[8], lastArrow);
        return;
      }
      if ((m = text.match(REL_RE))) {
        var from = node(m[1]), to = node(m[3]);
        var rel = { from: from, to: to, type: m[2], label: arrowLabel(m[5], m[7]), where: m[6] || null, style: style, notes: [], above: [], relation: true };
        d.edges.push(rel);
        inGroups('edges', rel);
        lastArrow = rel;
        nameArrow(m[4], rel);
        return;
      }

      var word = text.split(/\s+/)[0];
      if (['line', 'horizontal', 'vertical'].indexOf(word) >= 0) fail('Write "horizontalline" or "verticalline", as one word');
      if (SHAPES.indexOf(word) < 0) fail('Cannot read this line');
      var shape = word === 'participant' ? 'lifeline' : word === 'horizontalline' || word === 'verticalline' ? 'line' : word;
      var rest = text.slice(word.length).trim();
      var label = null;
      var q = rest.match(/"([^"]*)"/);
      if (q) {
        label = q[1];
        rest = (rest.slice(0, q.index).trim() + ' ' + rest.slice(q.index + q[0].length).trim()).trim();
      }

      if (shape === 'note') {
        if (label === null) fail('A note needs text in quotes');
        addNote(label, position(rest), style);
        return;
      }
      if (shape === 'destroy') {
        var pos = position(rest);
        var life = pos && pos.target ? node(pos.target)
          : lastArrow && lastArrow.kind === 'msg' ? lastArrow.to : null;
        if (!life || life.shape !== 'lifeline') fail('destroy needs a lifeline');
        event({ kind: 'destroy', life: life, label: label, dir: pos && pos.dir, style: style });
        return;
      }

      var name = null, orientation = word === 'verticalline' ? 'vertical' : 'horizontal';
      if (shape === 'start' || shape === 'end') {
        name = shape;
      } else {
        var first = rest.split(/\s+/)[0];
        var isPosition = RESERVED.indexOf(first) >= 0;
        if (first && !(shape === 'line' && isPosition)) {
          if (!new RegExp('^' + NAME + '$', 'u').test(first)) fail('A name is a single word');
          name = first;
          rest = rest.slice(first.length).trim();
        } else if (shape !== 'line') {
          fail('A ' + word + ' needs a name');
        }
      }
      if (name && (d.byName.has(name) || arrows.has(name))) fail('"' + name + '" is already used');
      var n = {
        shape: shape, name: name, style: style, members: [], orientation: orientation,
        label: label !== null ? label : (shape === 'start' || shape === 'end' || shape === 'line') ? '' : name
      };
      var where = position(rest);

      if (shape === 'line' && orientation === 'horizontal' && !where) {
        if (lifelines().length) {
          event({ kind: 'divider', style: style, group: open[open.length - 1] || null });
          return;
        }
        var saved = newRow;
        newRow = true;
        addShape(n, null);
        newRow = saved;
      } else {
        addShape(n, where);
      }
      if (shape === 'line') n.group = open[open.length - 1] || null;
      if (shape === 'class') lastClass = n;
      if (shape === 'lifeline') event({ kind: 'lifeline', life: n });
    }

    var lines = String(source).replace(/\r\n?/g, '\n').split('\n');
    for (seq = 0; seq < lines.length; seq++) {
      try {
        statement(lines[seq]);
      } catch (err) {
        if (!err.diagram) throw err;
        d.error = { line: seq + 1, message: err.message };
        break;
      }
    }
    return d;
  }

  /* ---------- measuring and drawing ---------- */

  function esc(s) {
    return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function linesOf(s) { return String(s).split('\\n'); }
  function textWidth(s) {
    return Math.max.apply(null, linesOf(s).map(function (l) {
      var w = 0;
      for (var i = 0; i < l.length; i++) w += /[il.,:;'|!ftrj ()\[\]]/.test(l[i]) ? 5 : /[mwMW@]/.test(l[i]) ? 12 : /[A-Z]/.test(l[i]) ? 9.5 : 8;
      return w;
    }));
  }
  function textHeight(s) { return linesOf(s).length * 17; }

  function size(n) {
    var tw = textWidth(n.label || ''), th = textHeight(n.label || '');
    switch (n.shape) {
      case 'start': n.w = n.h = 18; break;
      case 'end': n.w = n.h = 22; break;
      case 'circle': n.w = n.h = Math.max(60, tw + 24, th + 24); break;
      case 'decision': n.w = Math.max(100, tw * 1.5 + 30); n.h = Math.max(60, th * 2 + 26); break;
      case 'note': n.w = tw + 24; n.h = th + 14; break;
      case 'line': n.w = n.h = 4; break;
      case 'class':
        n.w = Math.max.apply(null, [110, tw + 30].concat(n.members.map(function (m) { return textWidth(m) + 24; })));
        n.h = th + 16 + (n.members.length ? n.members.length * 17 + 18 : 0);
        break;
      default: n.w = Math.max(n.shape === 'lifeline' ? 90 : 100, tw + 30); n.h = Math.max(42, th + 22);
    }
  }

  function attrs(base, style) {
    var a = Object.assign({}, base);
    Object.keys(style || {}).forEach(function (k) {
      if (k !== 'color' && k !== 'width' && k !== 'height' && k.indexOf('font-') !== 0) a[k] = style[k];
    });
    return Object.keys(a).map(function (k) { return ' ' + k + '="' + esc(a[k]) + '"'; }).join('');
  }

  function Canvas() {
    this.layers = { back: [], lines: [], shapes: [], text: [], top: [] };
    this.topMode = false;
    this.box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  }
  // Shapes that are over or between others go in a layer above all text.
  Canvas.prototype.at = function (layer) { return this.topMode ? 'top' : layer; };
  Canvas.prototype.grow = function (x, y) {
    var b = this.box;
    b.x1 = Math.min(b.x1, x); b.y1 = Math.min(b.y1, y); b.x2 = Math.max(b.x2, x); b.y2 = Math.max(b.y2, y);
  };
  Canvas.prototype.rect = function (layer, x, y, w, h, base, style) {
    this.grow(x, y); this.grow(x + w, y + h);
    this.layers[this.at(layer)].push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + attrs(base, style) + '/>');
  };
  Canvas.prototype.path = function (layer, d, points, base, style) {
    var self = this;
    points.forEach(function (p) { self.grow(p[0], p[1]); });
    this.layers[this.at(layer)].push('<path d="' + d + '"' + attrs(base, style) + '/>');
  };
  Canvas.prototype.line = function (layer, pts, base, style) {
    this.path(layer, pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' '), pts,
      Object.assign({ fill: 'none', stroke: '#333', 'stroke-width': 1.4 }, base), style);
  };
  // y is the vertical centre of the whole block of text.
  Canvas.prototype.text = function (x, y, s, anchor, style, halo) {
    if (s === null || s === undefined || s === '') return;
    var ls = linesOf(s), w = textWidth(s);
    var x1 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    var top = y - (ls.length * 17) / 2;
    this.grow(x1, top); this.grow(x1 + w, top + ls.length * 17);
    var a = { 'text-anchor': anchor || 'middle', fill: (style && style.color) || '#111' };
    Object.keys(style || {}).forEach(function (k) { if (k.indexOf('font-') === 0) a[k] = style[k]; });
    if (halo) Object.assign(a, { stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' });
    var head = Object.keys(a).map(function (k) { return ' ' + k + '="' + esc(a[k]) + '"'; }).join('');
    var self = this;
    ls.forEach(function (l, i) {
      self.layers[self.at('text')].push('<text x="' + x + '" y="' + (top + i * 17 + 13) + '"' + head + '>' + esc(l) + '</text>');
    });
  };

  function drawNote(c, n, x, y) {
    var w = n.w, h = n.h, f = 8;
    var pts = [[x, y], [x + w - f, y], [x + w, y + f], [x + w, y + h], [x, y + h]];
    c.path('shapes', 'M' + pts.join(' L') + ' Z M' + (x + w - f) + ',' + y + ' v' + f + ' h' + f, pts,
      { fill: '#fff8c5', stroke: '#8a7a2a' }, n.style);
    c.text(x + w / 2, y + h / 2, n.label, 'middle', n.style);
  }

  function drawNode(c, n) {
    var x = n.x - n.w / 2, y = n.y - n.h / 2;
    var base = { fill: '#fff', stroke: '#333', 'stroke-width': 1.4 };
    if (n.shape === 'note') { drawNote(c, n, x, y); return; }
    if (n.shape === 'circle' || n.shape === 'start' || n.shape === 'end') {
      c.grow(x, y); c.grow(x + n.w, y + n.h);
      var fill = n.shape === 'start' ? { fill: '#222', stroke: '#222' } : base;
      c.layers[c.at('shapes')].push('<circle cx="' + n.x + '" cy="' + n.y + '" r="' + n.w / 2 + '"' + attrs(fill, n.style) + '/>');
      if (n.shape === 'end') c.layers[c.at('shapes')].push('<circle cx="' + n.x + '" cy="' + n.y + '" r="6"' + attrs({ fill: (n.style && n.style.stroke) || '#222' }) + '/>');
      c.text(n.x, n.y, n.label, 'middle', n.style);
      return;
    }
    if (n.shape === 'decision') {
      var pts = [[n.x, y], [x + n.w, n.y], [n.x, y + n.h], [x, n.y]];
      c.path('shapes', 'M' + pts.join(' L') + ' Z', pts, base, n.style);
      c.text(n.x, n.y, n.label, 'middle', n.style);
      return;
    }
    if (n.shape === 'state') base.rx = 14;
    c.rect('shapes', x, y, n.w, n.h, base, n.style);
    if (n.shape === 'class') {
      var th = textHeight(n.label);
      c.text(n.x, y + 8 + th / 2, n.label, 'middle', Object.assign({ 'font-weight': 'bold' }, n.style));
      if (n.members.length) {
        var fields = n.members.filter(function (m) { return m.indexOf('(') < 0; });
        var methods = n.members.filter(function (m) { return m.indexOf('(') >= 0; });
        var yy = y + th + 16;
        var rule = function (at) { c.line('shapes', [[x, at], [x + n.w, at]], {}, { stroke: (n.style && n.style.stroke) || '#333' }); };
        rule(yy);
        fields.forEach(function (m) { c.text(x + 10, yy + 12, m, 'start', n.style); yy += 17; });
        if (fields.length && methods.length) { yy += 8; rule(yy); }
        methods.forEach(function (m) { c.text(x + 10, yy + 12, m, 'start', n.style); yy += 17; });
      }
      return;
    }
    c.text(n.x, n.y, n.label, 'middle', n.style);
  }

  // tip is the arrow point; from is the previous point on the line.
  function head(c, kind, tip, from, style) {
    var dx = tip[0] - from[0], dy = tip[1] - from[1], len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len;
    var at = function (back, side) { return [round(tip[0] - ux * back - uy * side), round(tip[1] - uy * back + ux * side)]; };
    var colour = (style && style.stroke) || '#333';
    var pts, base = { stroke: colour, 'stroke-width': 1.4, fill: colour };
    var close = ' Z';
    if (kind === 'open') { pts = [at(10, 5), tip, at(10, -5)]; base.fill = 'none'; close = ''; }
    else if (kind === 'filled') pts = [tip, at(10, 5), at(10, -5)];
    else if (kind === 'triangle') { pts = [tip, at(13, 7), at(13, -7)]; base.fill = '#fff'; }
    else { pts = [tip, at(8, 5), at(16, 0), at(8, -5)]; base.fill = '#fff'; }
    c.path('shapes', 'M' + pts.join(' L') + close, pts, base);
  }
  function round(v) { return Math.round(v * 10) / 10; }

  var LOOK = {
    '->': { end: 'filled' }, '-->': { end: 'filled', dash: true }, '->>': { end: 'open' },
    '--': {}, '-.-': { dash: true }, '<->': { end: 'filled', start: 'filled' }, '<<->>': { end: 'open', start: 'open' },
    extends: { end: 'triangle' }, implements: { end: 'triangle', dash: true }, has: { start: 'diamond' },
    uses: { end: 'open', dash: true }
  };

  function arrow(c, pts, type, style) {
    var look = LOOK[type];
    c.line('lines', pts, look.dash ? { 'stroke-dasharray': '6 4' } : {}, style);
    if (look.end) head(c, look.end, pts[pts.length - 1], pts[pts.length - 2], style);
    if (look.start) head(c, look.start, pts[0], pts[1], style);
  }

  /* ---------- routing of arrows between grid shapes ---------- */

  var OUT = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  function port(n, side) { return [n.x + OUT[side][0] * n.w / 2, n.y + OUT[side][1] * n.h / 2]; }

  function crosses(a, b, n, pad) {
    var x1 = n.x - n.w / 2 - pad, x2 = n.x + n.w / 2 + pad, y1 = n.y - n.h / 2 - pad, y2 = n.y + n.h / 2 + pad;
    return Math.max(a[0], b[0]) > x1 && Math.min(a[0], b[0]) < x2 && Math.max(a[1], b[1]) > y1 && Math.min(a[1], b[1]) < y2;
  }

  function overlap(a, b, seg) {
    var p = seg[0], q = seg[1];
    var axis = a[1] === b[1] && p[1] === q[1] && Math.abs(a[1] - p[1]) < 8 ? 0
      : a[0] === b[0] && p[0] === q[0] && Math.abs(a[0] - p[0]) < 8 ? 1 : -1;
    if (axis < 0) return 0;
    return Math.max(0, Math.min(Math.max(a[axis], b[axis]), Math.max(p[axis], q[axis])) -
      Math.max(Math.min(a[axis], b[axis]), Math.min(p[axis], q[axis])));
  }

  function simplify(pts) {
    var out = [];
    pts.forEach(function (p) {
      var l = out[out.length - 1], k = out[out.length - 2];
      if (l && l[0] === p[0] && l[1] === p[1]) return;
      if (k && ((k[0] === l[0] && l[0] === p[0] && (l[1] - k[1]) * (p[1] - l[1]) > 0) ||
                (k[1] === l[1] && l[1] === p[1] && (l[0] - k[0]) * (p[0] - l[0]) > 0))) out.pop();
      out.push(p);
    });
    return out;
  }

  function route(e, nodes, used, bounds) {
    var a = e.from, b = e.to;
    if (a === b) {
      // A loop on one corner: take the corner that collides with the least.
      var loops = [['right', 'top'], ['left', 'top'], ['left', 'bottom'], ['right', 'bottom']].map(function (c) {
        var s = port(a, c[0]), t = port(a, c[1]);
        var x = s[0] + OUT[c[0]][0] * 24, y = t[1] + OUT[c[1]][1] * 22;
        var pts = [s, [x, s[1]], [x, y], [t[0], y], t], cost = 0;
        for (var i = 0; i + 1 < pts.length; i++) {
          nodes.forEach(function (n) { if (n !== a && crosses(pts[i], pts[i + 1], n, 6)) cost += 5000; });
          used.forEach(function (u) { cost += overlap(pts[i], pts[i + 1], u); });
        }
        return { pts: pts, cost: cost };
      });
      return loops.reduce(function (p, q) { return q.cost < p.cost ? q : p; }).pts;
    }
    var sides = Object.keys(OUT), best = null, bestScore = Infinity;
    var from = e.viaFrom ? [e.viaFrom] : sides, to = e.viaTo ? [e.viaTo] : sides;
    from.forEach(function (sa) {
      to.forEach(function (sb) {
        var p0 = port(a, sa), q0 = port(b, sb);
        var p1 = [p0[0] + OUT[sa][0] * 16, p0[1] + OUT[sa][1] * 16];
        var q1 = [q0[0] + OUT[sb][0] * 16, q0[1] + OUT[sb][1] * 16];
        var mids = [[[q1[0], p1[1]]], [[p1[0], q1[1]]]];
        [(p1[0] + q1[0]) / 2, bounds.x1 - 24, bounds.x2 + 24].forEach(function (x) { mids.push([[x, p1[1]], [x, q1[1]]]); });
        [(p1[1] + q1[1]) / 2, bounds.y1 - 24, bounds.y2 + 24].forEach(function (y) { mids.push([[p1[0], y], [q1[0], y]]); });
        mids.forEach(function (mid) {
          var pts = simplify([p0, p1].concat(mid, [q1, q0]));
          var score = 0;
          for (var i = 0; i + 1 < pts.length; i++) {
            var u = pts[i], v = pts[i + 1];
            if (u[0] !== v[0] && u[1] !== v[1]) { score = Infinity; return; }
            score += Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]);
            nodes.forEach(function (n) {
              var mine = (n === a && i === 0) || (n === b && i === pts.length - 2);
              if (!mine && n.shape !== 'line' && crosses(u, v, n, n === a || n === b ? 1 : 6)) score += 5000;
            });
            used.forEach(function (s) { var o = overlap(u, v, s); if (o > 1) score += 300 + o * 3; });
            var w = pts[i + 2];
            if (w) {
              var back = (v[0] - u[0]) * (w[0] - v[0]) + (v[1] - u[1]) * (w[1] - v[1]) < 0;
              score += back ? 2000 : 30;
            }
          }
          if (score < bestScore) { bestScore = score; best = pts; }
        });
      });
    });
    return best;
  }

  /* ---------- layout ---------- */

  function unique(values) {
    return Array.from(new Set(values)).sort(function (a, b) { return a - b; });
  }

  function layout(d) {
    var c = new Canvas();
    d.nodes.forEach(size);
    var allNotes = [];
    d.timeline.forEach(function (ev) {
      if (ev.kind === 'note') { size(ev); allNotes.push(ev); }
      if (ev.kind === 'msg') ev.above.forEach(size);
    });
    d.edges.forEach(function (e) { e.notes.concat(e.above).forEach(size); });

    var count = 0;
    var labelled = d.timeline.filter(function (e) { return e.kind === 'msg'; }).concat(d.edges);
    labelled.forEach(function (e) { e.shown = e.label; });
    if (d.numbers) {
      // Number in the order written: messages and grid arrows share one count.
      labelled.filter(function (e) { return !e.relation; }).forEach(function (e) {
        e.shown = (++count) + '.' + (e.label ? ' ' + e.label : '');
      });
    }

    var cols = unique(d.nodes.map(function (n) { return n.col; }));
    var rows = unique(d.nodes.map(function (n) { return n.row; }));
    d.nodes.forEach(function (n) { n.ci = cols.indexOf(n.col); n.ri = rows.indexOf(n.row); });
    var colW = cols.map(function (_, i) { return Math.max.apply(null, d.nodes.filter(function (n) { return n.ci === i; }).map(function (n) { return n.w; })); });
    var gaps = cols.map(function () { return 56; });
    var cx = [];
    function place() {
      var x = 0;
      cols.forEach(function (_, i) { cx[i] = x + colW[i] / 2; x += colW[i] + gaps[i]; });
    }
    function need(i, j, distance) {
      place();
      if (j > i && cx[j] - cx[i] < distance) gaps[j - 1] += distance - (cx[j] - cx[i]);
    }
    d.edges.forEach(function (e) {
      var i = Math.min(e.from.ci, e.to.ci), j = Math.max(e.from.ci, e.to.ci);
      if (j === i + 1) need(i, j, textWidth(e.shown) + (colW[i] + colW[j]) / 2 + 30);
      e.notes.forEach(function (n) { if (i === j && j + 1 < cols.length) need(j, j + 1, n.w + (colW[j] + colW[j + 1]) / 2 + 20); });
    });
    d.timeline.forEach(function (ev) {
      if (ev.kind === 'msg') {
        var i = Math.min(ev.from.ci, ev.to.ci), j = Math.max(ev.from.ci, ev.to.ci);
        if (i === j) { if (j + 1 < cols.length) need(j, j + 1, textWidth(ev.shown) + 56); }
        else need(i, j, textWidth(ev.shown) + 36);
      } else if (ev.kind === 'note' && !ev.farLeft && !ev.span) {
        var at = ev.msg ? Math.max(ev.msg.from.ci, ev.msg.to.ci) : ev.life.ci;
        var side = ev.dir || 'right';
        if (ev.msg && side !== 'right' && side !== 'left') return;
        if (side === 'right' && at + 1 < cols.length) need(at, at + 1, ev.w + 24);
        var lat = ev.msg ? Math.min(ev.msg.from.ci, ev.msg.to.ci) : ev.life.ci;
        if (side === 'left' && lat > 0) need(lat - 1, lat, ev.w + 24);
      }
    });
    place();

    var rowH = rows.map(function (_, i) { return Math.max.apply(null, d.nodes.filter(function (n) { return n.ri === i; }).map(function (n) { return n.h; })); });
    var lifeRi = d.lifeRow === null ? -1 : rows.indexOf(d.lifeRow);
    var cy = [], y = 0, cur = 0, started = false;
    var lives = d.nodes.filter(function (n) { return n.shape === 'lifeline'; });
    lives.forEach(function (n) { n.mid = null; n.gone = null; n.bars = []; n.done = []; });

    function timeline(top) {
      cur = top;
      var lastNoteBottom = 0;
      d.timeline.forEach(function (ev) {
        if (ev.kind === 'open') { cur += 8; ev.group.y1 = cur; cur += 22; }
        else if (ev.kind === 'close') { cur += 10; ev.group.y2 = cur; cur += 8; }
        else if (ev.kind === 'msg') {
          started = true;
          ev.above.forEach(function (n) { n.ny = cur + 4; cur += n.h + 8; });
          var self = ev.from === ev.to;
          if (ev.where === 'below' && !self) { cur += 10; ev.y = cur; cur += textHeight(ev.shown || ' ') + 4; }
          else { cur += textHeight(ev.shown || ' ') + 10; ev.y = cur; }
          if (self) { ev.y2 = cur + 22; cur += 22; }
          var endY = self ? ev.y2 : ev.y;
          if (ev.mods.indexOf('+') >= 0) ev.to.bars.push({ y1: endY, level: ev.to.bars.length });
          if (ev.mods.indexOf('-') >= 0 && ev.from.bars.length) {
            var bar = ev.from.bars.pop(); bar.y2 = ev.y; ev.from.done.push(bar);
          }
          cur += 8;
        } else if (ev.kind === 'note') {
          if (ev.msg && !ev.dir || ev.msg && (ev.dir === 'right' || ev.dir === 'left')) {
            ev.ny = Math.max(ev.msg.y - ev.h / 2, lastNoteBottom + 4);
          } else {
            ev.ny = cur + 4;
          }
          lastNoteBottom = ev.ny + ev.h;
          cur = Math.max(cur, ev.ny + ev.h + 6);
        } else if (ev.kind === 'destroy') {
          cur += 18; ev.y = cur; ev.life.gone = cur; cur += 14;
        } else if (ev.kind === 'divider') {
          cur += 12; ev.y = cur; cur += 8;
        } else if (ev.kind === 'lifeline' && started) {
          ev.life.mid = cur + 6 + ev.life.h / 2; cur += ev.life.h + 12;
        }
      });
      return cur;
    }

    rows.forEach(function (_, i) {
      cy[i] = y + rowH[i] / 2;
      var bottom = y + rowH[i];
      if (i === lifeRi) bottom = timeline(bottom + 8) + 20;
      y = bottom + 56;
    });
    var lifeEnd = cur + 16;
    d.nodes.forEach(function (n) {
      n.x = cx[n.ci];
      n.y = n.shape === 'lifeline' && n.mid !== null && n.mid !== undefined ? n.mid : cy[n.ri];
    });
    d.floats.forEach(function (n) {
      size(n);
      var a = n.float.a, b = n.float.b;
      n.x = (a.x + b.x) / 2; n.y = (a.y + b.y) / 2;
      if (n.float.dir === 'over') {
        var l = Math.min(a.x - a.w / 2, b.x - b.w / 2), r = Math.max(a.x + a.w / 2, b.x + b.w / 2);
        n.w = Math.max(n.w, r - l); n.x = (l + r) / 2;
      }
    });

    // Shapes, and grid arrows between them.
    d.nodes.forEach(function (n) { if (n.shape !== 'line') drawNode(c, n); });
    c.topMode = true;
    d.floats.forEach(function (n) { if (n.shape !== 'line') drawNode(c, n); });
    c.topMode = false;
    var solid = d.nodes.concat(d.floats).filter(function (n) { return n.shape !== 'line'; });
    var used = [];
    var bounds = solid.length ? Object.assign({}, c.box) : { x1: 0, y1: 0, x2: 0, y2: 0 };
    d.edges.forEach(function (e) {
      var pts = route(e, solid, used, bounds);
      for (var i = 0; i + 1 < pts.length; i++) used.push([pts[i], pts[i + 1]]);
      e.pts = pts;
      arrow(c, pts, e.type, e.style);
      var long = 0, at = 0;
      for (var k = 0; k + 1 < pts.length; k++) {
        var len = Math.abs(pts[k + 1][0] - pts[k][0]) + Math.abs(pts[k + 1][1] - pts[k][1]);
        if (len > long) { long = len; at = k; }
      }
      var mx = (pts[at][0] + pts[at + 1][0]) / 2, my = (pts[at][1] + pts[at + 1][1]) / 2;
      var flat = pts[at][1] === pts[at + 1][1];
      var th = textHeight(e.shown || ' ');
      // On an upright part, "above" puts the label on the left and "below" on the right.
      // Default: above a flat part, right of an upright one.
      var under = e.where === 'below', left = !flat && e.where === 'above';
      if (flat) c.text(mx, under ? my + th / 2 + 3 : my - th / 2 - 3, e.shown, 'middle', e.style, true);
      else c.text(left ? mx - 7 : mx + 7, my, e.shown, left ? 'end' : 'start', e.style, true);
      var ny = flat && under ? my + th + 8 : my + 8;
      e.above.concat(e.notes).forEach(function (n) {
        var nx = flat ? mx - n.w / 2 : mx + 14 + (e.shown ? textWidth(e.shown) : 0);
        var yy = n.dir === 'above' ? my - th - n.h - 8 : flat ? ny : my - n.h / 2;
        if (n.dir === 'left') nx = mx - n.w - 12;
        drawNote(c, n, nx, yy);
        ny = yy + n.h + 4;
      });
    });

    // Lifelines, activation bars and messages.
    lives.forEach(function (n) {
      var end = n.gone !== null ? n.gone : lifeEnd;
      c.line('back', [[n.x, n.y + n.h / 2], [n.x, end]], { stroke: '#777', 'stroke-dasharray': '4 4' });
      n.bars.forEach(function (b) { b.y2 = end; });
      n.done.concat(n.bars).forEach(function (b) {
        c.rect('lines', n.x - 5 + b.level * 5, b.y1, 10, Math.max(6, b.y2 - b.y1), { fill: '#eee', stroke: '#333' });
      });
    });
    function edgeX(n, at, toward) {
      var levels = n.done.concat(n.bars).filter(function (b) { return b.y1 <= at && b.y2 >= at; }).map(function (b) { return b.level; });
      if (!levels.length) return n.x;
      return toward > n.x ? n.x + 5 + Math.max.apply(null, levels) * 5 : n.x - 5;
    }
    var spanLeft = lives.length ? Math.min.apply(null, d.nodes.map(function (n) { return n.x - n.w / 2; })) : 0;
    d.timeline.forEach(function (ev) {
      if (ev.kind === 'msg') {
        if (ev.from === ev.to) {
          var x = edgeX(ev.from, ev.y, ev.from.x + 1);
          arrow(c, [[x, ev.y], [x + 36, ev.y], [x + 36, ev.y2], [x, ev.y2]], ev.type, ev.style);
          c.text(x + 44, (ev.y + ev.y2) / 2, ev.shown, 'start', ev.style, true);
        } else {
          var x1 = edgeX(ev.from, ev.y, ev.to.x), x2 = edgeX(ev.to, ev.y, ev.from.x);
          arrow(c, [[x1, ev.y], [x2, ev.y]], ev.type, ev.style);
          var mth = textHeight(ev.shown || ' ');
          c.text((ev.from.x + ev.to.x) / 2, ev.where === 'below' ? ev.y + mth / 2 + 3 : ev.y - mth / 2 - 2, ev.shown, 'middle', ev.style, true);
        }
        ev.above.forEach(function (n) { drawNote(c, n, (ev.from.x + ev.to.x) / 2 - n.w / 2, n.ny); });
      } else if (ev.kind === 'note') {
        var lo = ev.msg ? Math.min(ev.msg.from.x, ev.msg.to.x) : ev.life && ev.life.x;
        var hi = ev.msg ? Math.max(ev.msg.from.x, ev.msg.to.x) : ev.life && ev.life.x;
        if (ev.span) {
          lo = Math.min(ev.span[0].x, ev.span[1].x); hi = Math.max(ev.span[0].x, ev.span[1].x);
          if (ev.dir === 'over') ev.w = Math.max(ev.w, hi - lo + 40);
          drawNote(c, ev, (lo + hi) / 2 - ev.w / 2, ev.ny);
          return;
        }
        var side = ev.dir || (ev.farLeft ? 'far' : 'right');
        var nx = side === 'far' ? spanLeft : side === 'right' ? hi + 12 : side === 'left' ? lo - ev.w - 12 : (lo + hi) / 2 - ev.w / 2;
        if (ev.msg && ev.msg.from === ev.msg.to && side === 'right') nx = hi + 52 + textWidth(ev.msg.shown);
        drawNote(c, ev, nx, ev.ny);
      } else if (ev.kind === 'destroy') {
        var px = ev.life.x, py = ev.y, col = (ev.style && (ev.style.stroke || ev.style.color)) || '#c00';
        c.line('shapes', [[px - 8, py - 8], [px + 8, py + 8]], { stroke: col, 'stroke-width': 2.4 });
        c.line('shapes', [[px - 8, py + 8], [px + 8, py - 8]], { stroke: col, 'stroke-width': 2.4 });
        var left = ev.dir === 'left';
        c.text(left ? px - 14 : px + 14, py, ev.label, left ? 'end' : 'start', ev.style);
      }
    });

    // Groups: inner groups get less padding than the groups around them.
    function height(g) {
      return d.groups.reduce(function (h, o) {
        return o !== g && o.depth === g.depth + 1 && encloses(g, o) ? Math.max(h, height(o) + 1) : h;
      }, 0);
    }
    function encloses(g, o) {
      return o.nodes.every(function (n) { return g.nodes.indexOf(n) >= 0; }) &&
        o.edges.every(function (e) { return g.edges.indexOf(e) >= 0; }) &&
        o.events.every(function (e) { return g.events.indexOf(e) >= 0; });
    }
    d.groups.forEach(function (g) {
      var xs = [], ys = [];
      var add = function (x1, y1, x2, y2) { xs.push(x1, x2); if (y1 !== null) ys.push(y1, y2); };
      var pad = 12 + height(g) * 10;
      g.nodes.forEach(function (n) { if (n.shape !== 'line') add(n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2, n.y + n.h / 2); });
      g.edges.forEach(function (e) { e.pts.forEach(function (p) { add(p[0], p[1], p[0], p[1]); }); });
      var timed = false;
      g.events.forEach(function (ev) {
        if (ev.kind === 'msg') {
          timed = true;
          add(ev.from.x, null, ev.to.x, null);
          if (ev.from === ev.to) add(ev.from.x, null, ev.from.x + 44 + textWidth(ev.shown), null);
        } else if (ev.kind === 'note' || ev.kind === 'destroy') {
          timed = true;
          var life = ev.life || (ev.span ? ev.span[1] : ev.msg.to);
          if (ev.span) add(ev.span[0].x, null, ev.span[0].x, null);
          add(life.x, null, life.x, null);
        }
      });
      if (timed || (!g.nodes.length && !g.edges.length)) {
        if (!xs.length) lives.forEach(function (n) { add(n.x, null, n.x, null); });
        ys.push(g.y1 === undefined ? 0 : g.y1 + pad, (g.y2 === undefined ? lifeEnd - 8 : g.y2) - pad);
      }
      if (!xs.length) xs = [0, 80];
      if (!ys.length) ys = [0, 30];
      var gx = Math.min.apply(null, xs) - pad - 8, gw = Math.max.apply(null, xs) + pad + 8 - gx;
      var gy = Math.min.apply(null, ys) - pad, gh = Math.max.apply(null, ys) + pad - gy;
      gw = Math.max(gw, textWidth(g.name) + 24);
      if (!timed) { gy -= 14; gh += 14; }
      g.box = { x: gx, w: gw };
      c.rect('back', gx, gy, gw, gh, { fill: 'none', stroke: '#888', rx: 4 });
      c.text(gx + 7, gy + 11, g.name, 'start', { 'font-weight': 'bold' }, true);
    });

    // Divider lines go last, so they can span the whole diagram.
    var full = Object.assign({}, c.box);
    function divider(at, group, style) {
      var x1 = group ? group.box.x : full.x1, x2 = group ? group.box.x + group.box.w : full.x2;
      if (style && style.width) x2 = x1 + (parseFloat(style.width) || 0);
      c.line('lines', [[x1, at], [x2, at]], {}, style);
    }
    d.timeline.forEach(function (ev) { if (ev.kind === 'divider') divider(ev.y, ev.group, ev.style); });
    d.nodes.concat(d.floats).forEach(function (n) {
      if (n.shape !== 'line') return;
      if (n.orientation === 'horizontal') { divider(n.y, n.group, n.style); return; }
      var y1 = full.y1, y2 = full.y2;
      if (n.style.height) { var h = parseFloat(n.style.height) || 0; y1 = n.y - h / 2; y2 = n.y + h / 2; }
      c.line('lines', [[n.x, y1], [n.x, y2]], {}, n.style);
    });
    return c;
  }

  function render(source) {
    var d = parse(source);
    var c = layout(d);
    if (c.box.x1 === Infinity) { c.grow(0, 0); c.grow(160, 30); }
    if (d.title) {
      var mid = (c.box.x1 + c.box.x2) / 2;
      c.text(mid, c.box.y1 - 18, d.title, 'middle', { 'font-weight': 'bold', 'font-size': '16' });
    }
    var x = Math.floor(c.box.x1 - 16), y = Math.floor(c.box.y1 - 16);
    var w = Math.ceil(c.box.x2 + 16) - x, h = Math.ceil(c.box.y2 + 16) - y;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="' + [x, y, w, h].join(' ') +
      '" font-family="Helvetica, Arial, sans-serif" font-size="14">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#fff"/>' +
      c.layers.back.join('') + c.layers.lines.join('') + c.layers.shapes.join('') + c.layers.text.join('') + c.layers.top.join('') + '</svg>';
    return { svg: svg, width: w, height: h, error: d.error };
  }

  /* ---------- the <text-diagram> element ---------- */

  function dedent(text) {
    var lines = text.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    var indents = lines.filter(function (l) { return l.trim(); }).map(function (l) { return l.match(/^\s*/)[0].length; });
    var cut = indents.length ? Math.min.apply(null, indents) : 0;
    return lines.map(function (l) { return l.slice(cut); }).join('\n');
  }

  function define() {
    if (!root.customElements || root.customElements.get('text-diagram')) return;
    root.customElements.define('text-diagram', class extends root.HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var self = this;
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { self.build(); }, { once: true });
        else this.build();
      }
      build() {
        if (this.shadowRoot) return;
        var holder = this.querySelector('pre') || this;
        var shadow = this.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<style>:host{display:block;margin:1em 0}button{font:12px system-ui,sans-serif;padding:3px 10px;cursor:pointer}' +
          '.view{overflow:auto;margin-top:6px}svg{display:block;max-width:none}textarea{display:block;width:100%;box-sizing:border-box;' +
          'margin-top:6px;font:13px/1.4 ui-monospace,monospace;white-space:pre}.error{color:#b00;font:13px system-ui,sans-serif;margin-top:4px}' +
          '[hidden]{display:none}</style><button type="button">Text</button><div class="view"></div>' +
          '<textarea hidden spellcheck="false" aria-label="Diagram text"></textarea><div class="error" role="status"></div>';
        var button = shadow.querySelector('button'), view = shadow.querySelector('.view');
        var area = shadow.querySelector('textarea'), error = shadow.querySelector('.error');
        area.value = dedent(holder.textContent);
        area.rows = Math.min(30, area.value.split('\n').length + 1);
        var draw = function () {
          var out = render(area.value);
          view.innerHTML = out.svg;
          error.textContent = out.error ? 'Line ' + out.error.line + ': ' + out.error.message : '';
        };
        var toText = function () {
          view.hidden = true; area.hidden = false; button.textContent = 'Diagram';
          var out = render(area.value);
          if (out.error) {
            var lines = area.value.split('\n');
            var start = lines.slice(0, out.error.line - 1).join('\n').length + (out.error.line > 1 ? 1 : 0);
            area.focus({ preventScroll: true });
            area.setSelectionRange(start, start + lines[out.error.line - 1].length);
          }
        };
        button.addEventListener('click', function () {
          if (area.hidden) toText();
          else { area.hidden = true; view.hidden = false; button.textContent = 'Text'; }
        });
        area.addEventListener('input', draw);
        draw();
      }
      get source() { return this.shadowRoot ? this.shadowRoot.querySelector('textarea').value : this.textContent; }
    });
  }

  var api = { parse: parse, layout: layout, render: render };
  root.TextDiagram = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  define();
})(typeof window !== 'undefined' ? window : globalThis);
