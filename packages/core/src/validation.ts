import type { JsonSchema, ToolDescriptor } from "./types";

const TOOL_NAME_RE = /^[A-Za-z0-9_.-]+$/;
const MAX_NAME_LEN = 128;

export function assertToolName(name: string): void {
  if (!name || name.length > MAX_NAME_LEN || !TOOL_NAME_RE.test(name)) {
    throw new DOMException(
      `Invalid tool name "${name}". Must be 1–128 chars matching ${TOOL_NAME_RE.source}`,
      "InvalidStateError",
    );
  }
}

export function assertToolDescription(description: string): void {
  if (!description || description.trim().length === 0) {
    throw new DOMException("Tool description is required", "InvalidStateError");
  }
}

export function assertSerializableJson(value: unknown, label: string): void {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new TypeError(`${label} must be JSON-serializable`);
  }
  if (serialized === undefined) {
    throw new TypeError(`${label} must be JSON-serializable`);
  }
}

export function assertInputSchema(schema: JsonSchema | undefined): void {
  if (schema !== undefined) {
    if (typeof schema !== "object" || schema === null || Array.isArray(schema)) {
      throw new DOMException("inputSchema must be a JSON object", "InvalidStateError");
    }
    assertSerializableJson(schema, "inputSchema");
  }
}

export function validateToolDescriptor(descriptor: ToolDescriptor): void {
  if (typeof descriptor.execute !== "function") {
    throw new TypeError("Tool execute must be a function");
  }
  assertToolName(descriptor.name);
  assertToolDescription(descriptor.description);
  assertInputSchema(descriptor.inputSchema);
  if (descriptor.outputSchema !== undefined) {
    if (
      typeof descriptor.outputSchema !== "object" ||
      descriptor.outputSchema === null ||
      Array.isArray(descriptor.outputSchema)
    ) {
      throw new DOMException("outputSchema must be a JSON object", "InvalidStateError");
    }
    assertSerializableJson(descriptor.outputSchema, "outputSchema");
  }
  if (descriptor.annotations !== undefined) {
    assertSerializableJson(descriptor.annotations, "annotations");
  }
}

export function validateExecuteInput(inputObject: unknown): Record<string, unknown> {
  if (typeof inputObject !== "object" || inputObject === null || Array.isArray(inputObject)) {
    throw new DOMException("Input must be a JSON object", "DataError");
  }
  try {
    return JSON.parse(JSON.stringify(inputObject)) as Record<string, unknown>;
  } catch {
    throw new DOMException("Input must be a JSON-serializable object", "DataError");
  }
}

export function parseToolArgsJson(inputArgsJson: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(inputArgsJson);
  } catch {
    throw new DOMException("Invalid JSON input", "DataError");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new DOMException("Input must be a JSON object", "DataError");
  }
  return parsed as Record<string, unknown>;
}
