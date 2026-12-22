import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:langdle_app/core/api/api_client.dart';
import 'package:langdle_app/core/i18n/translations.dart';
import 'package:langdle_app/core/theme/theme_controller.dart';
import 'package:langdle_app/main.dart';
import 'package:langdle_app/modules/auth/auth_controller.dart';
import 'package:langdle_app/modules/auth/auth_models.dart';
import 'package:langdle_app/modules/auth/auth_repository.dart';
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

const _misses = ['german', 'greek', 'hindi', 'irish', 'thai', 'zulu'];

/// Today's language is `basque`; every other guess misses it.
ApiClient _api() => ApiClient(
  baseUrl: 'http://test',
  client: MockClient((request) async {
    final body = switch (request.url.path) {
      '/api/guess/daily' => _lang('basque'),
      '/api/lang/names' => [
        for (final id in ['basque', ..._misses]) _lang(id),
      ],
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
      '/api/guess/streaks' => {
        'play': {'current': 1, 'best': 1},
        'win': {'current': 1, 'best': 1},
      },
      _ => {
        'correct': <String>[],
        'partial': <String>[],
        'incorrect': <String>[],
      },
    };

    return http.Response(jsonEncode(body), 200);
  }),
);

Future<void> _pumpApp(WidgetTester tester, {bool signIn = false}) async {
  // Wider than a phone: the test font is, and the header would overflow.
  tester.view.physicalSize = const Size(700, 1000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  final api = _api();
  final locale = LocaleController();
  final auth = AuthController(
    api: api,
    repository: AuthRepository(api),
    store: _MemoryStore(),
  );
  await tester.runAsync(() async {
    await locale.load();
    if (signIn) await auth.signIn(nickname: 'teo', password: 'secret123');
  });

  await tester.pumpWidget(
    LangdleApp(
      key: UniqueKey(),
      api: api,
      locale: locale,
      theme: ThemeController(),
      auth: auth,
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _guess(WidgetTester tester, String lang) async {
  await tester.enterText(find.byType(TextField), lang);
  await tester.pumpAndSettle();
  await tester.tap(find.text(lang).last);
  await tester.pumpAndSettle();
  await tester.tap(find.text('Guess'));
  await tester.pumpAndSettle();
}

Future<void> _closeDialog(WidgetTester tester) async {
  expect(find.byType(Dialog), findsOneWidget);
  await tester.tap(find.text('Close'));
  await tester.pumpAndSettle();
  expect(find.byType(Dialog), findsNothing);
}

final _hint = find.text('Create an account to save your progress');

void main() {
  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('shows over the account tab once the final dialog closes', (
    tester,
  ) async {
    await _pumpApp(tester);
    await _guess(tester, 'basque');
    expect(_hint, findsNothing);

    await _closeDialog(tester);

    expect(_hint, findsOneWidget);
    final tab = tester.getRect(find.byIcon(Icons.person_rounded));
    final hint = tester.getRect(_hint);
    expect(hint.bottom, lessThan(tab.top));
    expect(hint.right, greaterThan(tab.left));
  });

  testWidgets('shows after a lost game too', (tester) async {
    await _pumpApp(tester);
    for (final lang in _misses) {
      await _guess(tester, lang);
    }

    await _closeDialog(tester);

    expect(_hint, findsOneWidget);
  });

  testWidgets('goes away on a tap and never comes back', (tester) async {
    await _pumpApp(tester);
    await _guess(tester, 'basque');
    await _closeDialog(tester);

    await tester.tapAt(const Offset(350, 500));
    await tester.pumpAndSettle();
    expect(_hint, findsNothing);

    // Another day: the same device with no game saved.
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('day-save');
    await _pumpApp(tester);
    await _guess(tester, 'basque');
    await _closeDialog(tester);

    expect(_hint, findsNothing);
  });

  testWidgets('never shows to a signed in player', (tester) async {
    await _pumpApp(tester, signIn: true);
    await _guess(tester, 'basque');
    await _closeDialog(tester);

    expect(_hint, findsNothing);
  });
}
