import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lantern_ludo/data/profile.dart';
import 'package:lantern_ludo/data/rules.dart';
import 'package:lantern_ludo/game/bridge.dart';
import 'package:lantern_ludo/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

class FakeHost implements GameHost {
  late void Function(String) emit;
  final sent = <Map<String, dynamic>>[];
  @override
  Widget view() => const SizedBox.expand();
  @override
  Future<void> start(void Function(String) onMessage) async => emit = onMessage;
  @override
  Future<void> send(String json) async => sent.add(jsonDecode(json) as Map<String, dynamic>);
  void say(String type, [Map<String, dynamic> d = const {}]) => emit(jsonEncode({'v': 1, 'type': type, ...d}));
}

Map<String, dynamic> placing(int seat, String kind, {int caps = 0, int home = 0}) =>
    {'seat': seat, 'name': 'P$seat', 'kind': kind, 'home': home, 'caps': caps, 'lost': 1, 'rolls': 20, 'maxWait': 7, 'faces': [4, 3, 3, 3, 3, 4]};

void main() {
  late FakeHost host;
  late GameBridge bridge;
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    host = FakeHost();
    bridge = GameBridge(await Profile.load(), host);
    await bridge.start();
    host.say('hello');
    host.say('ready', {'tier': 'medium'});
  });

  test('sends settings when the game says hello, then opens the menu', () {
    expect(host.sent.first['type'], 'init');
    expect(bridge.phase, GamePhase.menu);
  });

  test('a saved match survives an app restart', () async {
    host.say('save', {'state': '{"v":1}'});
    expect((await Profile.load()).savedMatch, '{"v":1}');
  });

  test('a finished match updates stats and unlocks', () {
    bridge.profile.stats['caps'] = 9;
    bridge.play(0);
    host.say('over', {'result': {'order': [placing(0, 'human', caps: 2, home: 1), placing(1, 'easy')], 'canPlayOn': false}});
    expect(bridge.phase, GamePhase.results);
    expect(bridge.profile.stats['wins'], 1);
    expect(bridge.news, contains('crab'));
  });

  test('playing on for second place is not counted twice', () {
    host.say('over', {'result': {'order': [placing(0, 'human')], 'canPlayOn': false, 'continued': true}});
    expect(bridge.profile.stats['matches'], 0);
  });

  test('unknown or broken messages are ignored', () {
    host.emit('not json');
    host.emit('{"v":2,"type":"over"}');
    expect(bridge.phase, GamePhase.menu);
  });

  test('a damaged profile starts fresh instead of crashing', () async {
    SharedPreferences.setMockInitialValues({'lantern_ludo_profile_v1': '{"seats": 5, "save": {}}'});
    expect((await Profile.load()).seats.length, 4);
  });

  test('every match has at least two players and known token styles', () {
    final c = bridge.profile.matchConfig(0), players = (c['players'] as List).nonNulls.toList();
    expect(players.length, greaterThanOrEqualTo(2));
    for (final p in players) {
      expect(tokenStyles.map((t) => t.id), contains((p as Map)['skin']));
    }
  });

  testWidgets('menus open and a match starts', (tester) async {
    await tester.pumpWidget(LudoApp(bridge: bridge));
    await tester.pump(const Duration(seconds: 1));
    host.say('ready', {'tier': 'low'});
    await tester.pumpAndSettle();
    await tester.tap(find.text('Play'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Start match'));
    await tester.tap(find.text('Start match'));
    await tester.pump();
    expect(host.sent.map((m) => m['type']), contains('start'));
    expect(bridge.phase, GamePhase.playing);
  });
}
