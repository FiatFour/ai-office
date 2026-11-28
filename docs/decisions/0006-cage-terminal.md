# 0006. A person's terminal runs only inside a cage

## Decision

`GET /api/terminal?cage=<id>` upgrades to a WebSocket that runs `<engine> exec -it <container> tmux ...` under node-pty. `SandboxDriver.attachTerminal` is the only maker of that command. The id is looked up in the cages this HQ started, and nothing else the page sends reaches the command line.

HQ refuses the upgrade unless `Host` is its own, `Origin` is present and matches it, and HQ is writable. `--demo` has no terminal.

The stream closes when the shell ends, when the engine stops the container, and when HQ releases the cage. HQ logs and stores nothing that passes through.

The canvas offers a shell in the repo and in any folder. Both are shells on the host, so neither is built.

## node-pty

HQ uses `node-pty` 1.2.0-beta.18, published by Microsoft. This settles the package question of issue 9. The stable 1.1.0 has no Linux binary and needs a C++ compiler. `@lydell/node-pty`, which the P0-5 spike used, is a third-party repackaging. The beta ships binaries for Linux, macOS and Windows on x64 and arm64, so its install script is switched off in `pnpm-workspace.yaml`. It adds about 7 MB of download and 27 MB on disk, with all six platforms in one package. It has no musl binary. HQ loads it on the first terminal, so a machine that cannot load it still runs everything else.

## Why the browser side copies xterm's styles

HQ serves `style-src 'self'`, which refuses the `<style>` elements xterm writes. The screen copies their text into a constructed style sheet. The policy is unchanged. A 24-bit colour, which xterm sets as a `style` attribute, stays refused. tmux does not send one for `TERM=xterm-256color`.

## Limits

- The shell runs as the same user as the agent in that cage. The agent can read what a person types and sees.
- The cage holds its login. A person can print it.
- tmux keeps the screen and 2000 lines of scrollback in the cage's memory until the cage stops. The shell writes no history file. Other programs may write their own.
- HQ has no user accounts. Any local process that can reach its port, and can send a matching `Host` and `Origin`, can open a terminal, as it can already start and stop cages.
- Requests from the shell go through the egress proxy under the worker's name, so denied ones count toward that worker's pause.
- If HQ is killed, the tmux client stays attached in the cage until the cage stops.
