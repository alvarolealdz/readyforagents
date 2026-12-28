# readyforagents CLI

Checks a public HTTPS domain with [Ready for Agents](https://readyforagents.dev/) and prints its 0–100 public signal score, report link and badge URL. The scan runs on readyforagents.dev, so only check public domains; free rate limits apply.

This package is not yet published to npm. Run it with Node.js 20 or later from the repository root:

```sh
node packages/cli/cli.mjs example.com --min-score 25
```

Once published: `npx readyforagents example.com`.

Options: `--min-score <0-100>`, `--json`. Exit codes: 0 success, 1 score below the minimum, 2 error.

## GitHub Action

Pin a full commit SHA from this repository that contains the root action.yml:

```yaml
- uses: alvarolealdz/readyforagents@<commit-sha>
  with:
    domain: example.com
    min-score: 25 # optional
```

Outputs: `score`, `report-url`. Runners need Node 20 or later on `PATH`.
