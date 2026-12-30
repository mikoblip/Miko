import { execFile } from "node:child_process";
import { realpath, readdir, readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { isAbsolute, relative, resolve, sep } from "node:path";

const execFileAsync = promisify(execFile);
const MAX_FILE_BYTES = 64 * 1024;
const MAX_OUTPUT_BYTES = 256 * 1024;
const ALLOWED_PROGRAMS = new Set([
  "cargo",
  "git",
  "go",
  "make",
  "node",
  "npm",
  "pnpm",
  "python3",
  "pytest",
  "yarn",
]);

async function resolveWorkspacePath(root, requestedPath = ".") {
  if (typeof requestedPath !== "string" || requestedPath.includes("\0")) {
    throw new Error("Path must be a valid string.");
  }

  const absolutePath = resolve(root, requestedPath);
  const pathFromRoot = relative(root, absolutePath);
  if (pathFromRoot === ".." || pathFromRoot.startsWith(`..${sep}`) || isAbsolute(pathFromRoot)) {
    throw new Error("Path must stay inside the current workspace.");
  }

  const realPath = await realpath(absolutePath);
  const realPathFromRoot = relative(root, realPath);
  if (
    realPathFromRoot === ".." ||
    realPathFromRoot.startsWith(`..${sep}`) ||
    isAbsolute(realPathFromRoot)
  ) {
    throw new Error("Path must stay inside the current workspace.");
  }

  return realPath;
}

export async function executeLocalCommand(
  { program, args },
  { root, confirm, run = execFileAsync },
) {
  if (!ALLOWED_PROGRAMS.has(program)) {
    throw new Error(`"${program}" is not an allowed command.`);
  }
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string")) {
    throw new Error("Command arguments must be an array of strings.");
  }
  if (args.length > 40 || args.some((arg) => arg.length > 2000)) {
    throw new Error("Command arguments exceed the allowed size.");
  }

  const approved = await confirm(program, args);
  if (!approved) return "Command declined. No process was started.";

  const result = await run(program, args, {
    cwd: root,
    timeout: 30_000,
    maxBuffer: MAX_OUTPUT_BYTES,
    windowsHide: true,
  });
  return [result.stdout, result.stderr].filter(Boolean).join("\n") || "(Command completed with no output.)";
}

export function createLocalTools({ root, confirm, runCommand }) {
  return {
    async list_files({ path = "." }) {
      const directory = await resolveWorkspacePath(root, path);
      const entries = await readdir(directory, { withFileTypes: true });
      return entries
        .map((entry) => `${entry.isDirectory() ? "dir " : "file"} ${entry.name}`)
        .join("\n") || "(Directory is empty.)";
    },

    async read_file({ path }) {
      const filePath = await resolveWorkspacePath(root, path);
      const contents = await readFile(filePath);
      if (contents.byteLength > MAX_FILE_BYTES) {
        throw new Error(`File exceeds the ${MAX_FILE_BYTES}-byte read limit.`);
      }
      return contents.toString("utf8");
    },

    async run_local_command({ program, args = [] }) {
      return executeLocalCommand({ program, args }, { root, confirm, run: runCommand });
    },
  };
}

export const toolDefinitions = [
  {
    type: "function",
    function: {
      name: "list_files",
      description: "List files and folders inside the current workspace.",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Workspace-relative directory path." } },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a UTF-8 text file inside the current workspace (up to 64 KB).",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Workspace-relative file path." } },
        required: ["path"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_local_command",
      description:
        "Run an allowed local development command in the workspace. The user must approve each command.",
      parameters: {
        type: "object",
        properties: {
          program: {
            type: "string",
            enum: [...ALLOWED_PROGRAMS],
            description: "Executable name; shell interpreters are not allowed.",
          },
          args: {
            type: "array",
            items: { type: "string" },
            description: "Arguments passed directly to the executable without a shell.",
          },
        },
        required: ["program"],
        additionalProperties: false,
      },
    },
  },
];
