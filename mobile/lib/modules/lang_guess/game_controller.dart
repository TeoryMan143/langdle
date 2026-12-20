import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../core/i18n/translations.dart';
import '../../core/models/language.dart';
import '../../core/search/search.dart';
import '../auth/auth_controller.dart';
import '../game_logs/game_log_models.dart';
import '../game_logs/game_log_repository.dart';
import '../lang_data/lang_repository.dart';
import 'guess_models.dart';
import 'guess_repository.dart';
import 'streak_controller.dart';

enum GameStatus { loading, error, playing, won, lost }

/// What a guess attempt ended in, so the screen can react (clear the input,
/// show the result dialog).
enum GuessOutcome { rejected, missed, won, lost }

/// State of one game, daily or random: the web `GameProvider`.
class GameController extends ChangeNotifier with WidgetsBindingObserver {
  GameController({
    required this.type,
    required this._langs,
    required GuessRepository guesses,
    required this._saves,
    required this._auth,
    this._locale,
    this._logs,
    this._streaks,
  }) : _guessRepo = guesses {
    WidgetsBinding.instance.addObserver(this);
    start();
  }

  static const maxAttempts = 6;

  final GameType type;
  final LangRepository _langs;
  final GuessRepository _guessRepo;
  final DailySaveStore _saves;
  final AuthController _auth;

  /// Adds the exonyms translated in its locale to the search, as on the web.
  final LocaleController? _locale;

  /// Reports the game's events (`POST /logs/game`); none without it.
  final GameLogRepository? _logs;

  /// Counts a finished daily game in the streaks; none without it.
  final StreakController? _streaks;

  GameStatus _status = GameStatus.loading;
  Object? _error;
  Language? _target;
  LanguageSearch<LanguageName> _search = LanguageSearch(const []);
  List<LanguageGuess> _guesses = const [];
  HintUnlocks _unlocks = const {};
  LanguageName? _selected;
  String? _hint;
  bool _submitting = false;
  String? _startedOn;
  String _gameId = '';

  /// The finished daily game is in the history (see [DailySave.recorded]).
  bool _recorded = false;
  Timer? _hintTimer;
  bool _disposed = false;

  GameStatus get status => _status;
  Object? get error => _error;
  Language? get target => _target;
  List<LanguageGuess> get guesses => _guesses;
  LanguageName? get selected => _selected;
  bool get submitting => _submitting;
  bool get finished => _status == GameStatus.won || _status == GameStatus.lost;
  HintUnlocks get unlocks => _unlocks;

  /// Attempts used: the wrong guesses plus the hints traded for one each.
  int get _spent => _guesses.length + _unlocks.length;
  int get attemptsLeft => maxAttempts - _spent;

  /// A hint needs a guess to show on, and never takes the last attempt: the
  /// game would be lost without a guess to end it.
  bool canUnlock(HintKind kind) =>
      _status == GameStatus.playing &&
      _guesses.isNotEmpty &&
      !_unlocks.containsKey(kind) &&
      attemptsLeft > 1;

  /// Translation key of the transient hint above the input
  /// (`Game.selectToGuess`, `Game.langTried`), `null` when hidden.
  String? get hint => _hint;

  /// Loads a target (today's or a random one) and the search pool. A daily
  /// game resumes from today's save.
  Future<void> start() async {
    _status = GameStatus.loading;
    _error = null;
    _guesses = const [];
    _unlocks = const {};
    _selected = null;
    _recorded = false;
    _notify();

    try {
      final targetRequest = type == GameType.daily
          ? _guessRepo.daily()
          : _langs.random();
      final poolRequest = _langs.names(active: true);
      // Surfaces the first failure as is, without leaving the other unhandled.
      await Future.wait([targetRequest, poolRequest]);
      final target = await targetRequest;
      final pool = await poolRequest;

      _target = target;
      _search = LanguageSearch(pool, locale: _locale);
      _startedOn = utcDateString();
      _status = GameStatus.playing;
      _gameId = randomId();

      if (type == GameType.daily) {
        await _restoreDaily(target);
      }

      // Coming back to a finished daily game is not playing it.
      if (!finished) {
        _log(GameLogEvent.start, attempt: _spent, resumed: _spent > 0);
      }
    } catch (e) {
      _error = e;
      _status = GameStatus.error;
    }

    _notify();
  }

  Future<void> _restoreDaily(Language target) async {
    final save = await _saves.read();

    if (save == null ||
        save.date != utcDateString() ||
        save.targetId != target.id) {
      return;
    }

    _guesses = save.guesses;
    _unlocks = save.unlocks;
    _gameId = save.gameId ?? _gameId;
    _recorded = save.recorded;
    _status = save.won
        ? GameStatus.won
        : attemptsLeft <= 0
        ? GameStatus.lost
        : GameStatus.playing;
  }

