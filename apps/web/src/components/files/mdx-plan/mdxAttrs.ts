export type MdxAttrExpression = { type: string; value: string; data?: unknown };
export type MdxAttrNode = {
  type: string;
  name?: string;
  value?: string | null | MdxAttrExpression;
};

type EstreeTemplateElement = { type: string; value?: { cooked?: string | null; raw?: string } };
type EstreeNode = {
  type: string;
  value?: unknown;
  name?: string;
  expression?: EstreeNode;
  body?: EstreeNode[];
  elements?: Array<EstreeNode | null>;
  properties?: EstreeNode[];
  key?: EstreeNode;
  computed?: boolean;
  argument?: EstreeNode;
  operator?: string;
  quasis?: EstreeTemplateElement[];
  expressions?: EstreeNode[];
};

export function attributeValue(attr: MdxAttrNode | undefined): unknown {
  if (!attr) return undefined;
  if (attr.value === null || attr.value === undefined) return true;
  if (typeof attr.value === "string") return attr.value;
  const astValue = literalExpressionValue(attr.value);
  if (astValue !== undefined) return astValue;
  const expression = attr.value.value.trim();
  if (!expression || expression === "undefined") return undefined;
  try {
    return JSON.parse(expression);
  } catch {
    throw new Error(
      `Unsupported MDX attribute expression for "${attr.name}": {${expression}}. Use literal values or valid JSON.`,
    );
  }
}

function literalExpressionValue(expression: MdxAttrExpression): unknown {
  const estree = (expression.data as { estree?: EstreeNode } | undefined)?.estree;
  const statement = estree?.body?.[0];
  if (!statement || statement.type !== "ExpressionStatement") return undefined;
  return literalNodeValue(statement.expression);
}

function literalNodeValue(node: EstreeNode | undefined | null): unknown {
  if (!node) return undefined;
  if (node.type === "Literal") return node.value;
  if (node.type === "TemplateLiteral") {
    if ((node.expressions?.length ?? 0) > 0) {
      throw new Error(
        "Template literal attribute values may not contain ${…} expressions; use a static string.",
      );
    }
    return node.quasis?.[0]?.value?.cooked ?? "";
  }
  if (node.type === "ArrayExpression") {
    return (node.elements ?? []).map((item) => literalNodeValue(item));
  }
  if (node.type === "ObjectExpression") {
    const out: Record<string, unknown> = {};
    for (const property of node.properties ?? []) {
      if (property.type !== "Property" || property.computed) return undefined;
      const key = property.key;
      const rawKey =
        key?.type === "Identifier"
          ? key.name
          : key?.type === "Literal" && typeof key.value === "string"
            ? key.value
            : undefined;
      if (!rawKey) return undefined;
      const value = literalNodeValue(property.value as EstreeNode | undefined);
      if (value !== undefined) out[rawKey] = value;
    }
    return out;
  }
  if (node.type === "UnaryExpression") {
    const value = literalNodeValue(node.argument);
    if (typeof value !== "number") return undefined;
    if (node.operator === "-") return -value;
    if (node.operator === "+") return value;
  }
  if (node.type === "Identifier") {
    if (node.name === "undefined") return undefined;
    if (node.name === "NaN") return Number.NaN;
    if (node.name === "Infinity") return Infinity;
  }
  return undefined;
}

/* Render-path guard: reject non-literal attribute expressions                */

const attrExprError = (name: string) =>
  new Error(
    `Disallowed MDX attribute expression for "${name}": only literal values ` +
      `(strings, numbers, booleans, arrays, objects) are permitted in plans, ` +
      `not executable expressions.`,
  );

/** Throw unless `node` is a static JSON-literal estree node (the block wire
 * format). Anything that can execute — calls, sequences, functions, member
 * access, arbitrary identifiers — is rejected. */
function assertLiteralNode(name: string, node: EstreeNode | null | undefined): void {
  if (!node) return; // array holes / omitted values are inert
  switch (node.type) {
    case "Literal":
      return;
    case "TemplateLiteral":
      if ((node.expressions?.length ?? 0) > 0) throw attrExprError(name);
      return;
    case "ArrayExpression":
      for (const element of node.elements ?? []) assertLiteralNode(name, element);
      return;
    case "ObjectExpression":
      for (const property of node.properties ?? []) {
        if (property.type !== "Property" || property.computed) throw attrExprError(name);
        const key = property.key;
        if (key?.type !== "Identifier" && key?.type !== "Literal") throw attrExprError(name);
        assertLiteralNode(name, property.value as EstreeNode | undefined);
      }
      return;
    case "UnaryExpression":
      if (node.operator === "-" || node.operator === "+" || node.operator === "!") {
        assertLiteralNode(name, node.argument);
        return;
      }
      throw attrExprError(name);
    case "Identifier":
      if (node.name === "undefined" || node.name === "NaN" || node.name === "Infinity") return;
      throw attrExprError(name);
    default:
      throw attrExprError(name);
  }
}

/**
 * Assert an MDX attribute-value expression is a static literal (the JSON wire format)
 * using the parse path's estree shapes, so `code={fetch(...)}` and IIFE tricks throw.
 * Fails closed: missing estree or anything but one expression statement is rejected.
 */
export function assertLiteralAttributeExpression(name: string, value: MdxAttrExpression): void {
  const body = (value.data as { estree?: EstreeNode } | undefined)?.estree?.body;
  const statement = body?.[0];
  if (!body || body.length !== 1 || statement?.type !== "ExpressionStatement") {
    throw attrExprError(name);
  }
  assertLiteralNode(name, statement.expression);
}
