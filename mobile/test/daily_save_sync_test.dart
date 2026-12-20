import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:langdle_app/core/api/api_client.dart';
import 'package:langdle_app/core/models/language.dart';
import 'package:langdle_app/modules/lang_guess/daily_save_sync.dart';
import 'package:langdle_app/modules/lang_guess/guess_models.dart';
import 'package:langdle_app/modules/lang_guess/guess_repository.dart';
import 'package:shared_preferences/shared_preferences.dart';

LanguageGuess _miss(String id) => LanguageGuess(
  language: LanguageName(id: id, name: id),
  matching: const LanguageMatching(correct: [], partial: [], incorrect: []),
);

DailySave _save({
  int misses = 2,
  bool won = true,
  bool recorded = false,
  String? date,
  HintUnlocks unlocks = const {},
}) => DailySave(
  date: date ?? utcDateString(),
  targetId: 'basque',
  guesses: [for (var i = 0; i < misses; i++) _miss('lang$i')],
  won: won,
  recorded: recorded,
  unlocks: unlocks,
);

void main() {
  group('unrecordedGame', () {
    test('a won game counts the right guess too', () {
      final record = unrecordedGame(_save(misses: 2))!;

      expect(record.toRequest(), {
        'type': 'daily',
        'targetLang': 'basque',
        'guesses': 3,
        'guessed': true,
      });
    });

    test('a game is lost after six attempts', () {
      expect(unrecordedGame(_save(misses: 5, won: false)), isNull);

      final record = unrecordedGame(_save(misses: 6, won: false))!;

      expect(record.guesses, 6);
      expect(record.guessed, isFalse);
    });

    test('traded hints count as attempts', () {
      const unlocks = {HintKind.location: 0, HintKind.family: 2};

      expect(
        unrecordedGame(_save(misses: 3, won: false, unlocks: unlocks)),
        isNull,
      );
      expect(
        unrecordedGame(_save(misses: 4, won: false, unlocks: unlocks))!.guesses,
        6,
      );
      expect(unrecordedGame(_save(misses: 2, unlocks: unlocks))!.guesses, 5);
    });

    test('nothing to import', () {
      expect(unrecordedGame(_save(recorded: true)), isNull);
      expect(unrecordedGame(_save(misses: 3, won: false)), isNull);
      expect(unrecordedGame(_save(date: '2000-01-01')), isNull);
    });

    test('a save from before the flag reads as not recorded', () {
      final json = _save().toJson()..remove('recorded');

      expect(DailySave.fromJson(json).recorded, isFalse);
    });
  });

  group('DailySaveSync', () {
    late List<http.Request> requests;
    late int status;
    late DailySaveStore saves;
    late GuessRepository guesses;
    late ValueNotifier<bool> signedIn;

    setUp(() {
      requests = [];
      status = 200;
      saves = DailySaveStore();
      signedIn = ValueNotifier(false);
      guesses = GuessRepository(
        ApiClient(
          baseUrl: 'http://api.test',
          client: MockClient((request) async {
            requests.add(request);
            return http.Response(
              jsonEncode(status == 200 ? {'id': 'x'} : {'key': 'unknown'}),
              status,
              headers: {'content-type': 'application/json'},
            );
          }),
        ),
      );
    });

    Future<void> settle() => Future<void>.delayed(Duration.zero);

    test('imports the signed out game on sign-in, once', () async {
      SharedPreferences.setMockInitialValues({});
      await saves.write(_save());
      var imported = 0;
      final sync = DailySaveSync(
        signedIn: signedIn,
        saves: saves,
        guesses: guesses,
        onImported: () => imported++,
      );

      await settle();
      expect(requests, isEmpty, reason: 'signed out: nothing to send');

      signedIn.value = true;
      await settle();

      expect(requests, hasLength(1));
      expect(requests.single.method, 'PUT');
      expect(requests.single.url.path, '/api/guess/history');
      expect(jsonDecode(requests.single.body), {
        'type': 'daily',
        'targetLang': 'basque',
        'guesses': 3,
        'guessed': true,
      });
      expect((await saves.read())!.recorded, isTrue);
      expect(imported, 1);

      // Another account on the same device does not get it again.
      signedIn.value = false;
      signedIn.value = true;
      await settle();
      expect(requests, hasLength(1));

      sync.dispose();
    });

    test('runs at start when the app opens with a session', () async {
      SharedPreferences.setMockInitialValues({});
      await saves.write(_save(misses: 6, won: false));
      signedIn.value = true;

      DailySaveSync(signedIn: signedIn, saves: saves, guesses: guesses);
      await settle();

      expect(requests, hasLength(1));
    });

    test('a failure keeps the save for the next sign-in', () async {
      SharedPreferences.setMockInitialValues({});
      await saves.write(_save());
      status = 500;
      final sync = DailySaveSync(
        signedIn: signedIn,
        saves: saves,
        guesses: guesses,
      );

      expect(await sync.sync(), isFalse);
      expect((await saves.read())!.recorded, isFalse);
    });
  });
}
