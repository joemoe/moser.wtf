(function () {
"use strict";

// ---------------------------------------------------------------------------
// Farben: wie bisher eine zufällige Palette, Hintergrund zufällig daraus.
// Alle Strichfarben werden so angepasst, dass sie sich vom Hintergrund abheben.
// ---------------------------------------------------------------------------
var colorPalettes = [
	["fff275","ff8c42","ff3c38","a23e48","6c8ead"],
	["e3e4db","cdcdcd","aea4bf","8f6593","3b252c"],
	["ff9fb2","fbdce2","0acdff","60ab9a","dedee0"],
	["5dd9c1","acfcd9","b084cc","665687","190933"],
	["3c1642","086375","1dd3b0","affc41","b2ff9e"],
	["c9f0ff","eafffd","efeff0","d5cad6","6b5e62"]
];
var palette = colorPalettes[Math.floor(Math.random() * colorPalettes.length)];

// Kontrast nach WCAG
function rgb(hex) { var v = parseInt(hex.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
function hex(c) { return '#' + c.map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join(''); }
function relLum(hexc) {
	return rgb(hexc).map(function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); })
		.reduce(function (a, c, i) { return a + c * [0.2126, 0.7152, 0.0722][i]; }, 0);
}
function contrast(a, b) { var la = relLum(a), lb = relLum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
function toHsl(hexc) {
	var c = rgb(hexc).map(function (x) { return x / 255; });
	var mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), l = (mx + mn) / 2, h = 0, sat = 0, d = mx - mn;
	if (d) {
		sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
		h = mx === c[0] ? (c[1] - c[2]) / d + (c[1] < c[2] ? 6 : 0) : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
		h /= 6;
	}
	return [h, sat, l];
}
function fromHsl(h, sat, l) {
	function f(n) { var k = (n + h * 12) % 12, a = sat * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }
	return hex([f(0), f(8), f(4)]);
}
// Helligkeit verschieben (Farbton und Sättigung bleiben), bis sich die Farbe klar vom Hintergrund abhebt
function ensureContrast(c, bg, min) {
	if (contrast(c, bg) >= min) return c;
	var hsl = toHsl(c), best = null;
	[-1, 1].forEach(function (dir) {
		for (var l = hsl[2]; l >= 0 && l <= 1; l += dir * 0.02) {
			var m = fromHsl(hsl[0], Math.max(hsl[1], 0.35), l);
			if (contrast(m, bg) >= min) { var dist = Math.abs(l - hsl[2]); if (!best || dist < best.d) best = { c: m, d: dist }; break; }
		}
	});
	return best ? best.c : (relLum(bg) > 0.18 ? '#000000' : '#ffffff');
}
// Hintergrund: eine der beiden Farben der Palette, von denen sich die anderen am besten abheben
var bgRank = palette.map(function (c, i) {
	return { i: i, sc: palette.reduce(function (a, d) { return a + Math.min(contrast('#' + c, '#' + d), 4.5); }, 0) };
}).sort(function (a, b) { return b.sc - a.sc; });
var bgIndex = bgRank[Math.floor(Math.random() * 2)].i;
var bgColor = '#' + palette[bgIndex];
var inkColors = palette.filter(function (c, i) { return i !== bgIndex; }).map(function (c) { return ensureContrast('#' + c, bgColor, 3); });
document.body.style.backgroundColor = bgColor;
// Farbe mit dem stärksten Kontrast zum Hintergrund, für lesbare Sprechblasen
var strongInk = ensureContrast(inkColors.slice().sort(function (a, b) { return contrast(b, bgColor) - contrast(a, bgColor); })[0], bgColor, 6);

// unterste Strichschicht gefüllt, Figuren schlagen auch Purzelbäume hoch/runter
var FILLED = true;

var canvas = document.getElementById('moser.wtf');
var ctx = canvas.getContext('2d');
var W = 0, H = 0, unit = 100;

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// kleiner deterministischer Zufallsgenerator, damit das Gekritzel nur alle
// paar Frames "zittert" und nicht in jedem Frame
function prng(seed) {
	return function () {
		seed |= 0; seed = seed + 0x6D2B79F5 | 0;
		var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}

// Catmull-Rom durch alle Punkte (wie paper.js smooth({type:'catmull-rom'}))
function strokeSmooth(pts, closed, fill) {
	var n = pts.length;
	if (n < 2) return;
	ctx.beginPath();
	ctx.moveTo(pts[0][0], pts[0][1]);
	if (n === 2 && !closed) { ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke(); return; }
	var count = closed ? n : n - 1;
	for (var i = 0; i < count; i++) {
		var p0 = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)];
		var p1 = pts[i];
		var p2 = pts[(i + 1) % n];
		var p3 = pts[closed ? (i + 2) % n : Math.min(i + 2, n - 1)];
		ctx.bezierCurveTo(
			p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
			p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
			p2[0], p2[1]);
	}
	if (fill && closed) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
	ctx.stroke();
}

function jitter(pts, r, amt) {
	return pts.map(function (p) { return [p[0] + (r() * 2 - 1) * amt, p[1] + (r() * 2 - 1) * amt]; });
}

function circlePts(cx, cy, rad, n) {
	var pts = [];
	for (var i = 0; i < n; i++) {
		var a = i / n * Math.PI * 2;
		pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
	}
	return pts;
}

// ---------------------------------------------------------------------------
// Der Schriftzug, wie bisher nachgezeichnet
// ---------------------------------------------------------------------------
var string = "moser.wtf";
var charPaths = {
	'm': [[0, 10], [0, 0], [5, 10], [10, 0], [10, 10]],
	'o': [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]],
	's': [[10, 0], [0, 0], [0, 5], [10, 5], [10, 10], [0, 10]],
	'e': [[10, 0], [0, 0], [0, 5], [10, 5], [0, 5], [0, 10], [10, 10]],
	'r': [[10, 10], [0, 5], [10, 5], [0, 0], [0, 10]],
	'.': [[5, 10], [5, 8], [4, 9], [6, 9]],
	'w': [[0, 0], [0, 10], [5, 0], [10, 10], [10, 0]],
	't': [[0, 0], [10, 0], [5, 0], [5, 10]],
	'f': [[10, 0], [0, 0], [0, 5], [10, 5], [0, 5], [0, 10]]
};
var charCnf = { runs: 4, repaintChar: 2, randomness: 2, charWidth: 10, charHeight: 10, charSpace: 5 };
var logoStrokes = [];

function buildLogo() {
	logoStrokes = [];
	var totalUnits = string.length * (charCnf.charWidth + charCnf.charSpace) - charCnf.charSpace;
	var logoW = Math.max(130, Math.min(260, W * 0.22));
	var scale = logoW / totalUnits;
	var ox = Math.max(14, W * 0.02) + charCnf.randomness * scale;
	var oy = Math.max(14, W * 0.02) + charCnf.randomness * scale;
	for (var run = 0; run < charCnf.runs; run++) {
		for (var i = 0; i < string.length; i++) {
			for (var j = 0; j < charCnf.repaintChar; j++) {
				var src = charPaths[string[i]];
				var pts = src.map(function (p) {
					return [
						ox + (p[0] + rand(-charCnf.randomness, charCnf.randomness) + i * (charCnf.charWidth + charCnf.charSpace)) * scale,
						oy + (p[1] + rand(-charCnf.randomness, charCnf.randomness)) * scale
					];
				});
				logoStrokes.push({ pts: pts, color: inkColors[run % inkColors.length] });
			}
		}
	}
}

function drawLogo() {
	ctx.lineWidth = 2;
	for (var i = 0; i < logoStrokes.length; i++) {
		ctx.strokeStyle = logoStrokes[i].color;
		strokeSmooth(logoStrokes[i].pts, false);
	}
}

