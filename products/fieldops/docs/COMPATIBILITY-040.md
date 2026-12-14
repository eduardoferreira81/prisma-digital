# Runtime compatibility and build verification

The frozen 0.3.0 migration suite reproduced the audit failure on the official Node.js **22.16.0 Linux x64** executable (release archive matched the publisher checksum). The failure is a temporal dead zone at top-level CommonJS destructuring of an ESM export, not a migration data failure. The same initialization order fails on Node 22.16.0 with this acyclic graph:

```js
// shared.mjs
export const marker = 7;

// bridge.cjs
const {marker} = require("./shared.mjs");
module.exports = {marker};

// probe.mjs
import bridge from "./bridge.cjs";
import {marker} from "./shared.mjs";
console.log(bridge.marker, marker);
```

Running `node probe.mjs` failed before evaluation of the constant under 22.16.0 but printed `7 7` under 24.24.0. It is not necessary to add a reverse edge or relax any migration assertion to reproduce the problem. The production fix removes the synchronous mixed-module path: the desktop loads CommonJS compiled from the **same ESM domain sources**, with no application-maintained copy of validation logic. The compiled artifact, entry point, input SHA-256 list, source generator and verifier are included. The build checks both inputs and output; any mismatch refuses packaging. Regenerate with the pinned esbuild 0.27.3 (`ESBUILD_BINARY=/path/to/esbuild node scripts/build-validators.cjs`). The compiler is a build tool, not a runtime dependency.

```sh
node scripts/verify-validators.cjs
node --test tests/*.test.mjs
node --no-experimental-require-module --test tests/module-interop-040.test.mjs tests/migration-030.test.mjs
```

No encryption algorithm, backup envelope or policy was changed. The legacy protected archive, storage validation, fault injection and rollback tests remain. Check `qa/040-node22-original-failure.log` for the actual reproduction and the final logs for results. Absolute paths in tool-generated test logs are only build context.

The [official Electron 45.7.0 release](https://releases.electronjs.org/release/v45.7.0) specifies embedded **Node 24.23.0**. The matching official Linux x64 Electron binary was also executed to verify the version and run the assertions. The Windows runtime payload matches the pinned official x64 archive, then the packaging fuses are applied: its RunAsNode and inspector entry points remain disabled. The separate Linux QA executable runs in Node mode solely to test the embedded engine; that is not execution of the packaged Windows installer or proof of Windows behavior.
