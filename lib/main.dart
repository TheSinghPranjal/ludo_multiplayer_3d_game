import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'data/profile.dart';
import 'game/bridge.dart';
import 'screens/shell.dart';
import 'widgets/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  final view = WidgetsBinding.instance.platformDispatcher.views.first;
  final phone = view.physicalSize.shortestSide / view.devicePixelRatio < 600;
  if (phone) await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final profile = await Profile.load();
  runApp(LudoApp(bridge: GameBridge(profile, WebViewHost())));
}

class LudoApp extends StatelessWidget {
  const LudoApp({super.key, required this.bridge});
  final GameBridge bridge;
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Ludo Multiplayer 3D',
        debugShowCheckedModeBanner: false,
        theme: ludoTheme(),
        // Very large system text still has to fit a phone, so growth is capped rather than ignored.
        builder: (context, child) => MediaQuery.withClampedTextScaling(maxScaleFactor: 1.4, child: child!),
        home: Shell(bridge: bridge),
      );
}