// ---------------------------------------------------------------------------
// Die Mosers (nur Körperbau, keine Namen)
// h = Körpergröße relativ zu einem Erwachsenen, hair = Frisur
// ---------------------------------------------------------------------------
var families = [
	{ members: [
		{ h: 0.98, kind: 'elder', hair: 'wild' },
		{ h: 0.92, kind: 'elder', hair: 'beehive' }
	], speed: 0.45 },
	{ members: [
		{ h: 1.02, kind: 'adult', hair: 'mohawk' },
		{ h: 0.95, kind: 'adult', hair: 'afro' },
		{ h: 0.96, kind: 'adult', hair: 'swoosh' },
		{ h: 0.68, kind: 'kid', hair: 'pigtails' },
		{ h: 0.60, kind: 'kid', hair: 'spikes' }
	], speed: 0.8 },
	{ members: [
		{ h: 1.0, kind: 'adult', hair: 'quiff' },
		{ h: 0.94, kind: 'adult', hair: 'curls' },
		{ h: 0.3, kind: 'baby', hair: 'babycurl' }
	], speed: 0.65 },
	{ members: [
		{ h: 1.03, kind: 'adult', hair: 'sprout' },
		{ h: 0.95, kind: 'adult', hair: 'bunTower' }
	], speed: 0.9 }
];

var shouts = ["WTF!", "Moser. WTF", "WTF?!", "MOSER!", "wtf…", "Moser. WTF!", "W.T.F.", "Typisch Moser."];
var babyShouts = ["wtf", "dada!", "WAAAH"];

var people = [];
var groups = [];
var bubbles = [];
var nextShout = 0;

function bounds() {
	var m = unit * 1.4;
	return { x0: m, x1: W - m, y0: unit * 1.1, y1: H - unit * 0.1 };
}

function randomPoint() {
	var b = bounds();
	return [rand(b.x0, b.x1), rand(b.y0, b.y1)];
}

// neues Ziel: vor allem seitwärts, nur flach nach oben/unten
function nextTarget(from) {
	var b = bounds();
	var tx = rand(b.x0, b.x1);
	if (Math.abs(tx - from[0]) < (b.x1 - b.x0) * 0.25) {
		tx = from[0] < (b.x0 + b.x1) / 2 ? rand(from[0] + (b.x1 - b.x0) * 0.25, b.x1) : rand(b.x0, from[0] - (b.x1 - b.x0) * 0.25);
		tx = Math.max(b.x0, Math.min(b.x1, tx));
	}
	var maxDy = Math.abs(tx - from[0]) * 0.25;
	var ty = Math.max(b.y0, Math.min(b.y1, from[1] + rand(-maxDy, maxDy)));
	return [tx, ty];
}

function buildPeople() {
	people = []; groups = [];
	var id = 1;
	families.forEach(function (fam, fi) {
		var start = randomPoint();
		var g = { pos: start.slice(), target: nextTarget(start), wait: rand(0, 2), speed: fam.speed, members: [] };
		var n = fam.members.length;
		fam.members.forEach(function (m, mi) {
			var p = {
				id: id++,
				cnf: m,
				group: g,
				slot: [(mi - (n - 1) / 2) * 0.45 + rand(-0.08, 0.08), rand(-0.15, 0.15)],
				pos: [start[0] + (mi - (n - 1) / 2) * unit * 0.45, start[1] + rand(-5, 5)],
				vel: [0, 0],
				phase: rand(0, Math.PI * 2),
				dir: Math.random() < 0.5 ? -1 : 1,
				moving: 0,
				wander: rand(0, 100),
				colors: [inkColors[(fi * 2 + mi) % inkColors.length], inkColors[(fi * 2 + mi + 1) % inkColors.length]]
			};
			if (m.kind === 'kid') p.slot[1] += 0.12;
			people.push(p);
			g.members.push(p);
		});
		groups.push(g);
	});
}

// Rollziel: fast senkrecht nach oben oder unten
function rollTarget(from) {
	var b = bounds();
	var up = from[1] - b.y0, down = b.y1 - from[1];
	var ty = up > down ? rand(b.y0, from[1] - up * 0.5) : rand(from[1] + down * 0.5, b.y1);
	var tx = Math.max(b.x0, Math.min(b.x1, from[0] + rand(-0.2, 0.2) * Math.abs(ty - from[1])));
	return [tx, ty];
}

function updateGroups(dt) {
	groups.forEach(function (g) {
		if (g.wait > 0) { g.wait -= dt; return; }
		var dx = g.target[0] - g.pos[0], dy = g.target[1] - g.pos[1];
		var d = Math.hypot(dx, dy);
		var step = g.speed * unit * dt;
		if (d < step) {
			g.pos = g.target.slice();
			g.roll = FILLED && Math.random() < 0.35;
			g.target = g.roll ? rollTarget(g.pos) : nextTarget(g.pos);
			g.wait = Math.random() < 0.6 ? rand(0.8, 4) : 0;
		} else {
			g.pos = [g.pos[0] + dx / d * step * (g.roll ? 2 : 1), g.pos[1] + dy / d * step * (g.roll ? 2 : 1)];
		}
	});
}

