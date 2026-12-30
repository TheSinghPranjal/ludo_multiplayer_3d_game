# Bridge between Flutter and the 3D game, version 1

Every message is JSON with `v: 1` and a `type`. Messages with another version are ignored.

**Game to app** (JavaScript channel `FlutterBridge`)

| Type | Fields | Meaning |
|---|---|---|
| `hello` | | The page is running. Reply with `init` |
| `loading` | `progress` 0 to 1 | World building progress |
| `ready` | `tier` | Menus can open |
| `save` | `state` (string or null) | Sent after every rule step, before anything animates |
| `intro` | `day` | The full opening flight was shown today |
| `over` | `result` | Match finished: places and stats per player |
| `menu` | | Player saved and quit |
| `paused` | | Pause panel opened |
| `settings` | `settings` | A setting changed inside the match |
| `haptic` | `kind`: light, medium, heavy | Vibrate |
| `tier` | `tier` | The device was slow. Start with this quality next time |
| `failed` | `message` | 3D could not start |
| `error` | `code` or `message` | `bad_save` means the saved match was refused |

**App to game** (`LudoBridge.receive(json)`)

| Type | Fields |
|---|---|
| `init` | `settings`, `autoTier`, `seenIntro` |
| `start` | `config`: `mode`, `rules`, `first`, `players[4]` |
| `resume` | `state` |
| `playOn` | |
| `view` | `view`: home, shelf |
| `settings` | changed `settings` |
| `rollPreview`, `back`, `reload` | |
| `sleep` | `on` |
