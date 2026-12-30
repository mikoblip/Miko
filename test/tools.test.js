import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, symlink, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalTools, executeLocalCommand } from "../src/tools.js";

test("local commands require approval before execution", async () => {
  let started = false;
  const result = await executeLocalCommand(
    { program: "git", args: ["status"] },
    {
      root: process.cwd(),
      confirm: async () => false,
      run: async () => {
        started = true;
        return { stdout: "", stderr: "" };
      },
    },
  );

  assert.match(result, /declined/i);
  assert.equal(started, false);
});

test("local commands pass arguments directly without a shell", async () => {
  let observed;
  const result = await executeLocalCommand(
    { program: "git", args: ["status", "--short"] },
    {
      root: process.cwd(),
      confirm: async () => true,
      run: async (...args) => {
        observed = args;
        return { stdout: "clean", stderr: "" };
      },
    },
  );

  assert.equal(result, "clean");
  assert.deepEqual(observed[0], "git");
  assert.deepEqual(observed[1], ["status", "--short"]);
  assert.equal(observed[2].shell, undefined);
});

test("workspace file tools reject paths and symlinks that escape the root", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "miko-tools-"));
  const outside = await mkdtemp(join(tmpdir(), "miko-outside-"));
  t.after(async () => {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  });
  await writeFile(join(outside, "secret.txt"), "not in workspace");
  await symlink(outside, join(root, "external"));

  const tools = createLocalTools({
    root,
    confirm: async () => false,
  });

  await assert.rejects(() => tools.read_file({ path: "../secret.txt" }), /inside the current workspace/);
  await assert.rejects(() => tools.read_file({ path: "external/secret.txt" }), /inside the current workspace/);
  await assert.rejects(() => tools.list_files({ path: "external" }), /inside the current workspace/);
});

test("file tools can read and list workspace content", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "miko-workspace-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "src"));
  await writeFile(join(root, "src", "hello.txt"), "hello");

  const tools = createLocalTools({ root, confirm: async () => false });
  assert.equal(await tools.read_file({ path: "src/hello.txt" }), "hello");
  assert.match(await tools.list_files({ path: "src" }), /file hello\.txt/);
});

test("commands outside the allowlist are rejected", async () => {
  await assert.rejects(
    () =>
      executeLocalCommand(
        { program: "sh", args: ["-c", "echo unsafe"] },
        { root: process.cwd(), confirm: async () => true },
      ),
    /not an allowed command/,
  );
});
