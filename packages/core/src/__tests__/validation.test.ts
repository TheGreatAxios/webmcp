import { describe, expect, test } from "bun:test";
import { assertToolName, parseToolArgsJson, validateToolDescriptor } from "../validation";

describe("assertToolName", () => {
  test("accepts valid names", () => {
    assertToolName("search_products");
    assertToolName("tool.v2");
  });

  test("rejects empty and invalid names", () => {
    expect(() => assertToolName("")).toThrow();
    expect(() => assertToolName("bad name")).toThrow();
    expect(() => assertToolName("a".repeat(129))).toThrow();
  });
});

describe("validateToolDescriptor", () => {
  test("requires execute function", () => {
    expect(() =>
      validateToolDescriptor({
        name: "x",
        description: "d",
        execute: undefined as never,
      }),
    ).toThrow();
  });

  test("rejects schema whose toJSON returns undefined", () => {
    expect(() =>
      validateToolDescriptor({
        name: "x",
        description: "d",
        inputSchema: { toJSON: () => undefined } as never,
        execute: async () => ({}),
      }),
    ).toThrow(TypeError);
  });
});

describe("parseToolArgsJson", () => {
  test("parses object", () => {
    expect(parseToolArgsJson('{"a":1}')).toEqual({ a: 1 });
  });

  test("rejects non-object with DataError", () => {
    try {
      parseToolArgsJson("[]");
      expect.unreachable("should throw");
    } catch (err) {
      expect(err).toBeInstanceOf(DOMException);
      expect((err as DOMException).name).toBe("DataError");
    }
  });
});
