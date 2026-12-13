/**
 * Traduce un ID de causa a texto legible buscando en los namespaces i18n:
 *  - dining.causes.*
 *  - kitchen.spoiled_causes.*
 *  - kitchen.surplus_causes.*
 *
 * Diseñado para usarse desde los generadores de PDF/XLSX (que reciben el
 * objeto `messages` crudo vía `getMessages` de next-intl/server).
 *
 * Si el causeId no existe en ningún namespace, devuelve el propio ID como
 * fallback. Esto evita romper exportaciones con IDs heredados del seed.
 */
export type CauseType =
  | "dining"
  | "kitchen_spoiled"
  | "kitchen_surplus"
  | "unknown";

type MessageNode = string | { [key: string]: MessageNode };

function readPath(messages: MessageNode, path: string[]): string | null {
  let cur: MessageNode = messages;
  for (const key of path) {
    if (typeof cur !== "object" || cur === null) return null;
    cur = cur[key];
    if (cur === undefined) return null;
  }
  return typeof cur === "string" ? cur : null;
}

export function translateCause(
  causeId: string,
  messages: MessageNode,
  preferredType?: CauseType
): string {
  const namespaces: Array<{ type: CauseType; path: string[] }> = [
    { type: "dining", path: ["dining", "causes", causeId] },
    { type: "kitchen_spoiled", path: ["kitchen", "spoiled_causes", causeId] },
    { type: "kitchen_surplus", path: ["kitchen", "surplus_causes", causeId] },
  ];

  // Si conocemos el tipo, priorizamos ese namespace
  const ordered = preferredType
    ? [
        ...namespaces.filter((n) => n.type === preferredType),
        ...namespaces.filter((n) => n.type !== preferredType),
      ]
    : namespaces;

  for (const ns of ordered) {
    const value = readPath(messages, ns.path);
    if (value) return value;
  }

  return causeId;
}

export function translateCauseTypeLabel(
  type: CauseType,
  messages: MessageNode
): string {
  const path = {
    dining: ["reports", "xlsx", "cause_type_dining"],
    kitchen_spoiled: ["reports", "xlsx", "cause_type_kitchen_spoiled"],
    kitchen_surplus: ["reports", "xlsx", "cause_type_kitchen_surplus"],
    unknown: ["reports", "xlsx", "cause_type_dining"],
  }[type];
  return readPath(messages, path) ?? type;
}