function updatePeople(dt, t) {
	var R = unit * 0.55;
	people.forEach(function (p) {
		if (p.hidden) return;
		var g = p.group;
		var kid = p.cnf.kind === 'kid';
		// ins Loch fallen
		if (p.fall) {
			p.fall = Math.min(1, p.fall + dt * 2.2);
			if (hole) { p.pos[0] += (hole.x - p.pos[0]) * Math.min(1, dt * 8); p.pos[1] += (hole.y - p.pos[1]) * Math.min(1, dt * 8); }
			p.rollAngle = (p.rollAngle || 0) + dt * 9 * p.dir; p.tuck = 1;
			if (p.fall >= 1) p.hidden = true;
			return;
		}
		// aus dem Loch hüpfen
		if (p.emerge) {
			p.emerge = Math.min(1, p.emerge + dt * 1.6);
			p.pos[0] += p.vel[0] * dt * (1 - p.emerge);
			p.pos[1] += p.vel[1] * dt * (1 - p.emerge);
			p.hop = Math.sin(Math.PI * p.emerge) * unit * 0.9;
			p.rollAngle = p.emerge * Math.PI * 2 * p.dir; p.tuck = Math.sin(Math.PI * p.emerge);
			if (p.emerge >= 1) { p.emerge = 0; p.hop = 0; p.rollAngle = 0; p.tuck = 0; p.vel = [0, 0]; g.pos = p.pos.slice(); g.wait = rand(0.3, 1.2); }
			return;
		}
		if (scene === 'emerging') { p.moving = 0; return; }
		if (p.act) { if (scene === 'out') { updateActivity(p, dt); return; } p.act = null; p.poseArm = null; p.poseKick = 0; }
		if (scene === 'sucking' && hole) {
			// alle rennen zum Loch
			var hx = hole.x - p.pos[0], hy = hole.y - p.pos[1];
			var hd = Math.hypot(hx, hy * 2);
			var sp = unit * (kid ? 2.4 : 2.0);
			p.vel[0] += (hx / Math.max(hd, 1) * sp - p.vel[0]) * Math.min(1, dt * 4);
			p.vel[1] += (hy / Math.max(hd, 1) * sp - p.vel[1]) * Math.min(1, dt * 4);
			p.pos[0] += p.vel[0] * dt; p.pos[1] += p.vel[1] * dt;
			if (Math.abs(p.vel[0]) > unit * 0.05) p.dir = p.vel[0] > 0 ? 1 : -1;
			p.flipping = false; p.rollAngle = 0; p.tuck = 0; p.hop = 0;
			p.moving = 1; p.phase += Math.hypot(p.vel[0], p.vel[1]) * dt / (unit * 0.1);
			if (hd < hole.r * 0.7 && hole.r > holeMax() * 0.5) { p.fall = 0.001; bubbles = bubbles.filter(function (b) { return b.person !== p; }); if (Math.random() < 0.5) shout(p); }
			return;
		}
		// lose Formation, jede Person schlendert ein bisschen eigen (nur seitlich)
		var wob = kid ? 0.3 : 0.1;
		var tx = g.pos[0] + p.slot[0] * unit + Math.sin(t * 0.4 + p.wander) * wob * unit;
		var ty = g.pos[1] + p.slot[1] * unit;
		var maxV = g.speed * unit * (kid ? 1.8 : 1.4);
		var dvx = (tx - p.pos[0]) * 2, dvy = (ty - p.pos[1]) * 2;
		var dl = Math.hypot(dvx, dvy);
		if (dl > maxV) { dvx = dvx / dl * maxV; dvy = dvy / dl * maxV; }
		// hoch/runter höchstens ein Drittel so schnell wie seitwärts
		if (!g.roll) {
			var maxVy = Math.max(Math.abs(dvx) * 0.35, maxV * 0.08);
			dvy = Math.max(-maxVy, Math.min(maxVy, dvy));
		} else {
			dvx *= 0.5; dvy *= 2.2;   // Purzelbäume sind schnell
		}
		// Ausweichen: Figuren anderer Gruppen machen einen Schritt zur Seite
		// (in die Tiefe, also hoch/runter) und bremsen ein wenig
		people.forEach(function (q) {
			if (q.group === g || q.hidden || q.emerge) return;
			var ox = p.pos[0] - q.pos[0], oy = (p.pos[1] - q.pos[1]) * 2;
			var od = Math.hypot(ox, oy);
			if (od >= R) return;
			var push = (1 - od / R) * maxV * 2.2;
			var side = Math.abs(oy) > 0.5 ? Math.sign(oy) : (p.id < q.id ? -1 : 1);
			dvy += side * push;
			dvx += Math.sign(ox || 1) * push * 0.35;
		});
		var k = Math.min(1, dt * 2.5);
		p.vel[0] += (dvx - p.vel[0]) * k;
		p.vel[1] += (dvy - p.vel[1]) * k;
		var speed = Math.hypot(p.vel[0], p.vel[1]);
		var vertical = Math.abs(p.vel[1]) > Math.abs(p.vel[0]) * 1.2;
		if (Math.abs(p.vel[0]) > unit * 0.08 && !p.flipping) p.dir = p.vel[0] > 0 ? 1 : -1;

		// Purzelbaum: zusammenrollen, einmal überschlagen, auf den Füßen landen,
		// kurz stehen, nächster Purzelbaum
		if (!p.flipping && g.roll && p.cnf.kind !== 'baby' && vertical && speed > unit * 0.15) {
			p.flipping = true; p.flipU = 0;
		}
		if (p.flipping) {
			var flipLen = unit * p.cnf.h * 0.4;
			p.flipU += speed * dt / flipLen;
			var u = Math.min(1, p.flipU);
			var e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
			p.rollAngle = e * Math.PI * 2 * (p.vel[1] >= 0 ? 1 : -1) * p.dir;
			p.tuck = Math.min(1, Math.sin(Math.PI * u) * 4);   // fast die ganze Zeit eingerollt
			p.hop = Math.sin(Math.PI * u) * unit * p.cnf.h * 0.06;
			if (p.flipU >= 1.08 || (p.flipU >= 1 && !(g.roll && vertical && speed > unit * 0.15))) {
				p.flipping = false; p.rollAngle = 0; p.tuck = 0; p.hop = 0;
			}
			if (p.flipU >= 1) { p.vel[0] *= 0.8; p.vel[1] *= 0.8; }   // kurz stehen nach der Landung
			p.moving = 0;
		} else {
			p.rollAngle = 0; p.tuck = 0; p.hop = 0;
			p.moving = Math.min(1, speed / (unit * 0.12));
			// Schrittfrequenz: kurze Beine machen schnellere Schritte
			p.phase += speed * dt / (unit * (p.cnf.kind === 'baby' ? 0.12 : p.cnf.h * 0.09));
		}
		p.pos[0] += p.vel[0] * dt;
		p.pos[1] += p.vel[1] * dt;
	});
}

// ---------------------------------------------------------------------------
// Figur zeichnen: kleine, runde Knollen-Figuren
// ---------------------------------------------------------------------------
function eggPts(cx, cy, rx, ry, n, topNarrow) {
	var pts = [];
	for (var i = 0; i < n; i++) {
		var a = i / n * Math.PI * 2;
		var sy = Math.sin(a);
		var w = rx * (sy < 0 ? 1 - topNarrow * -sy : 1);
		pts.push([cx + Math.cos(a) * w, cy + sy * ry]);
	}
	return pts;
}

function personGeometry(p, depthScale) {
	var c = p.cnf;
	if (c.kind === 'baby') return babyGeometry(p, depthScale);
	var s = unit * c.h * depthScale;   // Körpergröße in px
	var kid = c.kind === 'kid';
	var elder = c.kind === 'elder';
	var x = p.pos[0], y = p.pos[1];
	var f = p.dir;
	var swing = Math.sin(p.phase) * 0.6 * p.moving * (elder ? 0.6 : 1);
	var bob = Math.abs(Math.cos(p.phase)) * 0.02 * s * p.moving;

	var tuck = p.tuck || 0;
	var legLen = s * (kid ? 0.17 : 0.2) * (1 - 0.65 * tuck);
	var hipY = y - legLen - bob;
	var rx = s * (elder ? 0.2 : (kid ? 0.17 : 0.18));
	var ry = s * (kid ? 0.2 : 0.24) * (1 - 0.2 * tuck);   // eingerollt: runder
	var headR = s * (kid ? 0.2 : 0.17);
	var lean = elder ? 0.22 : 0;
	// Vorbeugen: je höher, desto weiter nach vorne
	function sx(px, py) { return px + (hipY - py) * lean * f; }

	var bodyCy = hipY - ry * 0.7;
	var bodyTop = bodyCy - ry;
	var headCy = bodyTop - headR * (0.6 - 0.45 * tuck);   // Kopf einziehen
	var headCx = sx(x, headCy) + tuck * headR * 0.35 * f;

	function leg(a, off) {
		var hx = x + off * f;
		var knee = [hx + Math.sin(a) * legLen * 0.5 * f, hipY + Math.cos(a) * legLen * 0.5];
		var bend = Math.max(0, -Math.sin(p.phase + (a > 0 ? 0 : Math.PI))) * 0.6 * p.moving;
		var a2 = a - bend - tuck * 2.0;
		var foot = [knee[0] + Math.sin(a2) * legLen * 0.5 * f, knee[1] + Math.cos(a2) * legLen * 0.5];
		var toe = [foot[0] + s * 0.07 * f, foot[1]];
		return [[hx, hipY - s * 0.02], knee, foot, toe];
	}
	var armLen = s * 0.22;
	var shY = bodyCy - ry * 0.35;
	var shoulder = [sx(x, shY) + rx * 0.2 * f, shY];
	function arm(a) {
		var elbow = [shoulder[0] + Math.sin(a) * armLen * 0.5 * f, shoulder[1] + Math.cos(a) * armLen * 0.5];
		var a2 = a + 0.4;
		var hand = [elbow[0] + Math.sin(a2) * armLen * 0.5 * f, elbow[1] + Math.cos(a2) * armLen * 0.5];
		return [shoulder, elbow, hand];
	}

	var lines = [];   // [punkte, geschlossen]
	lines.push([leg(swing + tuck * 1.4 + (p.poseKick || 0), -s * 0.05), false]);
	lines.push([leg(-swing + tuck * 1.2, s * 0.05), false]);
	var body = eggPts(x, bodyCy, rx, ry, 9, 0.25).map(function (pt) { return [sx(pt[0], pt[1]), pt[1]]; });
	lines.push([body, true]);
	var hair = hairLines(c.hair, p, headCx, headCy, headR, f);
	lines = lines.concat(hair.back);
	lines.push([circlePts(headCx, headCy, headR, 8), true]);
	lines = lines.concat(hair.front);
	var armPts = arm(p.poseArm != null ? p.poseArm : (p.tuck ? 0.2 + p.tuck * 1.6 : 0.2 - swing * 0.9));
	p.hand = armPts[2];
	lines.push([armPts, false]);
	p.headTop = [headCx, headCy - headR * 2.3];
	p.rollCenter = [x, bodyCy];
	p.size = s;
	return lines;
}

