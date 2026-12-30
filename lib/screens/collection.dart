import 'package:flutter/material.dart';

import '../data/rules.dart';
import '../game/bridge.dart';
import '../widgets/controls.dart';
import '../widgets/theme.dart';

class CollectionScreen extends StatefulWidget {
  const CollectionScreen({super.key, required this.bridge, required this.onBack});
  final GameBridge bridge;
  final VoidCallback onBack;
  @override
  State<CollectionScreen> createState() => _CollectionScreenState();
}

class _CollectionScreenState extends State<CollectionScreen> {
  bool _dice = false;

  void _pick(Unlock u) {
    final b = widget.bridge, p = b.profile;
    if (!p.has(u)) return;
    if (_dice) {
      b.apply('die', u.id);
      b.previewRoll();
    } else {
      p.seats[0].skin = u.id;
      p.commit();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.bridge.profile, items = _dice ? diceStyles : tokenStyles, current = _dice ? p.settings['die'] : p.seats[0].skin;
    return PaperPage(title: 'Collection', onBack: widget.onBack, low: true, dim: false, children: [
      Segments(options: const {false: 'Tokens', true: 'Dice'}, value: _dice, onPick: (v) => setState(() => _dice = v)),
      const SizedBox(height: 12),
      for (var row = 0; row < items.length; row += 3)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (var i = row; i < row + 3; i++) ...[
                if (i > row) const SizedBox(width: 10),
                Expanded(child: _Item(item: items[i], image: _dice ? 'die_${items[i].id}' : 'token_${items[i].id}_0', open: p.has(items[i]), done: p.progress(items[i]), chosen: items[i].id == current, onTap: () => _pick(items[i]))),
              ],
            ]),
          ),
        ),
    ]);
  }
}

class _Item extends StatelessWidget {
  const _Item({required this.item, required this.image, required this.open, required this.done, required this.chosen, required this.onTap});
  final Unlock item;
  final String image;
  final bool open, chosen;
  final int done;
  final VoidCallback onTap;

  static const _grey = ColorFilter.matrix([.21, .72, .07, 0, 0, .21, .72, .07, 0, 0, .21, .72, .07, 0, 0, 0, 0, 0, .45, 0]);

  @override
  Widget build(BuildContext context) {
    final picture = Image.asset('assets/images/$image.png', height: 62, fit: BoxFit.contain);
    return Semantics(
      button: true,
      selected: chosen,
      enabled: open,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.fromLTRB(4, 7, 4, 9),
          decoration: BoxDecoration(color: chosen ? Colors.white : const Color(0x88FFFFFF), borderRadius: BorderRadius.circular(16), border: Border.all(color: chosen ? const Color(0xFFA8711F) : Colors.transparent, width: 3)),
          child: Column(children: [
            open ? picture : ColorFiltered(colorFilter: _grey, child: picture),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [if (!open) const Padding(padding: EdgeInsets.only(right: 3), child: Padlock()), Text(item.name, style: head.copyWith(fontSize: 15))]),
            if (!open) Text('${item.goal}\n$done of ${item.amount}', textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall!.copyWith(fontSize: 13)),
          ]),
        ),
      ),
    );
  }
}
