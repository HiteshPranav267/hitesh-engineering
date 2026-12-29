/** Circuits and puzzles for the logic game on /play/logic/. */

export type GateType = "AND" | "OR" | "NOT" | "NAND" | "XOR";

/** Where a wire starts: "i0" is the first input, "g3" is the gate with id 3. */
export type Source = string;

export interface Gate {
    id: number;
    type: GateType;
    /** Position on the board, 0 to 1. */
    x: number;
    y: number;
    in: (Source | null)[];
}

export interface Circuit {
    gates: Gate[];
    out: (Source | null)[];
}

export interface Puzzle {
    id: string;
    title: string;
    story: string;
    inputs: string[];
    outputs: string[];
    gates: GateType[];
    /** The fewest gates that solve it with the gates allowed. */
    par: number;
    want: (...bits: boolean[]) => boolean[];
}

export const pinsOf = (t: GateType) => (t === "NOT" ? 1 : 2);

const RUN: Record<GateType, (a: boolean, b: boolean) => boolean> = {
    AND: (a, b) => a && b,
    OR: (a, b) => a || b,
    NOT: (a) => !a,
    NAND: (a, b) => !(a && b),
    XOR: (a, b) => a !== b,
};

/** The value on every source for one set of inputs. A gate with an open pin has no value. */
export function values(c: Circuit, bits: boolean[]): Map<Source, boolean> {
    const at = new Map<Source, boolean>(bits.map((b, i) => [`i${i}`, b]));
    for (let moved = true; moved; ) {
        moved = false;
        for (const g of c.gates) {
            if (at.has(`g${g.id}`)) continue;
            const v = g.in.map((s) => (s ? at.get(s) : undefined));
            if (v.some((x) => x === undefined)) continue;
            at.set(`g${g.id}`, RUN[g.type](v[0]!, v[1]!));
            moved = true;
        }
    }
    return at;
}

/** True if a wire from `source` into gate `id` would make a loop. */
export function loops(c: Circuit, source: Source, id: number): boolean {
    if (source === `g${id}`) return true;
    const g = c.gates.find((x) => `g${x.id}` === source);
    return !!g && g.in.some((s) => s !== null && loops(c, s, id));
}

/** Every row of the truth table, counting up with the first input as the highest bit. */
export const rowsOf = (p: Puzzle): boolean[][] =>
    Array.from({ length: 2 ** p.inputs.length }, (_, n) => p.inputs.map((_, i) => ((n >> (p.inputs.length - 1 - i)) & 1) === 1));

/** What each output gives for each row; undefined where a wire is missing. */
export const outputs = (p: Puzzle, c: Circuit): (boolean | undefined)[][] =>
    rowsOf(p).map((bits) => {
        const at = values(c, bits);
        return c.out.map((s) => (s ? at.get(s) : undefined));
    });

export const solves = (p: Puzzle, c: Circuit): boolean => {
    const got = outputs(p, c);
    return rowsOf(p).every((bits, r) => p.want(...bits).every((w, o) => got[r][o] === w));
};

export const PUZZLES: Puzzle[] = [
    {
        id: "keys",
        title: "Two keys",
        story: "A bank locker opens only when both keys are turned.",
        inputs: ["Key 1", "Key 2"],
        outputs: ["Open"],
        gates: ["AND", "OR"],
        par: 1,
        want: (a, b) => [a && b],
    },
    {
        id: "belt",
        title: "Seat belt",
        story: "The car should beep if the engine is on and either a door is open or the belt is not worn.",
        inputs: ["Engine", "Door", "Belt"],
        outputs: ["Beep"],
        gates: ["AND", "OR", "NOT"],
        par: 3,
        want: (e, d, b) => [e && (d || !b)],
    },
    {
        id: "stairs",
        title: "Staircase light",
        story: "One switch downstairs, one upstairs. The bulb is on when exactly one of them is on.",
        inputs: ["Down", "Up"],
        outputs: ["Bulb"],
        gates: ["AND", "OR", "NOT"],
        par: 4,
        want: (a, b) => [a !== b],
    },
    {
        id: "judges",
        title: "Three judges",
        story: "The act goes through when at least two of the three judges say yes.",
        inputs: ["A", "B", "C"],
        outputs: ["Through"],
        gates: ["AND", "OR"],
        par: 4,
        want: (a, b, c) => [Number(a) + Number(b) + Number(c) >= 2],
    },
    {
        id: "nand-not",
        title: "The lab ran out",
        story: "Only NAND gates left in the box. Start small: make an inverter.",
        inputs: ["A"],
        outputs: ["Not A"],
        gates: ["NAND"],
        par: 1,
        want: (a) => [!a],
    },
    {
        id: "nand-or",
        title: "Still only NANDs",
        story: "Now make an OR gate.",
        inputs: ["A", "B"],
        outputs: ["A or B"],
        gates: ["NAND"],
        par: 3,
        want: (a, b) => [a || b],
    },
    {
        id: "mux",
        title: "Pick a side",
        story: "When Pick is 0 the output follows A. When Pick is 1 it follows B. NAND only.",
        inputs: ["Pick", "A", "B"],
        outputs: ["Out"],
        gates: ["NAND"],
        par: 4,
        want: (s, a, b) => [s ? b : a],
    },
    {
        id: "half",
        title: "One plus one",
        story: "Add two bits. Sum is the ones place, Carry is the twos place. NAND only.",
        inputs: ["A", "B"],
        outputs: ["Carry", "Sum"],
        gates: ["NAND"],
        par: 5,
        want: (a, b) => [a && b, a !== b],
    },
    {
        id: "full",
        title: "Carry it over",
        story: "Add three bits. This is the block every adder is built from.",
        inputs: ["A", "B", "Carry in"],
        outputs: ["Carry", "Sum"],
        gates: ["AND", "OR", "XOR"],
        par: 5,
        want: (a, b, c) => [Number(a) + Number(b) + Number(c) >= 2, (a !== b) !== c],
    },
    {
        id: "bigger",
        title: "Which is bigger?",
        story: "A and B are numbers from 0 to 3. Light up when A is bigger than B.",
        inputs: ["A twos", "A ones", "B twos", "B ones"],
        outputs: ["A > B"],
        gates: ["AND", "OR", "NOT"],
        par: 7,
        want: (a1, a0, b1, b0) => [Number(a1) * 2 + Number(a0) > Number(b1) * 2 + Number(b0)],
    },
    {
        id: "nasty",
        title: "The nasty one",
        story: "Add three bits again. NAND only.",
        inputs: ["A", "B", "Carry in"],
        outputs: ["Carry", "Sum"],
        gates: ["NAND"],
        par: 9,
        want: (a, b, c) => [Number(a) + Number(b) + Number(c) >= 2, (a !== b) !== c],
    },
];