// ---------------------------------------------------------------------------
// Verrückte Frisuren. Gibt {back: [...], front: [...]} zurück (back = hinter dem Kopf)
// ---------------------------------------------------------------------------
function hairLines(style, p, hx, hy, R, f) {
	var back = [], front = [];
	var trail = -f * R * (0.25 * p.moving + 0.08 * Math.sin(time * 2 + p.wander));
	var bounce = Math.sin(p.phase * 2) * R * 0.08 * p.moving;
	// Punkt rund um den Kopf: a in Grad, 0 = Blickrichtung, -90 = oben
	function P(a, m, tr) {
		var r = a * Math.PI / 180;
		return [hx + Math.cos(r) * R * m * f + (tr || 0) * trail, hy + Math.sin(r) * R * m + (tr || 0) * bounce];
	}
	var rr = prng(p.id * 977);
	var i, a;
	if (style === 'spikes') {
		var sp = [];
		for (a = -175, i = 0; a <= -5; a += 17, i++) sp.push(P(a, i % 2 ? 1.8 : 0.95, i % 2));
		front.push([sp, false]);
	} else if (style === 'mohawk') {
		var mh = [];
		for (a = -160, i = 0; a <= -20; a += 14, i++) mh.push(P(a, i % 2 ? 2.1 : 1.0, i % 2 ? 1.5 : 0));
		front.push([mh, false]);
	} else if (style === 'afro') {
		var af = [];
		for (i = 0; i < 18; i++) {
			var aa = i / 18 * Math.PI * 2;
			var m = i % 2 ? 1.5 : 1.7;
			af.push([hx - R * 0.15 * f + Math.cos(aa) * R * m + trail * 0.3, hy - R * 0.4 + Math.sin(aa) * R * m * 0.95 + bounce]);
		}
		back.push([af, true]);
	} else if (style === 'beehive') {
		var bh = eggPts(hx - R * 0.15 * f + trail * 0.3, hy - R * 1.45 + bounce, R * 0.8, R * 1.25, 10, 0.3);
		back.push([bh, true]);
		front.push([[[hx - R * 0.5 * f, hy - R * 1.9 + bounce], [hx + R * 0.1 * f, hy - R * 1.4 + bounce], [hx - R * 0.35 * f, hy - R * 1.05 + bounce], [hx + R * 0.2 * f, hy - R * 0.85]], false]);
	} else if (style === 'wild') {
		for (i = 0; i < 8; i++) {
			a = -175 + i * 24 + rr() * 10;
			front.push([[P(a, 0.95), P(a + (rr() - 0.5) * 50, 1.5 + rr() * 0.3, 0.6), P(a + (rr() - 0.5) * 70, 2.0 + rr() * 0.7, 1.2)], false]);
		}
	} else if (style === 'swoosh') {
		for (i = 0; i < 3; i++) {
			var o = i * 0.18;
			front.push([[P(-40 - i * 15, 1.0), P(-100, 1.35 + o, 0.5),
				[hx - f * R * (1.6 + o), hy - R * (0.9 - o) + trail * 0 + bounce],
				[hx - f * R * (2.6 + o) + trail * 2, hy - R * (0.3 - o) + Math.sin(time * 4 + i) * R * 0.15 + bounce]], false]);
		}
	} else if (style === 'pigtails') {
		[-1, 1].forEach(function (sd) {
			var tip = [hx + sd * R * 1.6 + trail, hy - R * 1.3 + bounce * 2];
			front.push([[[hx + sd * R * 0.7, hy - R * 0.7], [hx + sd * R * 1.2, hy - R * 1.2 + bounce], tip], false]);
			front.push([circlePts(tip[0] + sd * R * 0.25, tip[1] - R * 0.2, R * 0.38, 6), true]);
		});
	} else if (style === 'quiff') {
		front.push([[P(-160, 1.0), P(-110, 1.7, 0.4), P(-55, 2.2, 0.8), [hx + f * R * 1.7, hy - R * 1.5 + bounce], [hx + f * R * 1.45, hy - R * 1.0 + bounce], [hx + f * R * 1.15, hy - R * 1.3 + bounce]], false]);
		front.push([[P(-140, 1.0), P(-90, 1.45, 0.4), P(-45, 1.6, 0.6)], false]);
	} else if (style === 'curls') {
		[-165, -125, -85, -45, -10].forEach(function (ca, k) {
			var c = P(ca, 1.15, 0.5);
			back.push([circlePts(c[0], c[1], R * (0.38 + (k % 2) * 0.08), 6), true]);
		});
		var c2 = P(170, 1.1, 1);
		back.push([circlePts(c2[0], c2[1] + R * 0.5, R * 0.36, 6), true]);
	} else if (style === 'sprout') {
		var top = [hx + trail * 1.5, hy - R * 2.1 + bounce * 2];
		front.push([[P(-90, 0.95), [hx + trail * 0.6, hy - R * 1.5], top], false]);
		front.push([circlePts(top[0] + R * 0.3 * f, top[1] - R * 0.15, R * 0.32, 6), true]);
	} else if (style === 'bunTower') {
		[[1.3, 0.48], [2.05, 0.38], [2.65, 0.28], [3.1, 0.18]].forEach(function (b, k) {
			back.push([circlePts(hx + trail * k * 0.7, hy - R * b[0] + bounce * k, R * b[1], 6), true]);
		});
	} else if (style === 'babycurl') {
		front.push([[P(-90, 0.95), P(-100, 1.5, 0.6), P(-60, 1.7, 0.8), P(-40, 1.35, 0.8), P(-75, 1.3, 0.6)], false]);
	} else if (style === 'flame') {
		var fl = [];
		for (i = 0; i < 4; i++) {
			a = -160 + i * 40;
			fl.push(P(a, 0.95));
			var t = P(a + 20, 1.0);
			fl.push([t[0] + trail * 1.5, t[1] - R * (1.4 + 0.5 * Math.sin(time * 6 + i * 1.7)) + bounce]);
		}
		fl.push(P(-5, 0.95));
		front.push([fl, false]);
	}
	// Haar-Flächen in der zweiten Farbe füllen, damit sie sich vom Kopf abheben
	back.concat(front).forEach(function (l) { l[2] = 1; });
	return { back: back, front: front };
}

// krabbelndes Baby, auf allen vieren
function babyGeometry(p, depthScale) {
	var B = unit * 0.3 * depthScale;
	var x = p.pos[0], y = p.pos[1], f = p.dir;
	var m = p.moving;
	var bob = Math.abs(Math.sin(p.phase)) * B * 0.05 * m;
	var bodyC = [x, y - B * 0.62 - bob];
	var lines = [];
	function limb(bx, sw, isLeg) {
		var top = [bx, bodyC[1] + B * 0.15];
		var gx = bx + sw * B * 0.28 * m;
		if (isLeg) {
			// Knie am Boden, Fuß nach hinten
			return [top, [gx, y - B * 0.05], [gx - f * B * 0.35, y - B * 0.12 - Math.max(0, sw) * B * 0.1]];
		}
		var lift = Math.max(0, -sw) * B * 0.12 * m;
		return [top, [gx + f * B * 0.05, y - B * 0.3 - lift], [gx + f * B * 0.12, y - lift]];
	}
	var ph = Math.sin(p.phase);
	lines.push([limb(x - f * B * 0.35, -ph * f, true), false]);
	lines.push([limb(x + f * B * 0.35, ph * f, false), false]);
	lines.push([eggPts(bodyC[0], bodyC[1], B * 0.6, B * 0.36, 9, 0.1), true]);
	lines.push([limb(x - f * B * 0.25, ph * f, true), false]);
	lines.push([limb(x + f * B * 0.45, -ph * f, false), false]);
	var hc = [x + f * B * 0.78, y - B * 0.85 - bob * 1.5];
	var hr = B * 0.38;
	var hair = hairLines(p.cnf.hair, p, hc[0], hc[1], hr, f);
	lines = lines.concat(hair.back);
	lines.push([circlePts(hc[0], hc[1], hr, 8), true]);
	lines = lines.concat(hair.front);
	p.headTop = [hc[0], hc[1] - hr * 1.6];
	p.rollCenter = bodyC;
	p.size = B * 2.2;
	return lines;
}

