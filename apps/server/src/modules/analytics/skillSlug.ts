// "C++" -> "c-plus-plus", "C#" -> "c-sharp", "Node.js" -> "node-js": keeps languages that differ only by symbols apart
export const skillSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/\+/g, "-plus")
    .replace(/#/g, "-sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
