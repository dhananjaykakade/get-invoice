import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../TODO.md", import.meta.url), "utf8");
const statuses = new Set(["NOT STARTED", "IN PROGRESS", "BLOCKED", "TESTING", "COMPLETED"]);

function validate(markdown) {
  const graph = new Map();
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith("|") || line.startsWith("| ---") || line.startsWith("| ID |")) continue;
    const fields = line.split("|").slice(1, -1).map((field) => field.trim());
    assert.equal(fields.length, 6);
    const [id, description, priority, status, dependencies, acceptance] = fields;
    assert.match(id, /^[A-Z]+-\d+$/);
    assert.ok(!graph.has(id), `duplicate ID ${id}`);
    assert.ok(description && acceptance);
    assert.match(priority, /^P[012]$/);
    assert.ok(statuses.has(status), `unknown status ${status}`);
    graph.set(id, dependencies === "—" ? [] : dependencies.split(", "));
  }
  assert.ok(graph.size > 0);
  const complete = new Set();
  function visit(id, path) {
    assert.ok(graph.has(id), `unknown dependency ${id}`);
    assert.ok(!path.has(id), `cycle at ${id}`);
    if (complete.has(id)) return;
    for (const other of graph.get(id)) visit(other, new Set([...path, id]));
    complete.add(id);
  }
  for (const id of graph.keys()) visit(id, new Set());
}

test("tracker has valid tasks and an acyclic dependency graph", () => validate(source));

const row = (id, dep) => `| ${id} | Task | P0 | NOT STARTED | ${dep} | Observable outcome |`;
test("catches unknown dependencies", () => {
  assert.throws(() => validate(row("A-01", "B-01")), /unknown dependency/);
});
test("catches cycles", () => {
  assert.throws(() => validate([row("A-01", "B-01"), row("B-01", "A-01")].join("\n")), /cycle/);
});
test("catches duplicate IDs", () => {
  assert.throws(() => validate([row("A-01", "—"), row("A-01", "—")].join("\n")), /duplicate ID/);
});
