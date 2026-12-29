/** The lap game: one car, one track, seen from above. Lengths are metres, times are seconds. */

export const WORLD = { w: 316, h: 200 };
export const ROAD = 13;
const STEP = 1 / 120;
const GHOST_EVERY = 6; // steps between saved ghost positions

const CORNERS: [number, number][] = [
    [60, 172], [120, 176], [190, 174], [255, 172], [292, 150], [284, 118], [248, 108], [214, 122], [184, 112],
    [188, 82], [222, 72], [264, 74], [290, 52], [272, 24], [226, 20], [180, 30], [146, 52], [140, 92], [122, 126],
    [92, 124], [84, 92], [98, 58], [82, 28], [46, 24], [24, 50], [28, 92], [22, 134], [34, 162],
];

/** A smooth closed curve through the corners, cut into short even pieces. */
function trace(): [number, number][] {
    const fine: [number, number][] = [];
    const n = CORNERS.length;
    for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [-1, 0, 1, 2].map((k) => CORNERS[(i + k + n) % n]);
        for (let s = 0; s < 40; s++) {
            const t = s / 40;
            const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
            fine.push([at(0), at(1)]);
        }
    }
    const out: [number, number][] = [];
    let gone = 0;
    for (let i = 0; i < fine.length; i++) {
        const p = fine[i];
        const q = fine[(i + 1) % fine.length];
        if (gone <= 0) {
            out.push(p);
            gone += 2;
        }
        gone -= Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    return out;
}

export const TRACK = trace();

export interface Controls {
    left: boolean;
    right: boolean;
    go: boolean;
    brake: boolean;
}

export type Ghost = [number, number, number][];

export class Race {
    x = 0;
    y = 0;
    angle = 0;
    speed = 0;
    time = 0;
    /** Null until the car first crosses the line. */
    started = false;
    best: number | null;
    last: number | null = null;
    ghost: Ghost | null;
    off = false;
    private steer = 0;
    private at = 0; // nearest piece of track
    private done = 0; // pieces driven since the line
    private left = 0; // time not yet simulated
    private steps = 0;
    private trail: Ghost = [];
    private onLap: (time: number, isBest: boolean, ghost: Ghost) => void;

    constructor(best: number | null, ghost: Ghost | null, onLap: (time: number, isBest: boolean, ghost: Ghost) => void = () => {}) {
        this.onLap = onLap;
        this.best = best;
        this.ghost = ghost;
        this.reset();
    }

    reset() {
        const n = TRACK.length;
        this.at = n - 8; // a little before the line
        this.done = -8;
        [this.x, this.y] = TRACK[this.at];
        const next = TRACK[(this.at + 1) % n];
        this.angle = Math.atan2(next[1] - this.y, next[0] - this.x);
        this.speed = this.steer = this.time = this.left = this.steps = 0;
        this.started = false;
        this.trail = [];
    }

    /** Move on by dt seconds. Small fixed steps, so a lap doesn't depend on the screen's frame rate. */
    run(dt: number, c: Controls) {
        this.left += Math.min(dt, 0.1);
        while (this.left >= STEP) {
            this.left -= STEP;
            this.step(c);
        }
    }

    private step(c: Controls) {
        const want = (c.right ? 1 : 0) - (c.left ? 1 : 0);
        this.steer += Math.max(-9 * STEP, Math.min(9 * STEP, want - this.steer));
        const v = this.speed;
        let push = c.go ? 15 - v * 0.3 : -2.5;
        if (c.brake) push = -30;
        if (this.off) push -= Math.max(0, v - 9) * 2.6;
        this.speed = Math.max(0, v + push * STEP);
        // Tight at low speed, limited by grip at high speed.
        const turn = Math.min(this.speed / 7, (this.off ? 14 : 34) / Math.max(this.speed, 1));
        this.angle += this.steer * turn * STEP;
        this.x = Math.min(Math.max(this.x + Math.cos(this.angle) * this.speed * STEP, 2), WORLD.w - 2);
        this.y = Math.min(Math.max(this.y + Math.sin(this.angle) * this.speed * STEP, 2), WORLD.h - 2);
        if (this.started) {
            this.time += STEP;
            if (this.steps++ % GHOST_EVERY === 0) this.trail.push([+this.x.toFixed(1), +this.y.toFixed(1), +this.angle.toFixed(2)]);
        }
        this.follow();
    }