// ---------------------------------------------------------------------------
// Lustige Sachen: ab und zu bleibt jemand stehen und macht etwas
// ---------------------------------------------------------------------------
var ACTS = {
	sing:     { dur: 4.5, say: ["Lalala ♪", "O sole mio!", "Hört's zu, des is a Hit!", "Mosers san super ♪", "Und jetzt alle!"] },
	karate:   { dur: 3.5, say: ["Hiyaa!", "Schwarzer Gürtel, Baby!", "Achtung, gefährlich!", "Hai! Hai! Hai!"] },
	hut:      { dur: 7,   say: ["I bau ma a Hütten.", "Baugenehmigung? Brauch i ned.", "Fast fertig!", "Tadaa! Mein Haus.", "Wer zieht ein?"] },
	dig:      { dur: 5,   say: ["I grab nach Gold.", "Gleich bin i in Australien.", "Da muss was sein!", "A Loch. Für nix."] },
	flame:    { dur: 3.8, say: ["FEUER!", "Wer will Grillwürstel?", "I hab alles im Griff!", "Huch, heiß!"] },
	jump:     { dur: 2.4, say: ["Hopp!", "Schaut's wie hoch!", "Boing boing!"] },
	juggle:   { dur: 4.5, say: ["Schaut's her!", "Drei Bälle, null Plan.", "Ganz easy.", "Ups... na, passt."] },
	handstand:{ dur: 3.5, say: ["Die Welt steht Kopf!", "Mir wird schwindlig.", "Ta-daa!"] },
	sleep:    { dur: 5.5, say: ["Nur kurz die Augen zu...", "Zzz... Moser...", "Ned stören!", "Schnarch."] },
	dance:    { dur: 4.5, say: ["Disco!", "Shake it!", "Der Moser-Move!", "Tanz mit!"] }
};
var babySay = ["dada!", "gaga!", "WAAAH", "brrrr!"];
var reactions = ["WTF?!", "WTF!", "Was macht der?!", "Moser. WTF", "Typisch Moser.", "Echt jetzt?!", "W.T.F.", "Ohne Worte. WTF.", "WTF²", "Bitte wos?!"];
var nextAct = 3;

function say(p, text) {
	bubbles = bubbles.filter(function (b) { return b.person !== p; });
	bubbles.push({ person: p, text: text, age: 0, life: 1.6, seed: Math.floor(rand(1, 1e6)), color: pick(inkColors) });
}

function startActivity() {
	var free = people.filter(function (q) { return !q.hidden && !q.act && !q.flipping && !q.fall && !q.emerge; });
	if (!free.length || people.filter(function (q) { return q.act; }).length >= 3) return;
	var p = pick(free);
	var types = p.cnf.kind === 'baby' ? ['sleep', 'jump', 'dance'] : Object.keys(ACTS);
	var type = pick(types);
	p.act = { type: type, t: 0, dur: ACTS[type].dur, seed: Math.floor(rand(1, 1e6)) };
	p.vel = [0, 0];
	p.group.wait = Math.max(p.group.wait, p.act.dur + 0.3);
	p.act.lines = p.cnf.kind === 'baby' ? babySay.slice() : ACTS[type].say.slice().sort(function () { return Math.random() - 0.5; });
	p.act.sayIdx = 0; p.act.nextSay = 0; p.act.nextReact = 0.6;
}

// setzt die Pose der Figur, solange sie beschäftigt ist
function updateActivity(p, dt) {
	var a = p.act, t = (a.t += dt), u = t / a.dur;
	var ramp = Math.min(1, t / 0.4, (a.dur - t) / 0.4);
	// selber ordentlich kommentieren
	if (t >= a.nextSay && t < a.dur - 0.6) {
		say(p, a.lines[a.sayIdx++ % a.lines.length]);
		a.nextSay = t + rand(1.4, 1.9);
	}
	// die Umstehenden: je mehr in der Nähe, desto mehr WTF
	if (t >= a.nextReact) {
		var near = people.filter(function (q) {
			return q !== p && !q.hidden && !q.act && !q.fall && Math.hypot(q.pos[0] - p.pos[0], (q.pos[1] - p.pos[1]) * 2) < unit * 4;
		});
		if (near.length) {
			var quiet = near.filter(function (n) { return !bubbles.some(function (b) { return b.person === n; }); });
			if (quiet.length) {
				var q = pick(quiet);
				q.dir = p.pos[0] > q.pos[0] ? 1 : -1;
				bubbles.push({ person: q, text: pick(reactions), age: 0, life: rand(1.2, 1.8), scale: 1 + Math.min(0.3, near.length * 0.05), seed: Math.floor(rand(1, 1e6)), color: pick(inkColors) });
			}
		}
		a.nextReact = t + Math.max(0.35, 1.8 / Math.max(1, near.length));
	}
	p.moving = 0; p.tuck = 0; p.hop = 0; p.rollAngle = 0; p.poseArm = null; p.poseKick = 0;
	switch (a.type) {
	case 'sing':
		p.rollAngle = Math.sin(t * 4) * 0.12;
		p.poseArm = 2.3 + Math.sin(t * 6) * 0.25;
		break;
	case 'karate':
		var c = (t % 0.7) / 0.7, k = Math.floor(t / 0.7) % 2;
		if (k === 0) p.poseArm = 0.3 + 1.3 * Math.sin(Math.PI * c);
		else { p.poseKick = 1.5 * Math.sin(Math.PI * c); p.poseArm = 0.9; }
		break;
	case 'hut':
		p.poseArm = t < a.dur - 1.5 ? 1.0 + Math.abs(Math.sin(t * 9)) * 0.9 : 2.4;
		break;
	case 'dig':
		p.poseArm = 0.7 + Math.sin(t * 7) * 0.45;
		break;
	case 'flame':
		p.poseArm = 1.45 + Math.sin(t * 30) * 0.03;
		break;
	case 'jump':
		var cj = (t % 0.8) / 0.8;
		p.hop = Math.sin(Math.PI * cj) * unit * 0.5;
		p.tuck = Math.sin(Math.PI * cj) * 0.5;
		p.poseArm = 2.7;
		break;
	case 'juggle':
		p.poseArm = 1.2 + Math.sin(t * 13) * 0.3;
		break;
	case 'handstand':
		p.rollAngle = Math.PI * ramp * p.dir;
		p.hop = unit * p.cnf.h * 0.22 * ramp;
		p.poseKick = Math.sin(t * 6) * 0.4 * ramp;
		p.poseArm = 2.9;
		break;
	case 'sleep':
		p.rollAngle = -Math.PI / 2 * p.dir * ramp;
		p.hop = -unit * p.cnf.h * 0.2 * ramp;
		break;
	case 'dance':
		if (Math.floor(t / 0.45) !== Math.floor((t - dt) / 0.45)) p.dir = -p.dir;
		p.hop = Math.abs(Math.sin(t * 7)) * unit * 0.08;
		p.rollAngle = Math.sin(t * 7) * 0.2;
		p.poseArm = 2.6 * Math.abs(Math.sin(t * 3.5));
		p.poseKick = Math.max(0, Math.sin(t * 7)) * 0.6;
		break;
	}
	if (t >= a.dur) { p.act = null; p.rollAngle = 0; p.hop = 0; p.tuck = 0; p.poseArm = null; p.poseKick = 0; }
}

// Kritzel-Strich für Requisiten
function prop(pts, closed, color, fill, r) {
	ctx.strokeStyle = color;
	ctx.lineWidth = 2;
	strokeSmooth(jitter(pts, r, Math.max(0.8, unit * 0.012)), closed, fill || null);
}

