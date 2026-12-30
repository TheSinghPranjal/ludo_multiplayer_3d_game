import 'package:flutter/material.dart';

import '../data/rules.dart';
import '../game/bridge.dart';
import '../widgets/controls.dart';
import '../widgets/theme.dart';
import 'collection.dart';
import 'home.dart';
import 'how_to_play.dart';
import 'results.dart';
import 'settings.dart';
import 'setup.dart';
import 'stats.dart';

enum Page { home, setup, collection, stats, settings, howTo }

/// One live 3D world sits behind every screen. During a match only the game itself is on screen,
/// because drawing Flutter widgets over a WebView costs frames.
class Shell extends StatefulWidget {
  const Shell({super.key, required this.bridge});
  final GameBridge bridge;
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  Page _page = Page.home;
  late final AppLifecycleListener _life;
  GameBridge get _b => widget.bridge;

  @override
  void initState() {
    super.initState();
    _life = AppLifecycleListener(onHide: () => _b.sleep(true), onShow: () => _b.sleep(false));
    WidgetsBinding.instance.addPostFrameCallback((_) => _b.start());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Pictures are decoded behind the loading bar, so menus never pop in.
    for (final t in tokenStyles) {
      for (var i = 0; i < 4; i++) {
        precacheImage(AssetImage('assets/images/token_${t.id}_$i.png'), context);
      }
    }
    for (final d in diceStyles) {
      precacheImage(AssetImage('assets/images/die_${d.id}.png'), context);
    }
  }

  @override
  void dispose() {
    _life.dispose();
    super.dispose();
  }

  void _open(Page p) {
    setState(() => _page = p);
    _b.view(p == Page.collection ? 'shelf' : 'home');
  }

  void _back() {
    switch (_b.phase) {
      case GamePhase.playing:
        _b.back();
      case GamePhase.results:
        _page = Page.home;
        _b.leaveResults();
      case _:
        if (_page != Page.home) _open(Page.home);
    }
  }

  Widget _screen() => switch (_b.phase) {
        GamePhase.playing => const SizedBox.shrink(),
        GamePhase.loading => _Loading(progress: _b.progress),
        GamePhase.failed => _Failed(bridge: _b),
        GamePhase.results => ResultsScreen(bridge: _b, onMenu: _back, onRematch: () => startMatch(_b)),
        GamePhase.menu => switch (_page) {
            Page.home => HomeScreen(bridge: _b, open: _open),
            Page.setup => SetupScreen(profile: _b.profile, onBack: _back, onStart: () {
                _page = Page.home;
                startMatch(_b);
              }),
            Page.collection => CollectionScreen(bridge: _b, onBack: _back),
            Page.stats => StatsScreen(profile: _b.profile, onBack: _back),
            Page.settings => SettingsScreen(bridge: _b, onBack: _back),
            Page.howTo => HowToPlayScreen(onBack: _back),
          },
      };

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _back();
        },
        child: Material(
          color: Tone.deep,
          child: ListenableBuilder(
            listenable: Listenable.merge([_b, _b.profile]),
            builder: (context, _) => Stack(fit: StackFit.expand, children: [
              ExcludeSemantics(excluding: _b.phase != GamePhase.playing, child: _b.host.view()),
              if (_b.phase != GamePhase.playing)
                AnimatedSwitcher(duration: const Duration(milliseconds: 260), child: KeyedSubtree(key: ValueKey((_b.phase, _page)), child: _screen())),
            ]),
          ),
        ),
      );
}

/// Starts a match with the saved setup and a random first player.
void startMatch(GameBridge b) {
  final seats = [for (var i = 0; i < 4; i++) if (b.profile.seats[i].kind.isNotEmpty) i]..shuffle();
  b.play(seats.first);
}

class _Loading extends StatelessWidget {
  const _Loading({required this.progress});
  final double progress;
  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(gradient: RadialGradient(center: Alignment(0, -.15), radius: .9, colors: [Color(0xFF1C6A6C), Tone.deep])),
        child: Center(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Wordmark(size: 62, center: true),
            const SizedBox(height: 26),
            Semantics(
              label: 'Loading',
              value: '${(progress * 100).round()}%',
              child: Container(
                width: 260,
                height: 16,
                decoration: BoxDecoration(color: Colors.black38, borderRadius: BorderRadius.circular(9), border: Border.all(color: Tone.brass, width: 2)),
                alignment: Alignment.centerLeft,
                child: AnimatedFractionallySizedBox(
                  duration: const Duration(milliseconds: 250),
                  widthFactor: progress.clamp(0.02, 1),
                  heightFactor: 1,
                  child: DecoratedBox(decoration: BoxDecoration(borderRadius: BorderRadius.circular(8), gradient: const LinearGradient(colors: [Color(0xFFD98A24), Color(0xFFFFE08E)]))),
                ),
              ),
            ),
          ]),
        ),
      );
}

class _Failed extends StatelessWidget {
  const _Failed({required this.bridge});
  final GameBridge bridge;
  @override
  Widget build(BuildContext context) => PaperPage(title: 'The 3D world did not start', children: [
        const Text('Low quality uses much less memory and usually fixes this. If it does not, update Android System WebView in the Play Store and open the game again.'),
        const SizedBox(height: 16),
        WoodButton('Try Low quality', gold: true, onTap: () {
          bridge.profile.settings['quality'] = 'low';
          bridge.reload();
        }),
        if (bridge.problem.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 14), child: Text(bridge.problem, style: Theme.of(context).textTheme.bodySmall)),
      ]);
}
