import '../lang_guess/guess_models.dart';

/// What a player did, as `POST /api/logs/game` records it: opened a game that
/// is not over yet, tried a language (the right one included), traded an
/// attempt for a hint and how the game ended.
enum GameLogEvent { start, guess, hint, win, lose }

/// One event of a game. The device details and the visitor id are added by
/// `GameLogRepository`; the IP, the user agent and the player come from the
/// request itself.
class GameLog {
  const GameLog({
    required this.event,
    required this.gameId,
    required this.type,
    required this.targetLang,
    this.guessLang,
    this.hint,
    this.attempt,
    this.resumed,
  });

  final GameLogEvent event;

  /// Ties the events of one game together.
  final String gameId;
  final GameType type;
  final String targetLang;

  /// The language tried, for a [GameLogEvent.guess].
  final String? guessLang;

  /// The hint traded for, for a [GameLogEvent.hint].
  final HintKind? hint;

  /// The attempts used so far (guesses and traded hints), this one included.
  final int? attempt;

  /// A start that continues today's saved game.
  final bool? resumed;

  Map<String, dynamic> toRequest() => {
    'event': event.name,
    'gameId': gameId,
    'type': type.name,
    'targetLang': targetLang,
    'guessLang': ?guessLang,
    'hint': ?hint?.name,
    'attempt': ?attempt,
    'resumed': ?resumed,
  };
}
