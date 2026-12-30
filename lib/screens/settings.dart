import 'package:flutter/material.dart';

import '../game/bridge.dart';
import '../widgets/controls.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key, required this.bridge, required this.onBack});
  final GameBridge bridge;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final s = bridge.profile.settings;
    Widget toggle(String key, String title, [String? note]) => SettingRow(title: title, note: note, child: PaperSwitch(label: title, value: s[key] as bool, onChanged: (v) => bridge.apply(key, v)));
    Widget volume(String key, String title) => SettingRow(title: title, child: SizedBox(width: 170, child: Semantics(label: title, child: Slider(value: (s[key] as num).toDouble(), onChanged: (v) => bridge.apply(key, (v * 20).round() / 20)))));
    return PaperPage(title: 'Settings', onBack: onBack, children: [
      SettingRow(
        stacked: true,
        title: 'Picture quality',
        note: 'Now: ${bridge.tier}${s['quality'] == 'auto' ? ', chosen for this device' : ''}. A change reloads the world.',
        child: Segments<String>(options: const {'auto': 'Auto', 'low': 'Low', 'medium': 'Medium', 'high': 'High'}, value: s['quality'] as String, onPick: (v) {
          if (v == s['quality']) return;
          bridge.profile.settings['quality'] = v;
          bridge.reload();
        }),
      ),
      SettingRow(title: 'Frame rate', note: '30 saves battery', child: SizedBox(width: 150, child: Segments<int>(options: const {60: '60', 30: '30'}, value: (s['fps'] as num).toInt(), onPick: (v) => bridge.apply('fps', v)))),
      SettingRow(stacked: true, title: 'Game speed', child: Segments<String>(options: const {'normal': 'Normal', 'fast': 'Fast', 'instant': 'Instant'}, value: s['speed'] as String, onPick: (v) => bridge.apply('speed', v))),
      volume('fx', 'Sounds'),
      volume('music', 'Music'),
      volume('amb', 'Lagoon'),
      toggle('haptics', 'Vibration'),
      toggle('intro', 'Opening flight', 'The camera glides down to the board'),
      toggle('calm', 'Reduce motion', 'No flights, shakes or pulsing'),
      toggle('lefty', 'Left-handed layout'),
    ]);
  }
}
