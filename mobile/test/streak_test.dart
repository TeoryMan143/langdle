import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:langdle_app/core/api/api_client.dart';
import 'package:langdle_app/core/models/language.dart';
import 'package:langdle_app/modules/auth/auth_controller.dart';
import 'package:langdle_app/modules/auth/auth_models.dart';
import 'package:langdle_app/modules/auth/auth_repository.dart';
import 'package:langdle_app/modules/lang_data/lang_repository.dart';
import 'package:langdle_app/modules/lang_guess/game_controller.dart';
import 'package:langdle_app/modules/lang_guess/guess_models.dart';
import 'package:langdle_app/modules/lang_guess/guess_repository.dart';
import 'package:langdle_app/modules/lang_guess/streak_controller.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _today = '2026-03-10';

class _MemoryStore extends SessionStore {
  @override
  Future<AuthSession?> read() async => null;

  @override
  Future<void> write(AuthSession session) async {}

  @override
  Future<void> clear() async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // The same cases as the web's tests/core/streak.test.ts.
  group('dayStreak', () {
    test('is empty without days', () {
      expect(dayStreak([], _today), Streak.none);
    });

    test('counts consecutive days up to today, in any order and repeated', () {
      final days = ['2026-03-09', '2026-03-10', '2026-03-08', '2026-03-09'];
      expect(dayStreak(days, _today), const Streak(current: 3, best: 3));
    });

    test('stays alive when today is not played yet', () {
      expect(
        dayStreak(['2026-03-08', '2026-03-09'], _today),
        const Streak(current: 2, best: 2),
      );
    });

    test('is broken by a missed day but keeps the best run', () {
      final days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-07'];
      expect(dayStreak(days, _today), const Streak(current: 0, best: 3));
      expect(
        dayStreak([...days, '2026-03-09'], _today),
        const Streak(current: 1, best: 3),
      );
    });

    test('runs across months and years', () {
      final days = ['2025-12-31', '2026-01-01', '2026-01-02'];
      expect(dayStreak(days, '2026-01-02'), const Streak(current: 3, best: 3));
    });
  });

  test('a lost day keeps the play streak and breaks the win streak', () {
    final streaks = dailyStreaks({
      '2026-03-08': true,
      '2026-03-09': false,
      '2026-03-10': true,
    }, _today);

    expect(streaks.play, const Streak(current: 3, best: 3));
    expect(streaks.win, const Streak(current: 1, best: 1));
  });

  test('reads the API streaks', () {
    final streaks = Streaks.fromJson({
      'play': {'current': 12, 'best': 20},
      'win': {'current': 7, 'best': 9},
    });

    expect(streaks.play, const Streak(current: 12, best: 20));
    expect(streaks.win, const Streak(current: 7, best: 9));
  });

  test('a finished daily game counts in a signed out streak', () async {
    SharedPreferences.setMockInitialValues({});
    final es = {'id': 'es', 'name': 'Español', 'searchParams': <String>[]};
    final api = ApiClient(
      baseUrl: 'http://test',
      client: MockClient(
        (request) async => switch (request.url.path) {
          '/api/guess/daily' => http.Response(jsonEncode(es), 200),
          '/api/lang/names' => http.Response(jsonEncode([es]), 200),
          _ => http.Response('{"key":"notFound","message":"x"}', 404),
        },
      ),
    );
    final auth = AuthController(
      api: api,
      repository: AuthRepository(api),
      store: _MemoryStore(),
    );
    final guesses = GuessRepository(api);
    final streaks = StreakController(auth: auth, guesses: guesses);
    final game = GameController(
      type: GameType.daily,
      langs: LangRepository(api),
      guesses: guesses,
      saves: DailySaveStore(),
      auth: auth,
      streaks: streaks,
    );
    await game.start();

    game.select(const LanguageName(id: 'es', name: 'Español'));
    expect(await game.guess(), GuessOutcome.won);
    await Future<void>.delayed(Duration.zero);

    expect(await const DailyResultsStore().read(), {utcDateString(): true});
    expect(streaks.streaks?.play, const Streak(current: 1, best: 1));
    expect(streaks.streaks?.win, const Streak(current: 1, best: 1));
    game.dispose();
    streaks.dispose();
  });
}
