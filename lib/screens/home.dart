import 'package:flutter/material.dart';

import '../game/bridge.dart';
import '../widgets/controls.dart';
import '../widgets/theme.dart';
import 'shell.dart' as shell;

class Wordmark extends StatelessWidget {
  const Wordmark({super.key, required this.size, this.center = true});
  final double size;
  final bool center;
  @override
  Widget build(BuildContext context) => Semantics(
        header: true,
        label: 'Ludo Multiplayer 3D',
        excludeSemantics: true,
        child: Text.rich(TextSpan(text: 'Ludo\n', children: [TextSpan(text: 'Multiplayer 3D', style: TextStyle(fontSize: size * .5, height: 1.15))]),
            textAlign: center ? TextAlign.center : TextAlign.start,
            textScaler: TextScaler.noScaling,
            style: head.copyWith(fontSize: size, height: .84, color: const Color(0xFFFFE7B0), shadows: const [
              Shadow(color: Color(0xFF8A4A14), offset: Offset(0, 4)),
              Shadow(color: Color(0xFF4A2409), offset: Offset(0, 7)),
              Shadow(color: Colors.black54, offset: Offset(0, 14), blurRadius: 24),
            ])),
      );
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.bridge, required this.open});
  final GameBridge bridge;
  final void Function(shell.Page) open;

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        final wide = box.maxWidth > box.maxHeight, saved = bridge.profile.savedMatch != null;
        Widget pair(Widget a, Widget b) => Padding(padding: const EdgeInsets.only(top: 14), child: Row(children: [Expanded(child: a), const SizedBox(width: 12), Expanded(child: b)]));
        final menu = ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (saved) ...[
              WoodButton('Continue match', gold: true, big: true, onTap: bridge.resume),
              const SizedBox(height: 14),
              WoodButton('New match', onTap: () => open(shell.Page.setup)),
            ] else
              WoodButton('Play', gold: true, big: true, onTap: () => open(shell.Page.setup)),
            pair(WoodButton('Collection', onTap: () => open(shell.Page.collection)), WoodButton('Stats', onTap: () => open(shell.Page.stats))),
            pair(WoodButton('How to play', onTap: () => open(shell.Page.howTo)), WoodButton('Settings', onTap: () => open(shell.Page.settings))),
          ]),
        );
        final title = Wordmark(size: (wide ? box.maxHeight * .19 : box.maxWidth * .19).clamp(46, 112), center: !wide);
        return DecoratedBox(
          decoration: BoxDecoration(
            gradient: wide
                ? const LinearGradient(colors: [Color(0xC9071C20), Color(0x00000000)], stops: [0, .55])
                : const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x660B2A30), Color(0x00000000), Color(0x00000000), Color(0xD9071C20)], stops: [0, .35, .48, .9]),
          ),
          child: SafeArea(
            minimum: const EdgeInsets.all(18),
            child: wide
                ? Align(alignment: Alignment.centerLeft, child: SingleChildScrollView(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [title, const SizedBox(height: 26), menu])))
                : Column(children: [SizedBox(height: box.maxHeight * .045), title, const Spacer(), menu, const SizedBox(height: 6)]),
          ),
        );
      });
}
