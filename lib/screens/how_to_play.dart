import 'package:flutter/material.dart';

import '../widgets/controls.dart';
import '../widgets/crest.dart';
import '../widgets/theme.dart';

class HowToPlayScreen extends StatelessWidget {
  const HowToPlayScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    const steps = <(Widget, String, String)>[
      (DieFace(6, size: 46), 'Roll a 6 to leave base', 'Tap the bowl, flick up from it, or press Roll. A 6 also gives you another roll.'),
      (Crest(1), 'Race clockwise', 'Tap a glowing token to move it. Hold a finger on it to preview the path.'),
      (Crest(0), 'Capture', 'Land on a rival to send it swimming back to base. You roll again.'),
      (Crest(2), 'Rest on stars', 'Star squares and start squares are safe. Anyone can share them.'),
      (Crest(3), 'Come home exactly', 'Turn into your own colour and reach the centre with an exact roll.'),
    ];
    return PaperPage(title: 'How to play', onBack: onBack, children: [
      for (final (icon, title, text) in steps)
        Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: Color(0x335B3018)))),
          child: Row(children: [SizedBox(width: 48, child: icon), const SizedBox(width: 13), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: head.copyWith(fontSize: 18)), const SizedBox(height: 1), Text(text)]))]),
        ),
      const SizedBox(height: 8),
      Text('Drag empty space to look around, pinch to zoom, double tap to reset. Hold anywhere to speed up computer turns.', style: Theme.of(context).textTheme.bodySmall!.copyWith(fontSize: 15)),
    ]);
  }
}
