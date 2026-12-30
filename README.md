# Miko CLI Agent

Miko is a lightweight, interactive CLI assistant for local development workflows. It can inspect files in the current workspace and propose development commands, but it never starts a command without your explicit approval.

## Features

- Works with OpenAI-compatible Chat Completions APIs.
- Reads and lists files only inside the workspace where it was started.
- Runs an allowlist of development executables without invoking a shell.
- Requests a separate approval for every command.
- Uses only Node.js built-ins; no package installation is required.

## Requirements

- Node.js 20 or newer.
- An API key for the model provider you choose.

## Quick start

```bash
git clone https://github.com/mikoblip/Miko.git
cd Miko
export MIKO_API_KEY="your-api-key"
npm start
```

On Windows PowerShell, set the key with:

```powershell
$env:MIKO_API_KEY = "your-api-key"
npm start
```

Miko starts in the current directory. Enter a request at the `You>` prompt and type `/exit` to quit.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `MIKO_API_KEY` | Required | API key sent as a bearer token. |
| `MIKO_BASE_URL` | `https://api.openai.com/v1` | API base URL; Miko appends `/chat/completions`. |
| `MIKO_MODEL` | `gpt-4.1-mini` | Model name passed to the API. |

For example, point Miko at an OpenAI-compatible service by setting `MIKO_BASE_URL`, `MIKO_MODEL`, and `MIKO_API_KEY` to that provider's values.

## Available tools

- **`list_files`** lists entries in a workspace directory.
- **`read_file`** reads UTF-8 files up to 64 KB.
- **`run_local_command`** runs one approved executable with its arguments passed directly (no shell).

Allowed executables are `cargo`, `git`, `go`, `make`, `node`, `npm`, `pnpm`, `python3`, `pytest`, and `yarn`. Each proposed command is shown with its working directory. Type `yes` to run it; any other response declines it.

## Safety notes

File-reading tools prevent paths and symlinks from escaping the workspace. Command approval is a review step, **not a security sandbox**: approved programs run with your operating-system permissions, and may read or change files or access the network. Inspect every command and its arguments before approving it. Do not approve commands you do not understand, and do not use Miko with untrusted model endpoints or credentials you cannot share with that provider.

Miko does not execute tools automatically, and it does not provide isolation from other processes running under your account.

## Development

Run the test suite with:

```bash
npm test
```

Start Miko from the project directory you want it to work in:

```bash
npm start
```

## License

No license has been specified yet. Add a license before redistributing this project.
