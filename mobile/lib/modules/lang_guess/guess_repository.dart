import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/api/api_client.dart';
import '../../core/models/language.dart';
import 'guess_models.dart';

/// The game endpoints (`/api/guess`).
class GuessRepository {
  GuessRepository(this._api);

  final ApiClient _api;

  Future<Language> daily() async =>
      Language.fromJson(await _api.get('/guess/daily') as Map<String, dynamic>);

  Future<GuessResult> check(String guessId, String targetId) async =>
      GuessResult.fromJson(
        await _api.get('/guess/$guessId', query: {'target': targetId})
            as Map<String, dynamic>,
      );

  /// Counts the games stored from this device, so an open history reloads.
  final ValueNotifier<int> historyChanges = ValueNotifier(0);

  /// The signed in user's games, newest first.
  Future<List<GameRecord>> history() async => [
    for (final record in (await _api.get(
      '/guess/history',
    ) as List).cast<Map<String, dynamic>>())
      GameRecord.fromJson(record),
  ];

  /// Stores a finished game in the signed in user's history.
  Future<void> saveHistory(GameRecord record) async {
    await _api.put('/guess/history', body: record.toRequest());
    historyChanges.value++;
  }

  /// The signed in user's daily streaks, from their history.
  Future<Streaks> streaks() async => Streaks.fromJson(
    await _api.get('/guess/streaks') as Map<String, dynamic>,
  );
}

/// Progress of today's daily game, so leaving the app does not reset it (the
/// web keeps the same thing in `localStorage`).
class DailySave {
  const DailySave({
    required this.date,
    required this.targetId,
    required this.guesses,
    required this.won,
    this.gameId,
    this.recorded = false,
    this.unlocks = const {},
  });

  factory DailySave.fromJson(Map<String, dynamic> json) => DailySave(
    date: json['date'] as String,
    targetId: json['targetId'] as String,
    guesses: [
      for (final guess
          in (json['guesses'] as List).cast<Map<String, dynamic>>())
        LanguageGuess.fromJson(guess),
    ],
    won: json['won'] as bool,
    gameId: json['gameId'] as String?,
    recorded: json['recorded'] as bool? ?? false,
    unlocks: {
      for (final MapEntry(:key, :value)
          in (json['unlocks'] as Map<String, dynamic>? ?? const {}).entries)
        ?HintKind.values.asNameMap()[key]: (value as num).toInt(),
    },
  );

  /// UTC date (`yyyy-mm-dd`) the game belongs to.
  final String date;
  final String targetId;
  final List<LanguageGuess> guesses;
  final bool won;

  /// Keeps a resumed game's logs together; saves from before it have none.
  final String? gameId;

  /// The finished game is in a user's history, so a game played signed out
  /// is imported on sign-in exactly once ([DailySaveSync]).
  final bool recorded;

  /// The hints traded for an attempt (none in saves from before them).
  final HintUnlocks unlocks;

  DailySave copyWith({bool? recorded}) => DailySave(
    date: date,
    targetId: targetId,
    guesses: guesses,
    won: won,
    gameId: gameId,
    recorded: recorded ?? this.recorded,
    unlocks: unlocks,
  );

  Map<String, dynamic> toJson() => {
    'date': date,
    'targetId': targetId,
    'guesses': [for (final guess in guesses) guess.toJson()],
    'won': won,
    'gameId': ?gameId,
    'recorded': recorded,
    'unlocks': {
      for (final MapEntry(:key, :value) in unlocks.entries) key.name: value,
    },
  };
}

class DailySaveStore {
  static const _key = 'day-save';

  Future<DailySave?> read() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key);

    if (raw == null) {
      return null;
    }

    try {
      return DailySave.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      await prefs.remove(_key);
      return null;
    }
  }

  Future<void> write(DailySave save) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, jsonEncode(save.toJson()));
  }
}

/// Every daily game finished on this device, `yyyy-mm-dd` → won: the
/// streaks of a signed out player (the web's `daily-results` in
/// `localStorage`).
class DailyResultsStore {
  const DailyResultsStore();

  static const _key = 'daily-results';

  Future<Map<String, bool>> read() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key);

    if (raw == null) return {};

    try {
      return (jsonDecode(raw) as Map<String, dynamic>).cast<String, bool>();
    } catch (_) {
      await prefs.remove(_key);
      return {};
    }
  }

  Future<void> write(String date, bool won) async {
    final results = await read();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, jsonEncode({...results, date: won}));
  }
}

/// Today in UTC as `yyyy-mm-dd`: the daily language rolls at 00:00 UTC.
String utcDateString([DateTime? now]) =>
    (now ?? DateTime.now()).toUtc().toIso8601String().substring(0, 10);
