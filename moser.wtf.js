(function () {
"use strict";

// ---------------------------------------------------------------------------
// Farben: wie bisher eine zufällige Palette, Hintergrund zufällig daraus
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
var bgIndex = Math.floor(Math.random() * palette.length);
var bgColor = '#' + palette[bgIndex];
var inkColors = palette.filter(function (c, i) { return i !== bgIndex; }).map(function (c) { return '#' + c; });
document.body.style.backgroundColor = bgColor;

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
function strokeSmooth(pts, closed) {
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
var charCnf = { runs: 5, repaintChar: 4, randomness: 2, charWidth: 10, charHeight: 10, charSpace: 5 };
var logoStrokes = [];

function buildLogo() {
	logoStrokes = [];
	var totalUnits = string.length * (charCnf.charWidth + charCnf.charSpace) - charCnf.charSpace;
	var scale = W * 0.6 / totalUnits;
	var ox = (W - totalUnits * scale) / 2;
	var oy = (H - charCnf.charHeight * scale) / 2;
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
				logoStrokes.push({ pts: pts, color: '#' + palette[run % palette.length] });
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
// h = Körpergröße relativ zu einem Erwachsenen, hair = Frisur-Strich
// ---------------------------------------------------------------------------
var families = [
	{ members: [
		{ h: 0.98, kind: 'elder', cane: true },
		{ h: 0.92, kind: 'elder', hair: 'bun' }
	], speed: 0.45 },
	{ members: [
		{ h: 1.02, kind: 'adult' },
		{ h: 0.95, kind: 'adult', hair: 'long' },
		{ h: 0.96, kind: 'adult', hair: 'long' },
		{ h: 0.68, kind: 'kid', hair: 'pigtails' },
		{ h: 0.60, kind: 'kid', hair: 'pigtails' }
	], speed: 0.8 },
	{ members: [
		{ h: 1.0, kind: 'adult', stroller: true },
		{ h: 0.94, kind: 'adult', hair: 'long' }
	], speed: 0.65 },
	{ members: [
		{ h: 1.03, kind: 'adult' },
		{ h: 0.95, kind: 'adult', hair: 'long' }
	], speed: 0.9 }
];

var shouts = ["WTF!", "Moser. WTF", "WTF?!", "MOSER!", "wtf…", "Moser. WTF!", "W.T.F.", "Typisch Moser."];
var babyShouts = ["wtf", "dada!", "WAAAH"];

var people = [];
var groups = [];
var bubbles = [];
var nextShout = 0;

function bounds() {
	var m = unit * 0.9;
	return { x0: m, x1: W - m, y0: unit * 1.3, y1: H - unit * 0.15 };
}

function randomTarget() {
	var b = bounds();
	return [rand(b.x0, b.x1), rand(b.y0, b.y1)];
}

function buildPeople() {
	people = []; groups = [];
	var id = 1;
	families.forEach(function (fam, fi) {
		var start = randomTarget();
		var g = { pos: start.slice(), target: randomTarget(), wait: rand(0, 2), speed: fam.speed, members: [] };
		var n = fam.members.length;
		fam.members.forEach(function (m, mi) {
			var p = {
				id: id++,
				cnf: m,
				group: g,
				slot: [(mi - (n - 1) / 2) * 0.55 + rand(-0.1, 0.1), rand(-0.25, 0.25)],
				pos: [start[0] + (mi - (n - 1) / 2) * unit * 0.5, start[1] + rand(-10, 10)],
				phase: rand(0, Math.PI * 2),
				dir: Math.random() < 0.5 ? -1 : 1,
				moving: 0,
				wander: rand(0, 100),
				colors: [inkColors[(fi * 2 + mi) % inkColors.length], inkColors[(fi * 2 + mi + 1) % inkColors.length]]
			};
			if (m.kind === 'kid') p.slot[1] += 0.2;
			people.push(p);
			g.members.push(p);
		});
		groups.push(g);
	});
}

function updateGroups(dt) {
	groups.forEach(function (g) {
		if (g.wait > 0) { g.wait -= dt; g.moving = false; return; }
		var dx = g.target[0] - g.pos[0], dy = g.target[1] - g.pos[1];
		var d = Math.hypot(dx, dy);
		var step = g.speed * unit * dt;
		if (d < step) {
			g.pos = g.target;
			g.target = randomTarget();
			g.wait = Math.random() < 0.6 ? rand(0.5, 4) : 0;
		} else {
			g.pos = [g.pos[0] + dx / d * step, g.pos[1] + dy / d * step * 0.6];
		}
		g.moving = true;
	});
}

function updatePeople(dt, t) {
	people.forEach(function (p) {
		var g = p.group;
		// lose Formation, jede Person schlendert ein bisschen eigen
		var wob = p.cnf.kind === 'kid' ? 0.35 : 0.12;
		var tx = g.pos[0] + p.slot[0] * unit + Math.sin(t * 0.7 + p.wander) * wob * unit;
		var ty = g.pos[1] + p.slot[1] * unit * 0.6 + Math.cos(t * 0.5 + p.wander) * wob * unit * 0.3;
		var dx = tx - p.pos[0], dy = ty - p.pos[1];
		var d = Math.hypot(dx, dy);
		var maxStep = g.speed * unit * dt * (p.cnf.kind === 'kid' ? 2.2 : 1.6);
		var step = Math.min(d, maxStep, d * dt * 3);
		if (d > 0.01) {
			p.pos[0] += dx / d * step;
			p.pos[1] += dy / d * step;
		}
		var speed = step / Math.max(dt, 0.001);
		p.moving = Math.min(1, speed / (unit * 0.15));
		if (Math.abs(dx) > unit * 0.05) p.dir = dx > 0 ? 1 : -1;
		// Schrittfrequenz: kurze Beine machen schnellere Schritte
		p.phase += step / (unit * p.cnf.h * 0.16);
	});
}

// ---------------------------------------------------------------------------
// Figur zeichnen
// ---------------------------------------------------------------------------
function personGeometry(p, depthScale) {
	var c = p.cnf;
	var s = unit * c.h * depthScale;   // Körpergröße in px
	var kid = c.kind === 'kid';
	var elder = c.kind === 'elder';
	var x = p.pos[0], y = p.pos[1];
	var f = p.dir;
	var swing = Math.sin(p.phase) * 0.5 * p.moving * (elder ? 0.6 : 1);
	var bob = Math.abs(Math.cos(p.phase)) * 0.025 * s * p.moving;

	var legLen = s * (kid ? 0.40 : 0.45);
	var headR = s * (kid ? 0.13 : 0.1);
	var hip = [x, y - legLen - bob];
	var lean = elder ? 0.18 : (c.stroller ? 0.1 : 0);
	var torsoLen = s - legLen - headR * 2 - s * 0.03;
	var neck = [hip[0] + Math.sin(lean) * torsoLen * f, hip[1] - Math.cos(lean) * torsoLen];
	var head = [neck[0] + Math.sin(lean) * headR * f, neck[1] - headR * 1.05];
	var shoulder = [hip[0] + (neck[0] - hip[0]) * 0.85, hip[1] + (neck[1] - hip[1]) * 0.85];

	function leg(a) {
		var knee = [hip[0] + Math.sin(a) * legLen * 0.5 * f, hip[1] + Math.cos(a) * legLen * 0.5];
		var bend = Math.max(0, -Math.sin(p.phase + (a > 0 ? 0 : Math.PI))) * 0.5 * p.moving;
		var a2 = a - bend;
		var foot = [knee[0] + Math.sin(a2) * legLen * 0.5 * f, knee[1] + Math.cos(a2) * legLen * 0.5];
		var toe = [foot[0] + legLen * 0.12 * f, foot[1]];
		return [hip, knee, foot, toe];
	}
	var armLen = s * 0.36;
	function arm(a) {
		var elbow = [shoulder[0] + Math.sin(a) * armLen * 0.5 * f, shoulder[1] + Math.cos(a) * armLen * 0.5];
		var a2 = a + 0.35;
		var hand = [elbow[0] + Math.sin(a2) * armLen * 0.5 * f, elbow[1] + Math.cos(a2) * armLen * 0.5];
		return [shoulder, elbow, hand];
	}

	var lines = [];   // [punkte, geschlossen]
	lines.push([circlePts(head[0], head[1], headR, 7), true]);
	lines.push([[neck, [ (neck[0] + hip[0]) / 2, (neck[1] + hip[1]) / 2 ], hip], false]);
	lines.push([leg(swing), false]);
	lines.push([leg(-swing), false]);

	var extras = [];
	if (c.stroller) {
		// beide Hände am Kinderwagen, Kinderwagen vor der Person
		var handle = [x + s * 0.32 * f, y - s * 0.5];
		lines.push([[shoulder, [shoulder[0] + s * 0.17 * f, shoulder[1] + s * 0.14], handle], false]);
		lines.push([[shoulder, [shoulder[0] + s * 0.15 * f, shoulder[1] + s * 0.17], handle], false]);
		var bx0 = x + s * 0.38 * f, bx1 = x + s * 0.80 * f, by = y - s * 0.38, bb = y - s * 0.16;
		lines.push([[handle, [bx0, by]], false]);                                              // Schiebestange
		lines.push([[[bx0, by], [bx0, bb], [bx1, bb], [bx1, by - s * 0.02]], false]);          // Wanne
		lines.push([[[bx1, by - s * 0.02], [bx1 - s * 0.03 * f, by - s * 0.16], [bx0 + s * 0.14 * f, by - s * 0.08]], false]); // Verdeck
		lines.push([circlePts(bx0 + s * 0.08 * f, y - s * 0.06, s * 0.055, 6), true]);         // Räder
		lines.push([circlePts(bx1 - s * 0.08 * f, y - s * 0.06, s * 0.055, 6), true]);
		// Baby, schaut hervor (hin und wieder)
		var babyHead = [bx0 + s * 0.17 * f, by - s * 0.03 - Math.max(0, Math.sin(p.phase * 0.13)) * s * 0.03];
		lines.push([circlePts(babyHead[0], babyHead[1], s * 0.045, 6), true]);
		p.babyHead = babyHead;
	} else {
		lines.push([arm(0.15 - swing * 0.9), false]);
		lines.push([arm(-0.1 + swing * 0.9), false]);
	}
	if (c.cane) {
		var hand = arm(0.3)[2];
		lines.push([[[hand[0], hand[1] - s * 0.03], hand, [hand[0] + s * 0.03 * f, y]], false]);
	}
	if (c.hair === 'long') {
		lines.push([[[head[0] - headR * 0.9 * f, head[1] - headR * 0.4], [head[0] - headR * 1.15 * f, head[1] + headR * 0.8], [head[0] - headR * 1.0 * f, head[1] + headR * 1.6]], false]);
		lines.push([[[head[0] - headR * 0.6 * f, head[1] - headR * 0.85], [head[0] + headR * 0.4 * f, head[1] - headR * 1.15], [head[0] + headR * 0.95 * f, head[1] - headR * 0.3]], false]);
	} else if (c.hair === 'bun') {
		lines.push([circlePts(head[0] - headR * 0.6 * f, head[1] - headR * 1.0, headR * 0.38, 5), true]);
	} else if (c.hair === 'pigtails') {
		lines.push([[[head[0] - headR * 0.9, head[1] - headR * 0.3], [head[0] - headR * 1.6, head[1] + headR * 0.1]], false]);
		lines.push([[[head[0] + headR * 0.9, head[1] - headR * 0.3], [head[0] + headR * 1.6, head[1] + headR * 0.1]], false]);
	}
	p.headTop = [head[0], head[1] - headR];
	p.size = s;
	return lines;
}

var boilTick = 0;

function drawPerson(p) {
	var b = bounds();
	var depth = 0.8 + 0.35 * Math.max(0, Math.min(1, (p.pos[1] - b.y0) / (b.y1 - b.y0)));
	var lines = personGeometry(p, depth);
	var amt = Math.max(1, p.size * 0.018);
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	for (var run = 0; run < 2; run++) {
		var r = prng(p.id * 7919 + boilTick * 31 + run * 104729);
		ctx.strokeStyle = p.colors[run];
		ctx.lineWidth = 2;
		for (var i = 0; i < lines.length; i++) {
			strokeSmooth(jitter(lines[i][0], r, amt), lines[i][1]);
		}
	}
}

// ---------------------------------------------------------------------------
// Sprechblasen
// ---------------------------------------------------------------------------
var fontStack = '"Chalkboard SE", "Segoe Print", "Bradley Hand", "Comic Sans MS", "Marker Felt", cursive';

function shout(p, forced) {
	if (bubbles.some(function (b) { return b.person === p; })) return;
	var baby = p.cnf.stroller && Math.random() < 0.25;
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

function drawBubble(bub) {
	var p = bub.person;
	var anchor = bub.baby && p.babyHead ? [p.babyHead[0], p.babyHead[1] - p.size * 0.06] : [p.headTop[0], p.headTop[1] - p.size * 0.04];
	var pop = Math.min(1, bub.age / 0.15);
	var fade = Math.min(1, (bub.life - bub.age) / 0.3);
	var fs = Math.max(14, unit * (bub.baby ? 0.16 : 0.22)) * (0.6 + 0.4 * pop);
	ctx.font = 'bold ' + fs + 'px ' + fontStack;
	var tw = ctx.measureText(bub.text).width;
	var padX = fs * 0.55, padY = fs * 0.45;
	var bw = tw + padX * 2, bh = fs + padY * 2;
	var side = p.dir;
	var bx = anchor[0] + (side > 0 ? fs * 0.3 : -bw - fs * 0.3);
	var by = anchor[1] - bh - fs * 0.6;
	bx = Math.max(4, Math.min(W - bw - 4, bx));
	by = Math.max(4, by);

	ctx.globalAlpha = fade;
	var r = prng(bub.seed + Math.floor(bub.age * 10));
	var rad = Math.min(bh / 2, fs * 0.6);
	var outline = [
		[bx + rad, by], [bx + bw / 2, by - 1], [bx + bw - rad, by], [bx + bw, by + bh / 2], [bx + bw - rad, by + bh],
		[Math.max(bx + rad, Math.min(bx + bw - rad, anchor[0] + side * fs * 0.6)), by + bh],
		anchor,
		[Math.max(bx + rad, Math.min(bx + bw - rad, anchor[0] + side * fs * 0.1)), by + bh],
		[bx + rad, by + bh], [bx, by + bh / 2]
	];
	// Füllung in Hintergrundfarbe, damit der Text lesbar bleibt
	ctx.fillStyle = bgColor;
	ctx.beginPath();
	ctx.moveTo(outline[0][0], outline[0][1]);
	for (var i = 1; i < outline.length; i++) ctx.lineTo(outline[i][0], outline[i][1]);
	ctx.closePath();
	ctx.fill();
	ctx.lineWidth = 2;
	for (var run = 0; run < 2; run++) {
		ctx.strokeStyle = run === 0 ? bub.color : p.colors[0];
		strokeSmooth(jitter(outline, r, 2), true);
	}
	ctx.fillStyle = bub.color;
	ctx.textBaseline = 'middle';
	ctx.save();
	ctx.translate(bx + bw / 2, by + bh / 2);
	ctx.rotate((r() - 0.5) * 0.12);
	ctx.textAlign = 'center';
	ctx.fillText(bub.text, 0, 0);
	ctx.restore();
	ctx.globalAlpha = 1;
}

// Klick / Tipp: die nächste Person ruft etwas
canvas.addEventListener('pointerdown', function (e) {
	var rect = canvas.getBoundingClientRect();
	var mx = e.clientX - rect.left, my = e.clientY - rect.top;
	var best = null, bestD = Infinity;
	people.forEach(function (p) {
		var d = Math.hypot(p.pos[0] - mx, p.pos[1] - p.size * 0.5 - my);
		if (d < bestD) { bestD = d; best = p; }
	});
	if (best) shout(best, true);
});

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
	unit = Math.max(55, Math.min(150, Math.min(W, H) * 0.2));
	buildLogo();
	if (!people.length) {
		buildPeople();
	} else if (oldW && oldH) {
		var sx = W / oldW, sy = H / oldH;
		groups.forEach(function (g) {
			g.pos = [g.pos[0] * sx, g.pos[1] * sy];
			g.target = randomTarget();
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

	updateGroups(dt);
	updatePeople(dt, time);

	if (time > nextShout) {
		shout(pick(people));
		nextShout = time + rand(1.5, 4.5);
	}
	bubbles.forEach(function (b) { b.age += dt; });
	bubbles = bubbles.filter(function (b) { return b.age < b.life; });

	ctx.clearRect(0, 0, W, H);
	drawLogo();
	people.slice().sort(function (a, b) { return a.pos[1] - b.pos[1]; }).forEach(drawPerson);
	bubbles.forEach(drawBubble);

	requestAnimationFrame(frame);
}
nextShout = rand(1, 2.5);
requestAnimationFrame(frame);

})();
