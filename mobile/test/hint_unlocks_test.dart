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
import 'package:shared_preferences/shared_preferences.dart';

class _MemoryStore extends SessionStore {
  @override
  Future<AuthSession?> read() async => null;

  @override
  Future<void> write(AuthSession session) async {}

  @override
  Future<void> clear() async {}
}

Map<String, Object> _lang(String id) => {
  'id': id,
  'name': id,
  'features': <String>[],
  'partial': <String>[],
  'searchParams': [id],
  'active': true,
};

/// The history entries the fake API was sent.
final _history = <Map<String, dynamic>>[];

/// Today's language is `basque`; every other guess misses it.
ApiClient _api() {
  final client = MockClient((request) async {
    final body = switch (request.url.path) {
      '/api/guess/daily' => _lang('basque'),
      '/api/auth/signin' => {
        'user': {
          'id': 'u1',
          'nickname': 'teo',
          'email': 'teo@example.com',
          'country': 'ES',
          'admin': false,
          'nativeLanguage': null,
          'fluent': 'en',
        },
        'token': 't',
        'expiresAt': DateTime.now()
            .add(const Duration(days: 1))
            .toIso8601String(),
      },
      '/api/guess/history' => {
        'id': 'g1',
        ...(_history..add(jsonDecode(request.body))).last,
      },
      '/api/lang/names' => [for (var i = 0; i < 8; i++) _lang('l$i')],
      _ => {
        'correct': <String>[],
        'partial': <String>[],
        'incorrect': <String>[],
        'hints': {'distanceKm': 500, 'bearing': 90, 'relation': 'none'},
      },
    };

    return http.Response(jsonEncode(body), 200);
  });

  return ApiClient(baseUrl: 'http://api.test', client: client);
}

Future<GameController> _daily({bool signIn = false}) async {
  final api = _api();
  final auth = AuthController(
    api: api,
    repository: AuthRepository(api),
    store: _MemoryStore(),
  );
  if (signIn) await auth.signIn(nickname: 'teo', password: 'secret123');
  final game = GameController(
    type: GameType.daily,
    langs: LangRepository(api),
    guesses: GuessRepository(api),
    saves: DailySaveStore(),
    auth: auth,
  );
  await game.start();

  return game;
}

Future<void> _miss(GameController game, int i) async {
  game.select(LanguageName(id: 'l$i', name: 'l$i'));
  expect(await game.guess(), isNot(GuessOutcome.rejected));
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    _history.clear();
  });

  test('a hint costs one attempt and shows from the latest guess', () async {
    final game = await _daily();
    await _miss(game, 0);
    await _miss(game, 1);

    await game.unlockHint(HintKind.family);

    expect(game.attemptsLeft, 3);
    expect(game.unlocks, {HintKind.family: 1});
  });

  test('a hint needs a guess to show on', () async {
    final game = await _daily();

    expect(game.canUnlock(HintKind.location), isFalse);
    await game.unlockHint(HintKind.location);

    expect(game.unlocks, isEmpty);
    expect(game.attemptsLeft, 6);
  });

  test('each hint is traded for once', () async {
    final game = await _daily();
    await _miss(game, 0);
    await game.unlockHint(HintKind.location);
    await _miss(game, 1);

    expect(game.canUnlock(HintKind.location), isFalse);
    await game.unlockHint(HintKind.location);

    expect(game.unlocks, {HintKind.location: 0});
    expect(game.attemptsLeft, 3);
  });

  test('a hint never takes the last attempt', () async {
    final game = await _daily();
    for (var i = 0; i < 5; i++) {
      await _miss(game, i);
    }

    expect(game.canUnlock(HintKind.family), isFalse);
    await game.unlockHint(HintKind.family);

    expect(game.unlocks, isEmpty);
    expect(game.attemptsLeft, 1);
  });

  test('the game is lost once hints and misses use the six attempts', () async {
    final game = await _daily();
    await _miss(game, 0);
    await game.unlockHint(HintKind.location);
    await game.unlockHint(HintKind.family);
    for (var i = 1; i < 3; i++) {
      await _miss(game, i);
    }

    game.select(const LanguageName(id: 'l3', name: 'l3'));
    expect(await game.guess(), GuessOutcome.lost);
    expect(game.attemptsLeft, 0);
  });

  test('traded hints survive coming back to the daily game', () async {
    final first = await _daily();
    await _miss(first, 0);
    await first.unlockHint(HintKind.location);

    final resumed = await _daily();

    expect(resumed.unlocks, {HintKind.location: 0});
    expect(resumed.attemptsLeft, 4);
  });

  test('a resumed game that used all six attempts is lost', () async {
    final first = await _daily();
    await _miss(first, 0);
    await first.unlockHint(HintKind.location);
    await first.unlockHint(HintKind.family);
    for (var i = 1; i < 4; i++) {
      await _miss(first, i);
    }

    expect((await _daily()).status, GameStatus.lost);
  });

  test('the history counts the traded hints as attempts', () async {
    final game = await _daily(signIn: true);
    await _miss(game, 0);
    await game.unlockHint(HintKind.family);

    game.select(const LanguageName(id: 'basque', name: 'basque'));
    expect(await game.guess(), GuessOutcome.won);
    await Future<void>.delayed(Duration.zero);

    expect(_history.single['guesses'], 3);
  });
}
