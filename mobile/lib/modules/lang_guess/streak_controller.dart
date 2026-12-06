import 'package:flutter/foundation.dart';

import '../auth/auth_controller.dart';
import 'guess_models.dart';
import 'guess_repository.dart';

/// The player's daily streaks (the web `useStreaks`): from their history when
/// signed in, from this device's results otherwise. App-wide, so the game,
/// its result dialog and the account show the same numbers.
class StreakController extends ChangeNotifier {
  StreakController({
    required this._auth,
    required this._guesses,
    this._results = const DailyResultsStore(),
  }) {
    _auth.signedInChanges.addListener(load);
    _guesses.historyChanges.addListener(load);
    load();
  }

  final AuthController _auth;
  final GuessRepository _guesses;
  final DailyResultsStore _results;

  Streaks? _streaks;
  bool _disposed = false;

  /// `null` while loading or when the history could not be read.
  Streaks? get streaks => _streaks;

  Future<void> load() async {
    final signedIn = _auth.signedIn;
    Streaks? streaks;

    try {
      streaks = signedIn
          ? await _guesses.streaks()
          : dailyStreaks(await _results.read());
    } catch (e) {
      debugPrint('Streaks not loaded: $e');
    }

    // An answer for the session that was open before is dropped.
    if (signedIn != _auth.signedIn) return;

    _streaks = streaks;
    if (!_disposed) notifyListeners();
  }

  /// Keeps a finished daily game on this device. Signed in, the history it is
  /// saved to reloads the streaks instead.
  Future<void> recordDaily(String date, bool won) async {
    await _results.write(date, won);
    if (!_auth.signedIn) await load();
  }

  @override
  void dispose() {
    _disposed = true;
    _auth.signedInChanges.removeListener(load);
    _guesses.historyChanges.removeListener(load);
    super.dispose();
  }
}

/// The streaks of the results a signed out player keeps on the device.
Streaks dailyStreaks(Map<String, bool> results, [String? today]) => Streaks(
  play: dayStreak(results.keys, today),
  win: dayStreak([
    for (final MapEntry(:key, :value) in results.entries)
      if (value) key,
  ], today),
);

/// The run of consecutive days among [dates] (`yyyy-mm-dd`, any order,
/// repeats allowed): still going if its last day is [today] or yesterday (UTC),
/// and the longest one. A port of the web's `dayStreak`.
Streak dayStreak(Iterable<String> dates, [String? today]) {
  int day(String date) =>
      DateTime.parse('${date}T00:00:00Z').millisecondsSinceEpoch ~/
      Duration.millisecondsPerDay;

  final days = {for (final date in dates) day(date)}.toList()..sort();
  var run = 0;
  var best = 0;

  for (var i = 0; i < days.length; i++) {
    run = i > 0 && days[i] - days[i - 1] == 1 ? run + 1 : 1;
    if (run > best) best = run;
  }

  final alive =
      days.isNotEmpty && day(today ?? utcDateString()) - days.last <= 1;

  return Streak(current: alive ? run : 0, best: best);
}