// Requisiten hinter der Figur (Hütte, Loch)
function drawActivityBack(p) {
	var a = p.act;
	if (!a) return;
	var r = prng(a.seed + boilTick);
	var s = p.size, x = p.pos[0], y = p.pos[1], f = p.dir, t = a.t;
	if (a.type === 'hut') {
		var hx = x + f * s * 0.85, w = s * 0.42, h = s * 0.5;
		var segs = [
			[[hx - w, y], [hx + w, y]],
			[[hx - w, y], [hx - w, y - h]],
			[[hx + w, y], [hx + w, y - h]],
			[[hx - w * 1.2, y - h], [hx, y - h * 1.75]],
			[[hx, y - h * 1.75], [hx + w * 1.2, y - h]],
			[[hx - w * 1.2, y - h], [hx + w * 1.2, y - h]],
			[[hx - w * 0.25, y], [hx - w * 0.25, y - h * 0.6], [hx + w * 0.25, y - h * 0.6], [hx + w * 0.25, y]]
		];
		var prog = Math.min(1, t / (a.dur - 1.5)) * segs.length;
		var fade = Math.min(1, (a.dur - t) / 0.5);
		ctx.globalAlpha = fade;
		if (prog >= segs.length) {
			prop([[hx - w, y], [hx - w, y - h], [hx - w * 1.2, y - h], [hx, y - h * 1.75], [hx + w * 1.2, y - h], [hx + w, y - h], [hx + w, y]], true, p.colors[0], p.colors[1], r);
		}
		for (var i = 0; i < segs.length && i < prog; i++) {
			var sg = segs[i].map(function (q) { return q.slice(); });
			var part = Math.min(1, prog - i);
			if (part < 1) { var L = sg.length - 1, A = sg[L - 1]; sg[L] = [A[0] + (sg[L][0] - A[0]) * part, A[1] + (sg[L][1] - A[1]) * part]; }
			prop(sg, false, p.colors[i % 2], null, r);
		}
		ctx.globalAlpha = 1;
	} else if (a.type === 'dig') {
		var gx = x + f * s * 0.5, rx = s * 0.32 * Math.min(1, t / (a.dur * 0.7));
		var fade2 = Math.min(1, (a.dur - t) / 0.5);
		ctx.globalAlpha = fade2;
		if (rx > 1) prop(circlePts(gx, y, rx, 10).map(function (q) { return [q[0], y + (q[1] - y) * 0.35]; }), true, strongInk, 'rgba(0,0,0,0.7)', r);
		// Erdbrocken fliegen nach hinten
		for (var k = 0; k < 6; k++) {
			var age = (t * 1.6 + k / 6) % 1;
			var dx = -f * s * (0.2 + age * 0.9), dy = -Math.sin(Math.PI * age) * s * 0.6;
			prop(circlePts(gx + dx, y - s * 0.05 + dy, s * 0.035, 5), true, p.colors[1], p.colors[1], r);
		}
		ctx.globalAlpha = 1;
	}
}

// Requisiten vor der Figur
function drawActivityFront(p) {
	var a = p.act;
	if (!a || !p.hand) return;
	var r = prng(a.seed * 3 + boilTick);
	var s = p.size, x = p.pos[0], y = p.pos[1], f = p.dir, t = a.t, hd = p.hand;
	var i, k;
	if (a.type === 'sing') {
		for (k = 0; k <= Math.floor(t / 0.45); k++) {
			var age = t - k * 0.45;
			if (age > 2.2) continue;
			ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
			var nx = p.headTop[0] + f * s * 0.25 + Math.sin(age * 3 + k) * s * 0.15, ny = p.headTop[1] + s * 0.2 - age * s * 0.45;
			var nr = s * 0.045;
			prop(circlePts(nx, ny, nr, 6), true, p.colors[k % 2], p.colors[k % 2], r);
			prop([[nx + nr, ny], [nx + nr, ny - s * 0.16], [nx + nr + s * 0.07, ny - s * 0.11]], false, p.colors[k % 2], null, r);
		}
		ctx.globalAlpha = 1;
	} else if (a.type === 'dig') {
		var gx = x + f * s * 0.5;
		var tip = [gx - f * s * 0.05, y - s * 0.02 - Math.max(0, Math.sin(t * 7)) * s * 0.15];
		prop([hd, tip], false, p.colors[1], null, r);
		prop([[tip[0] - s * 0.06, tip[1]], [tip[0] - s * 0.05, tip[1] + s * 0.1], [tip[0] + s * 0.05, tip[1] + s * 0.1], [tip[0] + s * 0.06, tip[1]]], true, p.colors[1], p.colors[1], r);
	} else if (a.type === 'flame') {
		var noz = [hd[0] + f * s * 0.3, hd[1] - s * 0.02];
		prop([[hd[0] - f * s * 0.08, hd[1] - s * 0.05], [hd[0] - f * s * 0.08, hd[1] + s * 0.06], noz], true, p.colors[1], p.colors[0], r);
		if (t > 0.4 && t < a.dur - 0.3) {
			for (i = 0; i < 5; i++) {
				var L = s * (0.9 + 0.35 * Math.sin(t * 17 + i * 1.3)) * (1 - i * 0.12);
				var spread = s * (0.12 - i * 0.015);
				var pts = [noz];
				for (k = 1; k <= 5; k++) pts.push([noz[0] + f * L * k / 5, noz[1] - spread * Math.sin(Math.PI * k / 5) + Math.sin(t * 25 + k + i) * s * 0.03]);
				for (k = 4; k >= 1; k--) pts.push([noz[0] + f * L * k / 5 * 0.95, noz[1] + spread * Math.sin(Math.PI * k / 5) + Math.sin(t * 23 + k * 2 + i) * s * 0.03]);
				var col = inkColors[(i + p.id) % inkColors.length];
				prop(pts, true, col, col, r);
			}
		}
	} else if (a.type === 'juggle') {
		var js = Math.max(s, unit * 0.8);
		var jx = hd[0] + f * js * 0.08, jy = hd[1] - js * 0.05;
		for (i = 0; i < 3; i++) {
			var ph = t * 1.6 + i / 3;
			var bx = jx + Math.cos(ph * Math.PI * 2) * js * 0.22, by = jy - Math.abs(Math.sin(ph * Math.PI * 2)) * js * 0.55;
			prop(circlePts(bx, by, js * 0.055, 6), true, inkColors[i % inkColors.length], inkColors[i % inkColors.length], r);
		}
	} else if (a.type === 'sleep') {
		for (k = 0; k <= Math.floor(t / 0.8); k++) {
			var za = t - k * 0.8;
			if (za > 2.4 || t < 0.6) continue;
			ctx.globalAlpha = Math.max(0, 1 - za / 2.4);
			var zs = s * (0.06 + za * 0.04), zx = x - f * s * 0.35 + za * s * 0.12, zy = y - s * 0.35 - za * s * 0.3;
			prop([[zx - zs, zy - zs], [zx + zs, zy - zs], [zx - zs, zy + zs], [zx + zs, zy + zs]], false, p.colors[1], null, r);
		}
		ctx.globalAlpha = 1;
	}
}

var boilTick = 0;

function drawPerson(p) {
	if (p.hidden) return;
	var b = bounds();
	var depth = 0.8 + 0.35 * Math.max(0, Math.min(1, (p.pos[1] - b.y0) / (b.y1 - b.y0)));
	var lines = personGeometry(p, depth);
	var amt = Math.max(0.8, p.size * 0.012);
	drawActivityBack(p);
	var rotating = Math.abs(p.rollAngle || 0) > 0.001 || (p.hop || 0) > 0.01 || p.fall || p.emerge;
	if (rotating) {
		var c = p.rollCenter;
		ctx.save();
		var sc = p.fall ? 1 - p.fall : (p.emerge ? Math.min(1, 0.3 + p.emerge * 1.5) : 1);
		if (sc !== 1) { ctx.translate(p.pos[0], p.pos[1]); ctx.scale(sc, sc); ctx.translate(-p.pos[0], -p.pos[1]); }
		ctx.translate(c[0], c[1] - (p.hop || 0));
		ctx.rotate(p.rollAngle || 0);
		ctx.translate(-c[0], -c[1]);
	}
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	for (var run = 0; run < 2; run++) {
		var r = prng(p.id * 7919 + boilTick * 31 + run * 104729);
		ctx.strokeStyle = p.colors[run];
		ctx.lineWidth = 2;
		for (var i = 0; i < lines.length; i++) {
			strokeSmooth(jitter(lines[i][0], r, amt), lines[i][1], FILLED && run === 0 ? p.colors[lines[i][2] || 0] : null);
		}
	}
	if (rotating) ctx.restore();
	drawActivityFront(p);
}

