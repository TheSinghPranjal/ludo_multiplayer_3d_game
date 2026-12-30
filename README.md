# Ludo Multiplayer 3D

A 3D Ludo game for Android and iOS. Flutter runs the app, menus, saves and stats. A Three.js world inside a WebView runs the match. Everything works offline.

## Run it on a phone
You need Flutter 3.44 or newer.
```
cd lantern_ludo
dart tool/setup.dart --org com.yourname
flutter run --release
```
Judge speed only with `--release`. Debug builds are much slower. Choose `--org` carefully: it becomes the permanent app ID in the stores.

## Build for the stores
```
flutter build appbundle    # Android. Set up a signing key first: docs.flutter.dev/deployment/android
flutter build ipa          # iOS. Needs a Mac with Xcode and an Apple developer account
```
Icons are in `tool/icons` and `store`. Check that the name "Ludo Multiplayer 3D" is free before you publish.

## Where things are
| Folder | What |
|---|---|
| `lib/` | Flutter app: screens, saved profile, bridge |
| `game/src/engine` | Ludo rules, fair dice, computer players. Pure JavaScript |
| `game/src/world` | 3D world: board, tokens, lagoon, water, plants, light, camera |
| `game/src/match.js` | Turns rule events into animation |
| `assets/game/index.html` | The built 3D game that ships in the app |

## Change the 3D game
```
cd game
npm install
npm test          # rules, fairness, 2,000 random matches
npm run build     # then copy dist/index.html to ../assets/game/index.html
npm run throws    # records new dice throws
```
Quick edits: colours in `world/shared.js`, sun and look in `world/stage.js`, computer strength in `engine/ai.js`, match lengths and rules in `engine/rules.js`.

## Test the Flutter side
`flutter test`