  /// The playable languages matching [query], best first (all of them for an
  /// empty one): ranked here, on names read once, so typing never waits.
  List<LanguageName> search(String query) => _search.rank(query);

  void select(LanguageName? language) {
    if (_selected?.id == language?.id) return;
    _selected = language;
    _notify();
  }

  /// Trades one attempt for [kind], shown from the latest guess on.
  Future<void> unlockHint(HintKind kind) async {
    if (!canUnlock(kind)) return;

    _unlocks = {..._unlocks, kind: _guesses.length - 1};
    _log(GameLogEvent.hint, hint: kind, attempt: _spent);
    _notify();
    await _saveDaily();
  }

  Future<GuessOutcome> guess() async {
    final target = _target;
    final selected = _selected;

    if (target == null || finished || _submitting) {
      return GuessOutcome.rejected;
    }

    if (selected == null) {
      _showHint('Game.selectToGuess');
      return GuessOutcome.rejected;
    }

    if (_guesses.any((g) => g.language.id == selected.id)) {
      _showHint('Game.langTried');
      return GuessOutcome.rejected;
    }

    _submitting = true;
    _notify();

    // The attempts used so far, plus this guess.
    final attempt = _spent + 1;

    try {
      final result = selected.id == target.id
          ? Guessed(target)
          : await _guessRepo.check(selected.id, target.id);

      _log(GameLogEvent.guess, guessLang: selected.id, attempt: attempt);

      switch (result) {
        case Guessed():
          _status = GameStatus.won;
          _log(GameLogEvent.win, attempt: attempt);
        case Missed(:final matching):
          _guesses = [
            ..._guesses,
            LanguageGuess(language: selected, matching: matching),
          ];
          if (attemptsLeft <= 0) {
            _status = GameStatus.lost;
            _log(GameLogEvent.lose, attempt: attempt);
          }
      }

      _selected = null;
      await _saveDaily();

      if (finished) {
        if (type == GameType.daily) {
          unawaited(
            _streaks?.recordDaily(
              _startedOn ?? utcDateString(),
              _status == GameStatus.won,
            ),
          );
        }
        unawaited(_saveHistory(target));
      }

      return switch (_status) {
        GameStatus.won => GuessOutcome.won,
        GameStatus.lost => GuessOutcome.lost,
        _ => GuessOutcome.missed,
      };
    } finally {
      _submitting = false;
      _notify();
    }
  }

  Future<void> _saveDaily() async {
    final target = _target;

    if (type != GameType.daily || target == null) {
      return;
    }

    await _saves.write(
      DailySave(
        date: _startedOn ?? utcDateString(),
        targetId: target.id,
        guesses: _guesses,
        won: _status == GameStatus.won,
        gameId: _gameId,
        recorded: _recorded,
        unlocks: _unlocks,
      ),
    );
  }

  /// Fire and forget: the repository swallows its own failures.
  void _log(
    GameLogEvent event, {
    String? guessLang,
    HintKind? hint,
    int? attempt,
    bool? resumed,
  }) {
    final target = _target;
    final logs = _logs;

    if (target == null || logs == null) return;

    unawaited(
      logs.log(
        GameLog(
          event: event,
          gameId: _gameId,
          type: type,
          targetLang: target.id,
          guessLang: guessLang,
          hint: hint,
          attempt: attempt,
          resumed: resumed,
        ),
      ),
    );
  }

  /// Adds the finished game to the user's history, like the web does when
  /// signed in. A failure only loses that entry, never the game.
  Future<void> _saveHistory(Language target) async {
    if (!_auth.signedIn) return;

    final won = _status == GameStatus.won;

    try {
      await _guessRepo.saveHistory(
        GameRecord(
          type: type,
          targetLang: target.id,
          // The attempts used, plus the right guess when there was one.
          guesses: _spent + (won ? 1 : 0),
          guessed: won,
        ),
      );

      if (type == GameType.daily) {
        _recorded = true;
        await _saveDaily();
      }
    } catch (e) {
      debugPrint('Game not added to the history: $e');
    }
  }

  void _showHint(String key) {
    _hint = key;
    _hintTimer?.cancel();
    _hintTimer = Timer(const Duration(seconds: 4), () {
      _hint = null;
      _notify();
    });
    _notify();
  }

  /// The daily language rolls at 00:00 UTC: reload when the day has changed.
  void refreshIfNewDay() {
    if (type == GameType.daily &&
        _startedOn != null &&
        _startedOn != utcDateString() &&
        _status != GameStatus.loading) {
      start();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      refreshIfNewDay();
    }
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _hintTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}
