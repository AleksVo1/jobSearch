const IDENTITY_VALUES = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
] as const;

function cloneValues(values: ArrayLike<number>) {
  return Array.from(values, (value) => Number(value));
}

function multiply4x4(left: number[], right: number[]) {
  const out = new Array<number>(16).fill(0);

  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      let sum = 0;

      for (let i = 0; i < 4; i += 1) {
        sum += left[row * 4 + i] * right[i * 4 + col];
      }

      out[row * 4 + col] = sum;
    }
  }

  return out;
}

function invert2DMatrix(values: number[]) {
  const [a, b, , , c, d, , , , , , , e, f] = values;
  const determinant = a * d - b * c;

  if (!determinant) {
    throw new Error("Matrix is not invertible.");
  }

  return [
    d / determinant,
    -b / determinant,
    0,
    0,
    -c / determinant,
    a / determinant,
    0,
    0,
    0,
    0,
    1,
    0,
    (c * f - d * e) / determinant,
    (b * e - a * f) / determinant,
    0,
    1,
  ];
}

function parseMatrixString(input: string) {
  const trimmed = input.trim();

  if (trimmed.startsWith("matrix3d(") && trimmed.endsWith(")")) {
    const values = trimmed
      .slice(9, -1)
      .split(",")
      .map((value) => Number(value.trim()));

    if (values.length === 16 && values.every((value) => Number.isFinite(value))) {
      return values;
    }
  }

  if (trimmed.startsWith("matrix(") && trimmed.endsWith(")")) {
    const values = trimmed
      .slice(7, -1)
      .split(",")
      .map((value) => Number(value.trim()));

    if (values.length === 6 && values.every((value) => Number.isFinite(value))) {
      const [a, b, c, d, e, f] = values;

      return [
        a, b, 0, 0,
        c, d, 0, 0,
        0, 0, 1, 0,
        e, f, 0, 1,
      ];
    }
  }

  throw new Error(`Unsupported DOMMatrix init: ${input}`);
}

export class DOMMatrixPolyfill {
  private values: number[];

  is2D: boolean;

  constructor(init?: string | number[]) {
    if (typeof init === "string") {
      this.values = parseMatrixString(init);
    } else if (Array.isArray(init) && init.length > 0) {
      if (init.length === 6) {
        const [a, b, c, d, e, f] = init;
        this.values = [
          a, b, 0, 0,
          c, d, 0, 0,
          0, 0, 1, 0,
          e, f, 0, 1,
        ];
      } else if (init.length === 16) {
        this.values = cloneValues(init);
      } else {
        throw new Error("DOMMatrix init array must have 6 or 16 elements.");
      }
    } else {
      this.values = cloneValues(IDENTITY_VALUES);
    }

    this.is2D = this.values[2] === 0
      && this.values[3] === 0
      && this.values[6] === 0
      && this.values[7] === 0
      && this.values[8] === 0
      && this.values[9] === 0
      && this.values[10] === 1
      && this.values[11] === 0
      && this.values[14] === 0
      && this.values[15] === 1;
  }

  get a() { return this.values[0]; }
  set a(value: number) { this.values[0] = value; }
  get b() { return this.values[1]; }
  set b(value: number) { this.values[1] = value; }
  get c() { return this.values[4]; }
  set c(value: number) { this.values[4] = value; }
  get d() { return this.values[5]; }
  set d(value: number) { this.values[5] = value; }
  get e() { return this.values[12]; }
  set e(value: number) { this.values[12] = value; }
  get f() { return this.values[13]; }
  set f(value: number) { this.values[13] = value; }

  get m11() { return this.values[0]; }
  get m12() { return this.values[1]; }
  get m13() { return this.values[2]; }
  get m14() { return this.values[3]; }
  get m21() { return this.values[4]; }
  get m22() { return this.values[5]; }
  get m23() { return this.values[6]; }
  get m24() { return this.values[7]; }
  get m31() { return this.values[8]; }
  get m32() { return this.values[9]; }
  get m33() { return this.values[10]; }
  get m34() { return this.values[11]; }
  get m41() { return this.values[12]; }
  get m42() { return this.values[13]; }
  get m43() { return this.values[14]; }
  get m44() { return this.values[15]; }

  multiplySelf(other?: { toFloat64Array?: () => Float64Array } | number[]) {
    const otherValues = other instanceof DOMMatrixPolyfill
      ? cloneValues(other.values)
      : Array.isArray(other)
        ? cloneValues(other)
        : other?.toFloat64Array
          ? cloneValues(other.toFloat64Array())
          : cloneValues(IDENTITY_VALUES);

    this.values = multiply4x4(this.values, otherValues);
    return this;
  }

  preMultiplySelf(other?: { toFloat64Array?: () => Float64Array } | number[]) {
    const otherValues = other instanceof DOMMatrixPolyfill
      ? cloneValues(other.values)
      : Array.isArray(other)
        ? cloneValues(other)
        : other?.toFloat64Array
          ? cloneValues(other.toFloat64Array())
          : cloneValues(IDENTITY_VALUES);

    this.values = multiply4x4(otherValues, this.values);
    return this;
  }

  translate(tx = 0, ty = 0, tz = 0) {
    const matrix = new DOMMatrixPolyfill(this.toFloat64Array() as unknown as number[]);
    return matrix.multiplySelf([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      tx, ty, tz, 1,
    ]);
  }

  scale(scaleX = 1, scaleY = scaleX, scaleZ = 1) {
    const matrix = new DOMMatrixPolyfill(this.toFloat64Array() as unknown as number[]);
    return matrix.multiplySelf([
      scaleX, 0, 0, 0,
      0, scaleY, 0, 0,
      0, 0, scaleZ, 0,
      0, 0, 0, 1,
    ]);
  }

  invertSelf() {
    this.values = invert2DMatrix(this.values);
    this.is2D = true;
    return this;
  }

  toFloat64Array() {
    return Float64Array.from(this.values);
  }
}
