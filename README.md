# capq

Queue caption jobs for a folder of images and track each job in one JSON file.

```sh
node --experimental-strip-types src/cli.ts add img/ --store q.json
```

```
3f9c1a72b4 queued  img/hero.png
6a0d5c2e11 queued  img/team.jpg
```

## How it works

Every source path becomes a job with a short hash id, a state, an attempt count and timestamps.
Jobs move forward only: `queued` to `running`, `running` to `done` or `failed`, and a failed job can go back to `queued` for a retry.
The store is written through a temporary file plus rename, so a crash mid-write leaves the previous file intact.

## Commands

| Command | Effect |
| --- | --- |
| `add <source...>` | queue one job per path, skipping paths already in the store |
| `list` | print every job as `id state source` |
| `status <ref> <state>` | move a job; ref matches id, full path or basename |
| `stats` | count jobs per state |

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--store <path>` | `capq.json` | store file to read and write |
| `--status <state>` | unset | filter `list` output |
| `--note <text>` | empty | note copied onto newly added jobs |
| `--json` | off | print arrays and summaries as JSON |

## Exit codes

| Code | When |
| --- | --- |
| `0` | command finished |
| `1` | runtime failure, such as an invalid state change or unreadable store |
| `2` | bad usage, such as a missing argument or unknown state |

## Examples

Queue a batch and inspect it:

```sh
node --experimental-strip-types src/cli.ts add img/ --store q.json --note "batch one"
node --experimental-strip-types src/cli.ts list --status queued --store q.json
```

Mark progress as workers report back:

```sh
node --experimental-strip-types src/cli.ts status hero.png running --store q.json
node --experimental-strip-types src/cli.ts stats --json --store q.json
```

Requeue a failed job so a worker picks it up again:

```sh
node --experimental-strip-types src/cli.ts status hero.png queued --store q.json
```

## Project layout

```
src/store.ts   load, validate and atomically save the JSON store
src/queue.ts   job creation, state transitions, lookup and counts
src/cli.ts     argument parsing and command dispatch
tests/         node:test suites
```

## Development and tests

Node 22.6 or newer is required because the sources run through type stripping.

```sh
npm test
```

## Limitations

The store is a single JSON file with no locking, so two writers on the same file can overwrite each other.
Job ids depend on insertion order and are not globally unique across stores.

MIT licensed.
