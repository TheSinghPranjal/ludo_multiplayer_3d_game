import 'package:flutter/material.dart';

import '../data/profile.dart';
import '../data/rules.dart';
import '../widgets/controls.dart';
import '../widgets/crest.dart';
import '../widgets/theme.dart';

class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key, required this.profile, required this.onBack, required this.onStart});
  final Profile profile;
  final VoidCallback onBack, onStart;
  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  Profile get p => widget.profile;
  late final _names = [for (final s in p.seats) TextEditingController(text: s.name)];

  @override
  void dispose() {
    for (final c in _names) {
      c.dispose();
    }
    super.dispose();
  }

  void _nextSkin(int i) {
    final open = tokenStyles.where(p.has).toList(), at = open.indexWhere((t) => t.id == p.seats[i].skin);
    p.seats[i].skin = open[(at + 1) % open.length].id;
    p.commit();
  }

  @override
  Widget build(BuildContext context) {
    final enough = p.playerCount >= 2;
    return PaperPage(title: 'New match', onBack: widget.onBack, children: [
      Segments(options: {for (final m in modes) m.id: m.name}, value: p.mode, onPick: (v) {
        p.mode = v;
        p.commit();
      }),
      Padding(padding: const EdgeInsets.fromLTRB(2, 7, 2, 14), child: Text(modes.firstWhere((m) => m.id == p.mode).note, style: Theme.of(context).textTheme.bodySmall!.copyWith(fontSize: 15))),
      for (var i = 0; i < 4; i++) _seat(i),
      const SizedBox(height: 8),
      Text('House rules', style: head.copyWith(fontSize: 21)),
      const SizedBox(height: 4),
      for (final r in houseRules)
        SettingRow(title: r.title, note: r.note, child: PaperSwitch(label: r.title, value: p.rules[r.id]!, onChanged: (v) {
          p.rules[r.id] = v;
          p.commit();
        })),
      const SizedBox(height: 14),
      if (!enough) const Padding(padding: EdgeInsets.only(bottom: 10), child: Text('Add at least two players to start.', textAlign: TextAlign.center)),
      Opacity(opacity: enough ? 1 : .5, child: IgnorePointer(ignoring: !enough, child: WoodButton('Start match', gold: true, big: true, onTap: widget.onStart))),
    ]);
  }

  Widget _seat(int i) {
    final line = OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0x33000000), width: 1.5));
    final s = p.seats[i], on = s.kind.isNotEmpty, skin = tokenStyles.firstWhere((t) => t.id == s.skin);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: const Color(0x77FFFFFF), borderRadius: BorderRadius.circular(18)),
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(border: Border(left: BorderSide(color: Tone.players[i], width: 5))),
        child: Column(children: [
          Row(children: [
            Crest(i),
            const SizedBox(width: 10),
            Expanded(
              child: Opacity(
                opacity: on ? 1 : .35,
                child: TextField(
                  controller: _names[i],
                  enabled: on,
                  maxLength: 12,
                  onChanged: (v) {
                    s.name = v;
                    p.commit(quiet: true);
                  },
                  decoration: InputDecoration(
                      counterText: '', isDense: true, filled: true, fillColor: const Color(0xFFFFFAF0), hintText: s.kind == 'human' ? playerNames[i] : computerNames[i], enabledBorder: line, disabledBorder: line, border: line),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Semantics(
              button: true,
              label: 'Token style ${skin.name}. Change',
              excludeSemantics: true,
              child: InkWell(
                onTap: on ? () => _nextSkin(i) : null,
                borderRadius: BorderRadius.circular(13),
                child: TokenBox(width: 58, height: 50, child: Opacity(opacity: on ? 1 : .35, child: Image.asset('assets/images/token_${s.skin}_$i.png'))),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          Segments(options: kinds, value: s.kind, onPick: (v) {
            s.kind = v;
            p.commit();
          }),
        ]),
      ),
    );
  }
}

class TokenBox extends StatelessWidget {
  const TokenBox({super.key, required this.width, required this.height, required this.child});
  final double width, height;
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(width: width, height: height, padding: const EdgeInsets.all(2), decoration: BoxDecoration(color: const Color(0xFFFFFAF0), borderRadius: BorderRadius.circular(13), border: Border.all(color: const Color(0x33000000))), child: child);
}
