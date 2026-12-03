# Start the Project Locally

## Prerequisites

- [Bun](https://bun.sh/) installed
- A terminal opened in the project directory

## Install Dependencies

From the project directory, install the dependencies recorded in `bun.lock`:

```powershell
bun install --frozen-lockfile
```

Run this after cloning the project or whenever dependencies need to be restored.

## Start the Development Server

```powershell
bun run dev -- --host 127.0.0.1
```

When Vite reports that it is ready, open the local address it prints. The default
address is:

<http://127.0.0.1:8080/>

If that port is unavailable, use the address shown in the terminal.

## Stop the Server

Return to the terminal running the server and press **Ctrl+C**.
