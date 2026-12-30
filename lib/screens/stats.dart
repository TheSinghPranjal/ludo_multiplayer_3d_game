import 'package:flutter/material.dart';

import '../data/profile.dart';
import '../widgets/controls.dart';
import '../widgets/crest.dart';
import '../widgets/theme.dart';

class StatsScreen extends StatelessWidget {
  const StatsScreen({super.key, required this.profile, required this.onBack});
  final Profile profile;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final s = profile.stats, small = Theme.of(context).textTheme.bodySmall!;
    Widget figure(String key, String label) => Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
            decoration: BoxDecoration(color: const Color(0x77FFFFFF), borderRadius: BorderRadius.circular(15)),
            child: Column(children: [Text('${s[key]}', style: head.copyWith(fontSize: 28, height: 1)), Text(label, textAlign: TextAlign.center, style: small)]),
          ),
        );
    Widget row(List<Widget> w) => IntrinsicHeight(child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [w[0], const SizedBox(width: 8), w[1], const SizedBox(width: 8), w[2]]));
    final you = profile.yourFaces, cpu = profile.computerFaces, yt = you.fold(0, (a, b) => a + b), ct = cpu.fold(0, (a, b) => a + b);
    return PaperPage(title: 'Stats', onBack: onBack, children: [
      row([figure('matches', 'matches'), figure('wins', 'wins'), figure('caps', 'captures')]),
      const SizedBox(height: 8),
      row([figure('homes', 'tokens home'), figure('lost', 'tokens lost'), figure('maxWait', 'longest wait for a 6')]),
      const SizedBox(height: 20),
      Text('Are the dice fair?', style: head.copyWith(fontSize: 21)),
      const SizedBox(height: 4),
      Text('One generator rolls for everyone, before the die is thrown, and each face has the same chance. Every bar should settle near 16.7% as you play more.', style: small.copyWith(fontSize: 15)),
      const SizedBox(height: 12),
      Row(children: [const SizedBox(width: 38), Expanded(child: Text('Players ($yt)')), const SizedBox(width: 12), Expanded(child: Text('Computer ($ct)'))]),
      for (var i = 0; i < 6; i++)
        Padding(padding: const EdgeInsets.only(top: 6), child: Row(children: [DieFace(i + 1), const SizedBox(width: 12), Expanded(child: _Bar(you[i], yt, const Color(0xFFC2502A))), const SizedBox(width: 12), Expanded(child: _Bar(cpu[i], ct, const Color(0xFF1F7F86)))])),
    ]);
  }
}

class _Bar extends StatelessWidget {
  const _Bar(this.n, this.total, this.color);
  final int n, total;
  final Color color;
  @override
  Widget build(BuildContext context) {
    final share = total == 0 ? 0.0 : n / total;
    return ClipRRect(
      borderRadius: BorderRadius.circular(7),
      child: Container(
        height: 26,
        color: const Color(0x1F5B3018),
        child: Stack(fit: StackFit.expand, children: [
          FractionallySizedBox(alignment: Alignment.centerLeft, widthFactor: (share * 3).clamp(0, 1), child: ColoredBox(color: color)),
          Padding(padding: const EdgeInsets.only(left: 8), child: Align(alignment: Alignment.centerLeft, child: Text('${(share * 100).toStringAsFixed(1)}%', style: TextStyle(fontSize: 14, color: share > .12 ? Colors.white : Tone.text)))),
        ]),
      ),
    );
  }
}
