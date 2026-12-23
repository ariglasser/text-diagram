#!/usr/bin/env node
// tdview: show a Markdown file in iTerm2, with ```diagram blocks drawn as inline images.
'use strict';
const fs = require('fs');
const { render } = require('../text-diagram.js');

const USAGE = `Usage: tdview [options] [file.md]     (reads standard input if no file)
  --force        send images even if the terminal does not look like iTerm2
  --png <dir>    also save each diagram as a PNG in <dir>
  -h, --help     show this help`;

// Control characters from the file never reach the terminal.
process.stdout.on('error', (e) => { if (e.code !== 'EPIPE') throw e; });
const clean = (s) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '');

function split(markdown) {
  const parts = [];
  let text = [], fence = null;
  for (const line of markdown.split(/\r?\n/)) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})\s*(\S*)/);
    if (!fence && m) {
      fence = { mark: m[1], lang: m[2], open: line, body: [] };
    } else if (fence && m && m[1][0] === fence.mark[0] && m[1].length >= fence.mark.length && !m[2]) {
      if (fence.lang === 'diagram') {
        parts.push({ text }, { diagram: fence.body.join('\n') });
        text = [];
      } else {
        text.push(fence.open, ...fence.body, line);
      }
      fence = null;
    } else if (fence) {
      fence.body.push(line);
    } else {
      text.push(line);
    }
  }
  if (fence) text.push(fence.open, ...fence.body);
  parts.push({ text });
  return parts;
}

function style(lines, colour) {
  let code = false;
  return lines.map((raw) => {
    const line = clean(raw);
    if (/^ {0,3}(```|~~~)/.test(line)) { code = !code; return line; }
    if (!colour || code) return line;
    if (/^#{1,6}\s/.test(line)) return '\x1b[1m' + line.replace(/^#+\s+/, '') + '\x1b[0m';
    return line.replace(/\*\*([^*]+)\*\*/g, '\x1b[1m$1\x1b[22m');
  }).join('\n');
}

function toPng(svg) {
  let Resvg;
  try {
    ({ Resvg } = require('@resvg/resvg-js'));
  } catch (e) {
    throw new Error('The PNG library is missing. Run "npm install" in the text-diagram folder.');
  }
  return new Resvg(svg, {
    fitTo: { mode: 'zoom', value: 2 },
    font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
  }).render().asPng();
}

function main(argv) {
  let file = null, force = false, dir = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '-h' || argv[i] === '--help') { console.log(USAGE); return; }
    else if (argv[i] === '--force') force = true;
    else if (argv[i] === '--png') { dir = argv[++i]; if (!dir) throw new Error('--png needs a folder'); }
    else file = argv[i];
  }
  if (!file && process.stdin.isTTY) { console.log(USAGE); process.exitCode = 1; return; }
  const markdown = fs.readFileSync(file || 0, 'utf8');
  const iterm = process.env.TERM_PROGRAM === 'iTerm.app' || process.env.LC_TERMINAL === 'iTerm2';
  const images = force || (iterm && process.stdout.isTTY);
  let count = 0;
  for (const part of split(markdown)) {
    if (part.text) { process.stdout.write(style(part.text, process.stdout.isTTY) + '\n'); continue; }
    count++;
    const out = render(part.diagram);
    if (images || dir) {
      const png = toPng(out.svg);
      if (dir) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(`${dir}/diagram-${count}.png`, png);
      }
      if (images) {
        process.stdout.write(`\x1b]1337;File=inline=1;size=${png.length};width=${out.width}px;preserveAspectRatio=1:` +
          png.toString('base64') + '\x07\n');
      }
    }
    if (!images) process.stdout.write(clean(part.diagram) + '\n');
    if (out.error) process.stdout.write(`Diagram ${count}, line ${out.error.line}: ${clean(out.error.message)}\n`);
  }
}

try {
  main(process.argv.slice(2));
} catch (e) {
  console.error('tdview: ' + e.message);
  process.exitCode = 1;
}