    /** Find the nearest piece of track close to the last one. Cutting across to a far part doesn't count. */
    private follow() {
        const n = TRACK.length;
        let near = Infinity;
        let move = 0;
        for (let k = -6; k <= 6; k++) {
            const p = TRACK[(this.at + k + n) % n];
            const d = Math.hypot(p[0] - this.x, p[1] - this.y);
            if (d < near) [near, move] = [d, k];
        }
        this.off = near > ROAD / 2 + 0.5;
        if (near > ROAD * 1.6) return; // too far away to be following the road
        this.at = (this.at + move + n) % n;
        this.done += move;
        if (!this.started && this.done >= 0) {
            this.started = true;
            this.time = this.steps = 0;
        } else if (this.started && this.done >= n) {
            const time = this.time;
            const isBest = this.best === null || time < this.best;
            if (isBest) [this.best, this.ghost] = [time, this.trail];
            this.last = time;
            this.onLap(time, isBest, this.trail);
            this.done -= n;
            this.time = this.steps = 0;
            this.trail = [];
        }
    }

    ghostAt(): [number, number, number] | null {
        return (this.started && this.ghost?.[Math.floor((this.time / STEP) / GHOST_EVERY)]) || null;
    }

    draw(g: CanvasRenderingContext2D, scale: number, colour: (name: string) => string) {
        g.setTransform(scale, 0, 0, scale, 0, 0);
        g.fillStyle = colour("teal");
        g.fillRect(0, 0, WORLD.w, WORLD.h);
        const road = (width: number, style: string, dash: number[] = []) => {
            g.beginPath();
            TRACK.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
            g.closePath();
            g.lineJoin = "round";
            g.lineWidth = width;
            g.strokeStyle = style;
            g.setLineDash(dash);
            g.stroke();
            g.setLineDash([]);
        };
        road(ROAD + 2.4, "#fbf8f1");
        road(ROAD + 2.4, "#b14d37", [5, 5]);
        road(ROAD, "#3a3d45");
        const [a, b] = [TRACK[0], TRACK[1]];
        g.save();
        g.translate(...a);
        g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
        for (let i = 0; i < 6; i++)
            for (let j = 0; j < 2; j++) {
                g.fillStyle = (i + j) % 2 ? "#24262b" : "#fbf8f1";
                g.fillRect(j * 1.6, -ROAD / 2 + (i * ROAD) / 6, 1.6, ROAD / 6);
            }
        g.restore();
        const ghost = this.ghostAt();
        if (ghost) car(g, ...ghost, "#fbf8f1", 0.35);
        car(g, this.x, this.y, this.angle, "#eebd6f", 1);
    }
}

function car(g: CanvasRenderingContext2D, x: number, y: number, angle: number, body: string, alpha: number) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = "#15171c";
    for (const [px, py] of [[-3, -2.5], [2, -2.5], [-3, 1.5], [2, 1.5]]) g.fillRect(px, py, 2, 1);
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(4.6, -0.6);
    g.lineTo(4.6, 0.6);
    g.lineTo(1, 1.7);
    g.lineTo(-3.4, 1.7);
    g.lineTo(-3.4, -1.7);
    g.lineTo(1, -1.7);
    g.closePath();
    g.fill();
    g.fillRect(3.6, -2.2, 0.9, 4.4);
    g.fillRect(-4.4, -2.2, 1, 4.4);
    g.fillStyle = "#15171c";
    g.fillRect(-1.4, -0.8, 2, 1.6);
    g.restore();
}
