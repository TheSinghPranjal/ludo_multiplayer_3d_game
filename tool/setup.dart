// One-time setup: creates the Android and iOS projects and applies this game's settings.
//   dart tool/setup.dart [--org com.yourname]
import 'dart:io';

Future<void> main(List<String> args) async {
  final at = args.indexOf('--org'), org = at >= 0 && at + 1 < args.length ? args[at + 1] : 'com.lanternludo';
  if (!File('pubspec.yaml').existsSync()) fail('Run this from the lantern_ludo folder.');
  final flutter = Platform.isWindows ? 'flutter.bat' : 'flutter';
  await run(flutter, ['create', '--platforms=android,ios', '--project-name', 'lantern_ludo', '--org', org, '.']);

  // flutter create adds a sample test for a counter app that does not exist here.
  final sample = File('test/widget_test.dart');
  if (sample.existsSync() && sample.readAsStringSync().contains('Counter')) sample.deleteSync();

  edit('android/app/src/main/AndroidManifest.xml', (s) {
    s = s.replaceFirst(RegExp(r'android:label="[^"]*"'), 'android:label="Lantern Ludo"');
    if (!s.contains('android.permission.VIBRATE')) {
      s = s.replaceFirst('<application', '<uses-permission android:name="android.permission.VIBRATE"/>\n    <uses-feature android:glEsVersion="0x00030000" android:required="true"/>\n    <application');
    }
    return s;
  });
  edit('ios/Runner/Info.plist', (s) {
    s = s.replaceFirst(RegExp(r'<key>CFBundleDisplayName</key>\s*<string>[^<]*</string>'), '<key>CFBundleDisplayName</key>\n\t<string>Lantern Ludo</string>');
    if (!s.contains('UIStatusBarHidden')) s = s.replaceFirst('</dict>\n</plist>', '\t<key>UIStatusBarHidden</key>\n\t<true/>\n</dict>\n</plist>');
    return s;
  });

  for (final d in Directory('tool/icons/android').listSync().whereType<Directory>()) {
    final name = d.uri.pathSegments.where((p) => p.isNotEmpty).last, to = Directory('android/app/src/main/res/$name');
    to.createSync(recursive: true);
    File('${d.path}/ic_launcher.png').copySync('${to.path}/ic_launcher.png');
  }
  final ios = Directory('ios/Runner/Assets.xcassets/AppIcon.appiconset');
  if (ios.existsSync()) {
    for (final f in ios.listSync().whereType<File>().where((f) => f.path.endsWith('.png'))) {
      f.deleteSync();
    }
    File('tool/icons/icon_1024.png').copySync('${ios.path}/icon_1024.png');
    File('${ios.path}/Contents.json').writeAsStringSync('{"images":[{"filename":"icon_1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}\n');
  }
  await run(flutter, ['pub', 'get']);
  stdout.writeln('\nReady. Connect a phone and run:\n  flutter run --release\n');
}

Future<void> run(String cmd, List<String> args) async {
  stdout.writeln('> $cmd ${args.join(' ')}');
  final p = await Process.start(cmd, args, mode: ProcessStartMode.inheritStdio, runInShell: Platform.isWindows);
  if (await p.exitCode != 0) fail('$cmd ${args.first} did not finish.');
}

void edit(String path, String Function(String) change) {
  final f = File(path);
  if (f.existsSync()) f.writeAsStringSync(change(f.readAsStringSync()));
}

Never fail(String why) {
  stderr.writeln('Setup stopped: $why');
  exit(1);
}
