import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'rules.dart';

class Seat {
  Seat({required this.kind, this.name = '', this.skin = 'lantern'});
  factory Seat.fromJson(Map<String, dynamic> j) => Seat(
        kind: kinds.containsKey(j['kind']) ? j['kind'] as String : '',
        name: j['name'] as String? ?? '',
        skin: tokenStyles.any((t) => t.id == j['skin']) ? j['skin'] as String : 'lantern',
      );
  String kind, name, skin;
  Map<String, dynamic> toJson() => {'kind': kind, 'name': name, 'skin': skin};
}

/// One finished match, as reported by the 3D game.
class Placing {
  Placing(Map<String, dynamic> j)
      : seat = j['seat'] as int,
        name = j['name'] as String,
        human = j['kind'] == 'human',
        home = j['home'] as int,
        caps = j['caps'] as int,
        lost = j['lost'] as int,
        rolls = j['rolls'] as int,
        maxWait = j['maxWait'] as int,
        faces = (j['faces'] as List).cast<int>();
  final int seat, home, caps, lost, rolls, maxWait;
  final String name;
  final bool human;
  final List<int> faces;
}

class MatchResult {
  MatchResult(Map<String, dynamic> j)
      : order = [for (final p in j['order'] as List) Placing(p as Map<String, dynamic>)],
        canPlayOn = j['canPlayOn'] == true,
        continued = j['continued'] == true;
  final List<Placing> order;
  final bool canPlayOn, continued;
}

/// Settings, stats, last setup and the saved match. Everything stays on the device.
class Profile extends ChangeNotifier {
  Profile(this._prefs) {
    _read();
  }

  static const _key = 'lantern_ludo_profile_v1';
  static Future<Profile> load() async => Profile(await SharedPreferences.getInstance());

  final SharedPreferences _prefs;

  final Map<String, dynamic> settings = {
    'quality': 'auto', 'fps': 60, 'speed': 'normal', 'fx': 0.8, 'music': 0.5, 'amb': 0.6, //
    'haptics': true, 'calm': false, 'lefty': false, 'die': 'ivory', 'intro': true,
  };
  final Map<String, int> stats = {'matches': 0, 'wins': 0, 'caps': 0, 'homes': 0, 'lost': 0, 'bestRolls': 0, 'maxWait': 0};
  List<int> yourFaces = List.filled(6, 0), computerFaces = List.filled(6, 0);
  String mode = 'quick', autoTier = '', introDay = '';
  final Map<String, bool> rules = {for (final r in houseRules) r.id: r.byDefault};
  List<Seat> seats = [
    Seat(kind: 'human', name: 'You'),
    Seat(kind: 'medium', skin: 'turtle'),
    Seat(kind: 'easy', skin: 'frog'),
    Seat(kind: 'medium'),
  ];
  String? savedMatch;

  void _read() {
    try {
      final j = jsonDecode(_prefs.getString(_key) ?? '{}') as Map<String, dynamic>;
      (j['settings'] as Map<String, dynamic>? ?? {}).forEach((k, v) {
        final old = settings[k];
        if (old is bool && v is bool || old is String && v is String || old is num && v is num) settings[k] = v;
      });
      (j['stats'] as Map<String, dynamic>? ?? {}).forEach((k, v) {
        if (stats.containsKey(k) && v is int) stats[k] = v;
      });
      List<int> faces(String k) {
        final l = j[k];
        return l is List && l.length == 6 ? l.cast<int>().toList() : List.filled(6, 0);
      }

      yourFaces = faces('you');
      computerFaces = faces('cpu');
      if (modes.any((m) => m.id == j['mode'])) mode = j['mode'] as String;
      (j['rules'] as Map<String, dynamic>? ?? {}).forEach((k, v) {
        if (rules.containsKey(k) && v is bool) rules[k] = v;
      });
      final s = j['seats'];
      if (s is List && s.length == 4) seats = [for (final x in s) Seat.fromJson(x as Map<String, dynamic>)];
      autoTier = j['autoTier'] as String? ?? '';
      introDay = j['introDay'] as String? ?? '';
      savedMatch = j['save'] as String?;
    } catch (e) {
      if (kDebugMode) debugPrint('Profile could not be read, starting fresh: $e');
    }
  }

  /// Writes to disk. Call after every change; [quiet] skips rebuilding screens.
  void commit({bool quiet = false}) {
    _prefs.setString(
        _key,
        jsonEncode({
          'settings': settings, 'stats': stats, 'you': yourFaces, 'cpu': computerFaces, 'mode': mode, //
          'rules': rules, 'seats': seats, 'autoTier': autoTier, 'introDay': introDay, 'save': savedMatch,
        }));
    if (!quiet) notifyListeners();
  }

  void set(String key, Object value) {
    settings[key] = value;
    commit();
  }

  bool has(Unlock u) => u.stat == null || (stats[u.stat] ?? 0) >= u.amount;
  int progress(Unlock u) => (stats[u.stat] ?? 0).clamp(0, u.amount);

  String nameOf(int i) {
    final typed = seats[i].name.trim();
    if (typed.isNotEmpty) return typed;
    return seats[i].kind == 'human' ? playerNames[i] : computerNames[i];
  }

  int get playerCount => seats.where((s) => s.kind.isNotEmpty).length;

  /// The match description sent to the 3D game.
  Map<String, dynamic> matchConfig(int first) => {
        'mode': mode,
        'rules': rules,
        'first': first,
        'players': [
          for (var i = 0; i < 4; i++)
            seats[i].kind.isEmpty ? null : {'kind': seats[i].kind, 'skin': seats[i].skin, 'name': nameOf(i)},
        ],
      };

  /// Adds a finished match to the stats and returns anything newly unlocked.
  List<Unlock> record(MatchResult r) {
    if (r.continued) return const [];
    final all = [...tokenStyles, ...diceStyles], before = all.where(has).toSet();
    void add(String k, int n) => stats[k] = stats[k]! + n;
    add('matches', 1);
    final winner = r.order.first;
    if (winner.human) {
      add('wins', 1);
      if (stats['bestRolls'] == 0 || winner.rolls < stats['bestRolls']!) stats['bestRolls'] = winner.rolls;
    }
    for (final p in r.order) {
      final faces = p.human ? yourFaces : computerFaces;
      for (var i = 0; i < 6; i++) {
        faces[i] += p.faces[i];
      }
      if (!p.human) continue;
      add('caps', p.caps);
      add('homes', p.home);
      add('lost', p.lost);
      if (p.maxWait > stats['maxWait']!) stats['maxWait'] = p.maxWait;
    }
    commit();
    return all.where((u) => has(u) && !before.contains(u)).toList();
  }
}
