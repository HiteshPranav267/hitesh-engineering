/** Draws a chip layout (made by scripts/layout/build.py) with WebGL. Lengths are in units of 5 nm. */

export interface LayoutData {
    size: [number, number];
    layers: string[];
    cells: { name: string; w: number; h: number; r: number[][] }[];
    inst: number[];
    names: string[];
    wires: number[][];
    blocks: string[];
}

export interface PlacedCell {
    kind: string;
    name: string;
    block: string;
}

type Rgba = [number, number, number, number];

const LAYER_COLOURS: Record<string, Rgba> = {
    nwell: [0.45, 0.45, 0.55, 0.12],
    diffusion: [0.45, 0.75, 0.45, 0.5],
    poly: [0.85, 0.35, 0.3, 0.6],
    local: [0.62, 0.68, 0.85, 0.5],
    met1: [0.35, 0.58, 0.95, 0.6],
    met2: [0.85, 0.5, 0.85, 0.6],
    met3: [0.3, 0.8, 0.75, 0.6],
    met4: [0.95, 0.75, 0.35, 0.55],
    met5: [0.95, 0.95, 0.85, 0.4],
};

const VERT = `#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in float tag;
uniform vec4 view; // scale x, scale y, move x, move y
uniform vec4 colours[16];
uniform bool tagged;
flat out vec4 colour;
void main() {
    vec2 p = vec2((gl_VertexID & 1) == 0 ? rect.x : rect.z, (gl_VertexID & 2) == 0 ? rect.y : rect.w);
    gl_Position = vec4(p * view.xy + view.zw, 0.0, 1.0);
    colour = colours[tagged ? int(tag) : 0];
}`;
const FRAG = `#version 300 es
precision mediump float;
flat in vec4 colour;
out vec4 o;
void main() { o = vec4(colour.rgb * colour.a, colour.a); }`;

const hex = (c: string, a: number): Rgba => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).concat(a) as Rgba;

export class LayoutView {
    private gl: WebGL2RenderingContext;
    private at: Record<"view" | "colours" | "tagged", WebGLUniformLocation | null>;
    private layers: { vao: WebGLVertexArrayObject; n: number }[];
    private cells: { vao: WebGLVertexArrayObject; n: number };
    private frame = 0;
    private fitted = 0;
    /** Centre of the view, and CSS pixels per unit. */
    private x: number;
    private y: number;
    private s = 0;
    on: Record<string, boolean> = {};
    block: string | null = null;

