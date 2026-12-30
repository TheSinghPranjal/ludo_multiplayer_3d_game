import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

import '../data/profile.dart';

/// Carries text to and from the 3D game. The app uses a WebView; tests use a fake.
abstract class GameHost {
  Widget view();
  Future<void> start(void Function(String message) onMessage);
  Future<void> send(String json);
}

class WebViewHost implements GameHost {
  late final WebViewController _c;
  bool _built = false;

  @override
  Widget view() => _built ? WebViewWidget(controller: _c) : const SizedBox.expand();

  @override
  Future<void> start(void Function(String) onMessage) async {
    final apple = WebViewPlatform.instance is WebKitWebViewPlatform;
    _c = WebViewController.fromPlatformCreationParams(apple
        ? WebKitWebViewControllerCreationParams(allowsInlineMediaPlayback: true, mediaTypesRequiringUserAction: const {})
        : const PlatformWebViewControllerCreationParams());
    await _c.setJavaScriptMode(JavaScriptMode.unrestricted);
    await _c.setBackgroundColor(const Color(0xFF0B2A30));
    await _c.addJavaScriptChannel('FlutterBridge', onMessageReceived: (m) => onMessage(m.message));
    // The game is one local file. Nothing else may ever load in this view.
    await _c.setNavigationDelegate(NavigationDelegate(
        onNavigationRequest: (r) => r.url.startsWith('file:') || r.url == 'about:blank' ? NavigationDecision.navigate : NavigationDecision.prevent));
    final platform = _c.platform;
    if (platform is AndroidWebViewController) await platform.setMediaPlaybackRequiresUserGesture(false);
    if (platform is WebKitWebViewController) await platform.setAllowsBackForwardNavigationGestures(false);
    await _c.loadFlutterAsset('assets/game/index.html');
    _built = true;
  }

  @override
  Future<void> send(String json) => _c.runJavaScript('window.LudoBridge&&LudoBridge.receive(${jsonEncode(json)})');
}

enum GamePhase { loading, menu, playing, results, failed }

/// Talks to the 3D game over protocol version 1. See docs/BRIDGE.md.
class GameBridge extends ChangeNotifier {
  GameBridge(this.profile, this.host);

  final Profile profile;
  final GameHost host;
  GamePhase phase = GamePhase.loading;
  double progress = 0;
  String tier = '', problem = '';
  MatchResult? result;
  List<String> news = const [];

  Future<void> start() async {
    try {
      await host.start(_receive);
    } catch (e) {
      problem = '$e';
      _go(GamePhase.failed);
      return;
    }
    notifyListeners();
  }

  void _go(GamePhase p) {
    phase = p;
    notifyListeners();
  }

  void _send(String type, [Map<String, dynamic> data = const {}]) =>
      unawaited(host.send(jsonEncode({'v': 1, 'type': type, ...data})).catchError((Object e) => _log('Bridge: $e')));

  void _receive(String raw) {
    final Map<String, dynamic> m;
    try {
      m = jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return;
    }
    if (m['v'] != 1) return;
    try {
      _handle(m);
    } catch (e) {
      _log('Bridge message ${m['type']} was refused: $e');
    }
  }

  // debugPrint also writes to the device log in release builds, so it is limited to debug here.
  static void _log(String text) {
    if (kDebugMode) debugPrint(text);
  }

  void _handle(Map<String, dynamic> m) {
    switch (m['type']) {
      case 'hello':
        phase = GamePhase.loading;
        progress = 0;
        _send('init', {'settings': profile.settings, 'autoTier': profile.autoTier, 'seenIntro': profile.introDay});
      case 'loading':
        progress = (m['progress'] as num).toDouble();
        notifyListeners();
      case 'ready':
        tier = m['tier'] as String;
        _go(GamePhase.menu);
      case 'save':
        profile.savedMatch = m['state'] as String?;
        profile.commit(quiet: true);
      case 'intro':
        profile.introDay = m['day'] as String;
        profile.commit(quiet: true);
      case 'over':
        result = MatchResult(m['result'] as Map<String, dynamic>);
        news = [for (final u in profile.record(result!)) u.id];
        _go(GamePhase.results);
      case 'menu':
        profile.commit();
        _go(GamePhase.menu);
      case 'settings':
        (m['settings'] as Map<String, dynamic>).forEach((k, v) => profile.settings[k] = v as Object);
        profile.commit();
      case 'tier':
        profile.autoTier = m['tier'] as String;
        profile.commit(quiet: true);
      case 'haptic':
        if (profile.settings['haptics'] == true) {
          unawaited(switch (m['kind']) {
            'heavy' => HapticFeedback.heavyImpact(),
            'medium' => HapticFeedback.mediumImpact(),
            _ => HapticFeedback.selectionClick(),
          });
        }
      case 'failed':
        problem = m['message'] as String? ?? '';
        _go(GamePhase.failed);
      case 'error':
        _log('3D game: ${m['code'] ?? m['message']}');
        if (m['code'] == 'bad_save') {
          profile.savedMatch = null;
          profile.commit();
          _go(GamePhase.menu);
        }
    }
  }

  void play(int first) {
    _send('start', {'config': profile.matchConfig(first)});
    _go(GamePhase.playing);
  }

  void resume() {
    final s = profile.savedMatch;
    if (s == null) return;
    _send('resume', {'state': s});
    _go(GamePhase.playing);
  }

  void playOn() {
    _send('playOn');
    _go(GamePhase.playing);
  }

  void view(String name) => _send('view', {'view': name});
  void previewRoll() => _send('rollPreview');
  void back() => _send('back');
  void sleep(bool on) => _send('sleep', {'on': on});
  void apply(String key, Object value) {
    profile.set(key, value);
    _send('settings', {'settings': {key: value}});
  }

  /// Quality changes rebuild the 3D world. The saved match is kept.
  void reload() {
    profile.autoTier = '';
    profile.commit(quiet: true);
    _send('reload');
    _go(GamePhase.loading);
  }

  void leaveResults() {
    view('home');
    _go(GamePhase.menu);
  }
}