// ---------------------------------------------------------------------------
// Sprechblasen
// ---------------------------------------------------------------------------
var fontStack = '"Chalkboard SE", "Segoe Print", "Bradley Hand", "Comic Sans MS", "Marker Felt", cursive';

function shout(p, forced) {
	if (bubbles.some(function (b) { return b.person === p; })) return;
	var baby = p.cnf.kind === 'baby';
	bubbles.push({
		person: p,
		baby: baby,
		text: baby ? pick(babyShouts) : pick(shouts),
		age: 0,
		life: rand(1.6, 2.6),
		seed: Math.floor(rand(1, 1e6)),
		color: pick(inkColors)
	});
}

// ---------------------------------------------------------------------------
// Sprechblasen an freie Stellen legen
// ---------------------------------------------------------------------------
function bubbleMetrics(bub) {
	var fs = Math.max(14, unit * (bub.baby ? 0.2 : 0.26) * (bub.scale || 1));
	ctx.font = 'bold ' + fs + 'px ' + fontStack;
	var tw = ctx.measureText(bub.text).width;
	return { fs: fs, bw: tw + fs * 1.1, bh: fs * 1.9 };
}

function bubbleAnchor(bub) {
	if (!bub.person) return bub.pos;
	var p = bub.person;
	return [p.headTop[0], p.headTop[1] - p.size * 0.04];
}

function overlap(a, b) {
	var w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
	var h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
	return w > 0 && h > 0 ? w * h : 0;
}

// Flächen, die frei bleiben sollen: Figuren, und bei Aktionen die ganze "Bühne"
function obstacles() {
	var obs = [];
	people.forEach(function (q) {
		if (q.hidden || !q.size) return;
		var s = q.size, x = q.pos[0], y = q.pos[1] - (q.hop || 0);
		obs.push([x - s * 0.45, y - s * 1.25, s * 0.9, s * 1.25]);
		if (q.act) {
			var x0 = Math.min(x - s * 0.5, x + q.dir * s * 1.5), x1 = Math.max(x + s * 0.5, x + q.dir * s * 1.5);
			obs.push([x0, y - s * 1.8, x1 - x0, s * 1.8]);
		}
	});
	if (hole) obs.push([hole.x - hole.r, hole.y - hole.r * 0.4, hole.r * 2, hole.r * 0.8]);
	return obs;
}

var CAND_ANG = [-90, -60, -120, -35, -145, -10, -170, 10, 170];
var CAND_DIST = [1.0, 1.6, 2.3, 3.1];

function layoutBubbles(dt) {
	var obs = obstacles();
	var placed = [];
	var list = bubbles.filter(function (b) { return b.person; });
	// zuerst die Kommentare der Aktiven, dann die älteren Blasen (die behalten ihren Platz)
	list.sort(function (a, b) { return ((b.person.act ? 1 : 0) - (a.person.act ? 1 : 0)) || (b.age - a.age); });
	list.forEach(function (bub) {
		var m = bubbleMetrics(bub), an = bubbleAnchor(bub);
		var best = null;
		function score(cx, cy, d) {
			var rect = [cx - m.bw / 2, cy - m.bh / 2, m.bw, m.bh], area = m.bw * m.bh, sc = 0;
			obs.forEach(function (o) { sc += overlap(rect, o) / area * 8; });
			placed.forEach(function (o) { sc += overlap(rect, o) / area * 14; });
			var off = Math.max(0, 6 - rect[0]) + Math.max(0, rect[0] + rect[2] - W + 6) + Math.max(0, 6 - rect[1]) + Math.max(0, rect[1] + rect[3] - H + 6);
			sc += off / unit * 6;
			sc += d * 0.35;
			if (bub.target) sc += Math.hypot(cx - bub.target[0], cy - bub.target[1]) / unit * 0.6;
			return { sc: sc, c: [cx, cy], rect: rect };
		}
		CAND_DIST.forEach(function (d) {
			CAND_ANG.forEach(function (a) {
				var rad = a * Math.PI / 180;
				var cx = an[0] + Math.cos(rad) * (d * unit * 0.55 + m.bw * 0.5 * Math.abs(Math.cos(rad)));
				var cy = an[1] + Math.sin(rad) * (d * unit * 0.45 + m.bh * 0.5) - m.bh * 0.1;
				var r = score(cx, cy, d);
				if (!best || r.sc < best.sc) best = r;
			});
		});
		if (bub.target) {
			// nur umziehen, wenn der neue Platz deutlich besser ist
			var cur = score(bub.target[0], bub.target[1], 0.6);
			if (cur.sc <= best.sc + 0.4) best = cur;
		}
		bub.target = best.c;
		if (!bub.cur) bub.cur = best.c.slice();
		var k = Math.min(1, dt * 8);
		bub.cur = [bub.cur[0] + (best.c[0] - bub.cur[0]) * k, bub.cur[1] + (best.c[1] - bub.cur[1]) * k];
		placed.push(best.rect);
	});
}

function drawBubble(bub) {
	var m = bubbleMetrics(bub), an = bubbleAnchor(bub);
	var pop = Math.min(1, bub.age / 0.15);
	var fade = Math.min(1, (bub.life - bub.age) / 0.3);
	var sc = 0.6 + 0.4 * pop;
	var fs = m.fs * sc, bw = m.bw * sc, bh = m.bh * sc;
	var c = bub.cur || [an[0] + (bub.side || 1) * bw * 0.3, an[1] - bh * 1.1];
	var bx = c[0] - bw / 2, by = c[1] - bh / 2;
	var col2 = bub.person ? bub.person.colors[0] : bub.color;

	ctx.globalAlpha = fade;
	var r = prng(bub.seed + Math.floor(bub.age * 10));
	var rad = Math.min(bh / 2, fs * 0.6);
	var outline = [
		[bx + rad, by], [bx + bw / 2, by - 1], [bx + bw - rad, by], [bx + bw, by + bh / 2],
		[bx + bw - rad, by + bh], [bx + bw / 2, by + bh + 1], [bx + rad, by + bh], [bx, by + bh / 2]
	];
	// Zipfel von der Blase zur Person
	var vx = an[0] - c[0], vy = an[1] - c[1], vl = Math.hypot(vx, vy) || 1;
	vx /= vl; vy /= vl;
	var tEdge = Math.min((bw / 2) / Math.max(Math.abs(vx), 1e-3), (bh / 2) / Math.max(Math.abs(vy), 1e-3));
	var wdt = Math.min(fs * 0.35, bw * 0.2);
	var base = [c[0] + vx * tEdge * 0.8, c[1] + vy * tEdge * 0.8];
	var tail = [[base[0] - vy * wdt, base[1] + vx * wdt], an, [base[0] + vy * wdt, base[1] - vx * wdt]];
	var showTail = vl > tEdge + 4;
	ctx.lineWidth = 2;
	if (showTail) {
		ctx.strokeStyle = strongInk;
		strokePoly(tail, bgColor);
	}
	ctx.strokeStyle = strongInk;
	strokeSmooth(jitter(outline, r, 2), true, bgColor);
	ctx.strokeStyle = col2;
	strokeSmooth(jitter(outline, r, 2), true);
	if (showTail) {
		// Ansatz des Zipfels übermalen, damit er mit der Blase verschmilzt
		var inner = [c[0] + vx * tEdge * 0.6, c[1] + vy * tEdge * 0.6];
		var b2 = [c[0] + vx * (tEdge + 3), c[1] + vy * (tEdge + 3)];
		ctx.fillStyle = bgColor;
		ctx.beginPath();
		ctx.moveTo(inner[0] - vy * wdt * 0.8, inner[1] + vx * wdt * 0.8);
		ctx.lineTo(b2[0] - vy * wdt * 0.6, b2[1] + vx * wdt * 0.6);
		ctx.lineTo(b2[0] + vy * wdt * 0.6, b2[1] - vx * wdt * 0.6);
		ctx.lineTo(inner[0] + vy * wdt * 0.8, inner[1] - vx * wdt * 0.8);
		ctx.closePath();
		ctx.fill();
	}
	ctx.font = 'bold ' + fs + 'px ' + fontStack;
	ctx.fillStyle = strongInk;
	ctx.textBaseline = 'middle';
	ctx.save();
	ctx.translate(c[0], c[1]);
	ctx.rotate((r() - 0.5) * 0.1);
	ctx.textAlign = 'center';
	ctx.fillText(bub.text, 0, 0);
	ctx.restore();
	ctx.globalAlpha = 1;
}

