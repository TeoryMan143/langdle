import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'core/api/api_client.dart';
import 'core/i18n/translations.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'modules/auth/auth_controller.dart';
import 'modules/auth/auth_repository.dart';
import 'modules/game_logs/game_log_repository.dart';
import 'modules/lang_data/lang_repository.dart';
import 'modules/lang_guess/daily_save_sync.dart';
import 'modules/lang_guess/guess_repository.dart';
import 'modules/lang_guess/streak_controller.dart';
import 'modules/lang_permissions/permission_repository.dart';
import 'modules/meta/meta_repository.dart';
import 'modules/user_profile/profile_repository.dart';
import 'router.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final api = ApiClient();
  final auth = AuthController(
    api: api,
    repository: AuthRepository(api),
    store: SessionStore(),
  );
  final locale = LocaleController();
  final theme = ThemeController();
  await Future.wait([locale.load(), theme.load(), auth.restore()]);

  SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.dark);

  runApp(LangdleApp(api: api, locale: locale, theme: theme, auth: auth));
}

class LangdleApp extends StatefulWidget {
  const LangdleApp({
    super.key,
    required this.api,
    required this.locale,
    required this.theme,
    required this.auth,
  });

  final ApiClient api;
  final LocaleController locale;
  final ThemeController theme;
  final AuthController auth;

  @override
  State<LangdleApp> createState() => _LangdleAppState();
}

class _LangdleAppState extends State<LangdleApp> {
  late final GoRouter _router = buildRouter(widget.auth);
  final _messenger = GlobalKey<ScaffoldMessengerState>();

  // Created here rather than lazily by their providers: [DailySaveSync] needs
  // the same instances from the start.
  late final _guesses = GuessRepository(widget.api);
  final _saves = DailySaveStore();
  late final DailySaveSync _saveSync;

  @override
  void initState() {
    super.initState();
    _saveSync = DailySaveSync(
      signedIn: widget.auth.signedInChanges,
      saves: _saves,
      guesses: _guesses,
      onImported: () => _messenger.currentState?.showSnackBar(
        SnackBar(content: Text(widget.locale.t('Game.historyImported'))),
      ),
    );
  }

  @override
  void dispose() {
    _saveSync.dispose();
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final api = widget.api;

    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: widget.locale),
        ChangeNotifierProvider.value(value: widget.theme),
        ChangeNotifierProvider.value(value: widget.auth),
        Provider.value(value: api),
        Provider(create: (_) => LangRepository(api)),
        Provider(create: (_) => PermissionRepository(api)),
        Provider.value(value: _guesses),
        Provider(create: (_) => MetaRepository(api)),
        Provider(create: (_) => ProfileRepository(api)),
        Provider.value(value: _saves),
        Provider(create: (_) => GameLogRepository(api, locale: widget.locale)),
        ChangeNotifierProvider(
          create: (_) => StreakController(auth: widget.auth, guesses: _guesses),
        ),
      ],
      child: Consumer2<LocaleController, ThemeController>(
        builder: (context, locale, theme, _) => MaterialApp.router(
          title: 'Langdle',
          debugShowCheckedModeBanner: false,
          theme: buildAppTheme(Brightness.light),
          darkTheme: buildAppTheme(Brightness.dark),
          themeMode: theme.mode,
          locale: locale.locale,
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          supportedLocales: [
            for (final code in LocaleController.supported) Locale(code),
          ],
          routerConfig: _router,
          scaffoldMessengerKey: _messenger,
        ),
      ),
    );
  }
}