    constructor(
        private canvas: HTMLCanvasElement,
        private data: LayoutData,
        private blockColours: Record<string, string>,
        private onView: (pixelsPerMicron: number) => void,
    ) {
        const gl = canvas.getContext("webgl2", { antialias: true, stencil: true, alpha: false });
        if (!gl) throw new Error("no WebGL 2");
        this.gl = gl;
        const program = gl.createProgram()!;
        for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
            const sh = gl.createShader(type)!;
            gl.shaderSource(sh, source);
            gl.compileShader(sh);
            gl.attachShader(program, sh);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "shader");
        gl.useProgram(program);
        this.at = { view: gl.getUniformLocation(program, "view"), colours: gl.getUniformLocation(program, "colours"), tagged: gl.getUniformLocation(program, "tagged") };
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.STENCIL_TEST);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);

        this.layers = this.flatten().map((r) => this.upload(r));
        const { inst, cells } = data;
        const boxes = new Uint16Array((inst.length / 5) * 4);
        const tags = new Uint8Array(inst.length / 5);
        for (let i = 0; i < tags.length; i++) {
            const [c, x, y, , b] = inst.slice(i * 5, i * 5 + 5);
            boxes.set([x, y, x + cells[c].w, y + cells[c].h], i * 4);
            tags[i] = b;
        }
        this.cells = this.upload(boxes, tags);
        this.x = data.size[0] / 2;
        this.y = data.size[1] / 2;
    }

    /** All shapes of every placed cell and every wire, per layer. */
    private flatten(): Uint16Array[] {
        const { cells, inst, wires } = this.data;
        return wires.map((wire, l) => {
            let n = wire.length;
            for (let i = 0; i < inst.length; i += 5) n += cells[inst[i]].r[l].length;
            const out = new Uint16Array(n);
            out.set(wire);
            let k = wire.length;
            for (let i = 0; i < inst.length; i += 5) {
                const { w, h, r } = cells[inst[i]];
                const [x, y, turn] = [inst[i + 1], inst[i + 2], inst[i + 3]];
                const flipX = turn === 2 || turn === 3;
                const flipY = turn === 1 || turn === 2;
                const b = r[l];
                for (let j = 0; j < b.length; j += 4) {
                    out[k++] = x + (flipX ? w - b[j + 2] : b[j]);
                    out[k++] = y + (flipY ? h - b[j + 3] : b[j + 1]);
                    out[k++] = x + (flipX ? w - b[j] : b[j + 2]);
                    out[k++] = y + (flipY ? h - b[j + 1] : b[j + 3]);
                }
            }
            return out;
        });
    }

    private upload(rects: Uint16Array, tags?: Uint8Array) {
        const gl = this.gl;
        const vao = gl.createVertexArray()!;
        gl.bindVertexArray(vao);
        const add = (data: ArrayBufferView, slot: number, size: number, type: number) => {
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, data as ArrayBufferView<ArrayBuffer>, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(slot);
            gl.vertexAttribPointer(slot, size, type, false, 0, 0);
            gl.vertexAttribDivisor(slot, 1);
        };
        add(rects, 0, 4, gl.UNSIGNED_SHORT);
        if (tags) add(tags, 1, 1, gl.UNSIGNED_BYTE);
        return { vao, n: rects.length / 4 };
    }

    private fitScale = () => Math.min(this.canvas.clientWidth / this.data.size[0], this.canvas.clientHeight / this.data.size[1]) * 0.98;

    resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.round(this.canvas.clientWidth * dpr);
        this.canvas.height = Math.round(this.canvas.clientHeight * dpr);
        const fit = this.fitScale();
        this.s = this.fitted ? (this.s * fit) / this.fitted : fit;
        this.fitted = fit;
        this.draw();
    }

    fit() {
        this.s = this.fitScale();
        this.x = this.data.size[0] / 2;
        this.y = this.data.size[1] / 2;
        this.draw();
    }

    pan(dx: number, dy: number) {
        this.x = Math.min(Math.max(this.x - dx / this.s, 0), this.data.size[0]);
        this.y = Math.min(Math.max(this.y + dy / this.s, 0), this.data.size[1]);
        this.draw();
    }

    /** Zoom, keeping the point under (px, py) where it is. Without a point, the centre stays. */
    zoom(by: number, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2) {
        const [x, y] = this.toChip(px, py);
        const fit = this.fitScale();
        this.s = Math.min(Math.max(this.s * by, fit * 0.8), Math.max(fit * 60, 0.6));
        const [x1, y1] = this.toChip(px, py);
        this.x += x - x1;
        this.y += y - y1;
        this.pan(0, 0);
    }

    private toChip = (px: number, py: number): [number, number] => [this.x + (px - this.canvas.clientWidth / 2) / this.s, this.y - (py - this.canvas.clientHeight / 2) / this.s];

    pick(px: number, py: number): PlacedCell | null {
        const [x, y] = this.toChip(px, py);
        const { inst, cells, names, blocks } = this.data;
        for (let i = 0; i < inst.length; i += 5) {
            const c = cells[inst[i]];
            if (x >= inst[i + 1] && x < inst[i + 1] + c.w && y >= inst[i + 2] && y < inst[i + 2] + c.h) return { kind: c.name, name: names[i / 5], block: blocks[inst[i + 4]] };
        }
        return null;
    }

    draw() {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.paint());
    }

    private paint() {
        const { gl, canvas, data, block } = this;
        if (!canvas.width) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.075, 0.085, 0.115, 1);
        gl.clearStencil(0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        const sx = (2 * this.s) / canvas.clientWidth;
        const sy = (2 * this.s) / canvas.clientHeight;
        gl.uniform4f(this.at.view, sx, sy, -this.x * sx, -this.y * sy);

        // Each layer paints a pixel at most once, so overlapping shapes don't add up.
        const put = (m: { vao: WebGLVertexArrayObject; n: number }, ref: number) => {
            gl.stencilFunc(gl.NOTEQUAL, ref, 0xff);
            gl.bindVertexArray(m.vao);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n);
        };
        // From far away the blocks matter, up close the shapes do.
        const near = Math.min(Math.max((this.s * 200 - 6) / 16, 0), 1);
        const tints = data.blocks.map((b) => hex(this.blockColours[b], block === null ? 0.85 - 0.35 * near : b === block ? 0.95 : 0.1));
        gl.uniform1i(this.at.tagged, 1);
        gl.uniform4fv(this.at.colours, tints.flat());
        put(this.cells, 1);
        gl.uniform1i(this.at.tagged, 0);
        data.layers.forEach((name, i) => {
            if (!this.on[name]) return;
            const [r, g, b, full] = LAYER_COLOURS[name];
            const a = i < 4 ? full * (0.25 + 0.75 * near) : full;
            gl.uniform4fv(this.at.colours, [r, g, b, block === null ? a : a * 0.45]);
            put(this.layers[i], i + 2);
        });
        this.onView(this.s * 200);
    }

    destroy() {
        cancelAnimationFrame(this.frame);
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
}
