export function getId(id: string | string[] | undefined): number {
  if (!id) return 0;
  if (typeof id === "string") return parseInt(id);
  return parseInt(id[0] ?? "0");
}