function strokePoly(pts, fill) {
	ctx.beginPath();
	ctx.moveTo(pts[0][0], pts[0][1]);
	for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
	ctx.closePath();
	if (fill) { ctx.fillStyle = fill; ctx.fill(); }
	ctx.stroke();
}

// ---------------------------------------------------------------------------
// Das Loch: Klick -> Loch geht auf, alle fallen hinein, Loch geht zu,
// nur noch WTF-Sprechblasen. Nächster Klick -> neues Loch, alle kommen raus.
// ---------------------------------------------------------------------------
var scene = 'out';          // out | sucking | gone | emerging
var hole = null;            // { x, y, r, open }
var nextStorm = 0, emergeIdx = 0, nextEmerge = 0;

function holeMax() { return unit * 0.75; }

function openHole(x, y) {
	hole = { x: x, y: y, r: 0, open: true, seed: Math.floor(rand(1, 1e6)) };
}

function updateHole(dt) {
	if (!hole) return;
	var target = hole.open ? holeMax() : 0;
	hole.r += (target - hole.r) * Math.min(1, dt * (hole.open ? 5 : 4));
	if (!hole.open && hole.r < 1) {
		hole = null;
		if (scene === 'sucking') { scene = 'gone'; nextStorm = time; }
		else if (scene === 'emerging') scene = 'out';
	}
}

function updateScene(dt) {
	if (scene === 'sucking' && hole && hole.open) {
		if (people.every(function (p) { return p.hidden; })) hole.open = false;
	}
	if (scene === 'gone' && time > nextStorm) {
		// nur noch WTF
		var b = { x0: 10, x1: W - 10, y0: 70, y1: H - 10 };
		bubbles.push({
			person: null,
			pos: [rand(b.x0, b.x1), rand(b.y0 + unit * 0.6, b.y1)],
			side: Math.random() < 0.5 ? -1 : 1,
			text: Math.random() < 0.6 ? pick(["WTF!", "WTF?!", "WTF", "wtf"]) : pick(shouts),
			scale: rand(0.7, 1.8),
			age: 0,
			life: rand(1.5, 3.5),
			seed: Math.floor(rand(1, 1e6)),
			color: pick(inkColors)
		});
		nextStorm = time + rand(0.03, 0.1);
	}
	if (scene === 'emerging' && hole && hole.r > holeMax() * 0.8) {
		if (emergeIdx < people.length && time > nextEmerge) {
			var p = people[emergeIdx++];
			p.hidden = false; p.fall = 0;
			p.emerge = 0.001;
			p.pos = [hole.x, hole.y];
			// Sprung Richtung eigener Gruppe
			var gx = p.group.pos[0] + p.slot[0] * unit, gy = p.group.pos[1] + p.slot[1] * unit;
			p.vel = [(gx - hole.x) * 3, (gy - hole.y) * 3];
			p.dir = gx >= hole.x ? 1 : -1;
			nextEmerge = time + rand(0.12, 0.3);
		}
		if (emergeIdx >= people.length && people.every(function (p) { return !p.emerge; })) {
			hole.open = false;
			groups.forEach(function (g) { g.target = nextTarget(g.pos); g.wait = rand(0, 1.5); });
		}
	}
}

canvas.addEventListener('pointerdown', function (e) {
	var rect = canvas.getBoundingClientRect();
	var mx = e.clientX - rect.left, my = e.clientY - rect.top;
	if (scene === 'out') {
		scene = 'sucking';
		openHole(mx, my);
		groups.forEach(function (g) { g.wait = 0; });
	} else if (scene === 'gone') {
		scene = 'emerging';
		openHole(mx, my);
		emergeIdx = 0; nextEmerge = time + 0.4;
		// Gruppen sammeln sich rund ums neue Loch
		groups.forEach(function (g) {
			var b = bounds();
			g.pos = [Math.max(b.x0, Math.min(b.x1, mx + rand(-3.5, 3.5) * unit)), Math.max(b.y0, Math.min(b.y1, my + rand(-1.5, 1.5) * unit))];
			g.target = g.pos.slice();
			g.wait = 99; g.roll = false;
		});
	}
});

function drawHole() {
	if (!hole || hole.r < 0.5) return;
	var r = prng(hole.seed + boilTick);
	var pts = [];
	for (var i = 0; i < 14; i++) {
		var a = i / 14 * Math.PI * 2;
		pts.push([hole.x + Math.cos(a) * hole.r * (0.9 + r() * 0.2), hole.y + Math.sin(a) * hole.r * 0.38 * (0.9 + r() * 0.2)]);
	}
	ctx.lineWidth = 2;
	ctx.strokeStyle = strongInk;
	strokeSmooth(pts, true, 'rgba(0,0,0,0.75)');
	ctx.strokeStyle = inkColors[0];
	strokeSmooth(jitter(pts, r, 2), true);
}

// ---------------------------------------------------------------------------
// Größe & Loop
// ---------------------------------------------------------------------------
function resize() {
	var dpr = window.devicePixelRatio || 1;
	var oldW = W, oldH = H;
	W = canvas.clientWidth; H = canvas.clientHeight;
	canvas.width = Math.round(W * dpr);
	canvas.height = Math.round(H * dpr);
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	unit = Math.max(45, Math.min(110, Math.min(W, H) * 0.13));
	buildLogo();
	if (!people.length) {
		buildPeople();
	} else if (oldW && oldH) {
		var sx = W / oldW, sy = H / oldH;
		groups.forEach(function (g) {
			g.pos = [g.pos[0] * sx, g.pos[1] * sy];
			g.target = nextTarget(g.pos);
		});
		people.forEach(function (p) { p.pos = [p.pos[0] * sx, p.pos[1] * sy]; });
	}
}
window.addEventListener('resize', resize);
resize();

var last = performance.now();
var time = 0;
function frame(now) {
	var dt = Math.min(0.05, (now - last) / 1000);
	last = now;
	time += dt;
	boilTick = Math.floor(time * 8);   // Linien "zittern" 8x pro Sekunde

	if (scene === 'out') updateGroups(dt);
	updatePeople(dt, time);
	updateHole(dt);
	updateScene(dt);

	if (scene === 'out' && time > nextAct) { startActivity(); nextAct = time + rand(1.5, 4); }
	var visible = people.filter(function (p) { return !p.hidden && !p.fall; });
	if (time > nextShout && visible.length && scene !== 'gone') {
		shout(pick(visible));
		nextShout = time + (scene === 'sucking' ? rand(0.2, 0.5) : rand(1.5, 4.5));
	}
	bubbles.forEach(function (b) { b.age += dt; });
	bubbles = bubbles.filter(function (b) { return b.age < b.life; });

	ctx.clearRect(0, 0, W, H);
	drawLogo();
	drawHole();
	people.slice().sort(function (a, b) { return a.pos[1] - b.pos[1]; }).forEach(drawPerson);
	layoutBubbles(dt);
	// wer gerade etwas macht, dessen Kommentar liegt obenauf
	bubbles.filter(function (b) { return !(b.person && b.person.act); }).forEach(drawBubble);
	bubbles.filter(function (b) { return b.person && b.person.act; }).forEach(drawBubble);

	requestAnimationFrame(frame);
}
nextShout = rand(1, 2.5);
requestAnimationFrame(frame);

})();
