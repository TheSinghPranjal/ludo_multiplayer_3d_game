import 'package:flutter/material.dart';

import '../data/profile.dart';
import '../data/rules.dart';
import '../game/bridge.dart';
import '../widgets/controls.dart';
import '../widgets/crest.dart';
import '../widgets/theme.dart';

class ResultsScreen extends StatelessWidget {
  const ResultsScreen({super.key, required this.bridge, required this.onMenu, required this.onRematch});
  final GameBridge bridge;
  final VoidCallback onMenu, onRematch;

  @override
  Widget build(BuildContext context) {
    final r = bridge.result!, w = r.order.first, you = w.human && w.name.toLowerCase() == 'you';
    return PaperPage(title: you ? 'You win!' : '${w.name} wins!', low: true, dim: false, children: [
      for (var i = 0; i < r.order.length; i++) _place(context, i, r.order[i]),
      for (final u in tokenStyles) if (bridge.news.contains(u.id)) _unlocked(context, 'New token: ${u.name}', 'token_${u.id}_0'),
      for (final u in diceStyles) if (bridge.news.contains(u.id)) _unlocked(context, 'New dice: ${u.name}', 'die_${u.id}'),
      const SizedBox(height: 16),
      Row(children: [Expanded(child: WoodButton('Rematch', gold: true, onTap: onRematch)), if (r.canPlayOn) ...[const SizedBox(width: 12), Expanded(child: WoodButton('Play on', onTap: bridge.playOn))]]),
      const SizedBox(height: 13),
      WoodButton('Menu', onTap: onMenu),
    ]);
  }

  Widget _place(BuildContext context, int i, Placing p) {
    final first = i == 0, c = first ? Colors.white : Tone.text;
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(color: first ? Tone.players[p.seat] : const Color(0x77FFFFFF), borderRadius: BorderRadius.circular(16)),
      child: Row(children: [
        SizedBox(width: 30, child: Text('${i + 1}', textAlign: TextAlign.center, style: head.copyWith(fontSize: 26, color: c))),
        const SizedBox(width: 10),
        Crest(p.seat, size: 44, ring: true),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(p.name, style: head.copyWith(fontSize: 18, color: c)), Text('${p.home} home, ${p.caps} captured, ${p.lost} lost, ${p.rolls} rolls', style: TextStyle(fontSize: 14, color: c))])),
      ]),
    );
  }

  Widget _unlocked(BuildContext context, String text, String image) => Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Row(children: [Image.asset('assets/images/$image.png', width: 58), const SizedBox(width: 10), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(text, style: head.copyWith(fontSize: 19)), Text('Find it in your collection', style: Theme.of(context).textTheme.bodySmall)]))]));
}
