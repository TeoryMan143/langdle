import '../../core/models/language.dart';

enum GameType { daily, random }

List<String> _strings(Object? value) =>
    value is List ? value.whereType<String>().toList() : const [];

/// How a guess is related to the target: same branch, same family only, or
/// another family.
enum GuessRelation { genus, family, none }

/// Clues from where the guess and the target are spoken and how they are
/// related (`hints` of `GET /api/guess/:id`). Each one may be missing.
class GuessHints {
  const GuessHints({this.distanceKm, this.bearing, this.relation});

  factory GuessHints.fromJson(Map<String, dynamic> json) => GuessHints(
    distanceKm: (json['distanceKm'] as num?)?.round(),
    bearing: (json['bearing'] as num?)?.toDouble(),
    relation: GuessRelation.values.asNameMap()[json['relation']],
  );

  /// Great-circle distance from the guess to the target.
  final int? distanceKm;

  /// Direction from the guess towards the target, degrees clockwise from
  /// north. Missing when both are spoken at the same point.
  final double? bearing;
  final GuessRelation? relation;

  bool get isEmpty => distanceKm == null && relation == null;

  Map<String, dynamic> toJson() => {
    'distanceKm': ?distanceKm,
    'bearing': ?bearing,
    'relation': ?relation?.name,
  };
}

/// The hints a player trades one attempt each for (the web `HintKind`).
enum HintKind { location, family }

/// The hints traded for so far, each with the index of the first guess it
/// shows on: the latest guess when it was traded, and every guess after it.
typedef HintUnlocks = Map<HintKind, int>;

/// The part of the [index]-th guess's [hints] the player traded for (the web
/// `visibleHints`).
GuessHints visibleHints(GuessHints? hints, HintUnlocks unlocks, int index) {
  bool shows(HintKind kind) => index >= (unlocks[kind] ?? index + 1);
  final location = shows(HintKind.location);

  return GuessHints(
    distanceKm: location ? hints?.distanceKm : null,
    bearing: location ? hints?.bearing : null,
    relation: shows(HintKind.family) ? hints?.relation : null,
  );
}

/// How the features of a guess compare with the target language.
class LanguageMatching {
  const LanguageMatching({
    required this.correct,
    required this.partial,
    required this.incorrect,
    this.hints,
  });

  factory LanguageMatching.fromJson(Map<String, dynamic> json) =>
      LanguageMatching(
        correct: _strings(json['correct']),
        partial: _strings(json['partial']),
        incorrect: _strings(json['incorrect']),
        hints: json['hints'] is Map<String, dynamic>
            ? GuessHints.fromJson(json['hints'] as Map<String, dynamic>)
            : null,
      );

  final List<String> correct;
  final List<String> partial;
  final List<String> incorrect;

  /// Answered by servers that know where the languages are spoken.
  final GuessHints? hints;

  Map<String, dynamic> toJson() => {
    'correct': correct,
    'partial': partial,
    'incorrect': incorrect,
    'hints': ?hints?.toJson(),
  };
}

/// A wrong guess, kept with its matching for the guesses list.
class LanguageGuess {
  const LanguageGuess({required this.language, required this.matching});

  factory LanguageGuess.fromJson(Map<String, dynamic> json) => LanguageGuess(
    // Saves made before the guesses kept names only carry a whole language;
    // its names are all that is read.
    language: LanguageName.fromJson(json['language'] as Map<String, dynamic>),
    matching: LanguageMatching.fromJson(
      json['matching'] as Map<String, dynamic>,
    ),
  );

  final LanguageName language;
  final LanguageMatching matching;

  Map<String, dynamic> toJson() => {
    'language': language.toJson(),
    'matching': matching.toJson(),
  };
}

/// `GET /api/guess/:id` answers the target itself when the guess is right,
/// the feature matching otherwise.
sealed class GuessResult {
  const GuessResult();

  factory GuessResult.fromJson(Map<String, dynamic> json) =>
      json['guessed'] is Map<String, dynamic>
      ? Guessed(Language.fromJson(json['guessed'] as Map<String, dynamic>))
      : Missed(LanguageMatching.fromJson(json));
}

class Guessed extends GuessResult {
  const Guessed(this.target);

  final Language target;
}

class Missed extends GuessResult {
  const Missed(this.matching);

  final LanguageMatching matching;
}

/// A finished game of the signed in user's history (`/api/guess/history`).
class GameRecord {
  const GameRecord({
    required this.type,
    required this.targetLang,
    required this.guesses,
    required this.guessed,
    this.id,
    this.date,
  });

  factory GameRecord.fromJson(Map<String, dynamic> json) => GameRecord(
    id: json['id'] as String?,
    date: json['date'] as String?,
    type: json['type'] == 'random' ? GameType.random : GameType.daily,
    targetLang: json['targetLang'] as String,
    guesses: (json['guesses'] as num).toInt(),
    guessed: json['guessed'] as bool,
  );

  /// Set by the API once stored.
  final String? id;

  /// The day the API stored it (`yyyy-mm-dd`).
  final String? date;
  final GameType type;

  /// Id of the language to guess.
  final String targetLang;

  /// Attempts used, the right one included.
  final int guesses;
  final bool guessed;

  /// The `PUT /api/guess/history` body.
  Map<String, dynamic> toRequest() => {
    'type': type.name,
    'targetLang': targetLang,
    'guesses': guesses,
    'guessed': guessed,
  };
}

/// A run of consecutive days: the one still going and the longest ever.
class Streak {
  const Streak({required this.current, required this.best});

  factory Streak.fromJson(Map<String, dynamic> json) => Streak(
    current: (json['current'] as num).toInt(),
    best: (json['best'] as num).toInt(),
  );

  static const none = Streak(current: 0, best: 0);

  final int current;
  final int best;

  @override
  bool operator ==(Object other) =>
      other is Streak && other.current == current && other.best == best;

  @override
  int get hashCode => Object.hash(current, best);
}

/// The daily game's streaks (`GET /api/guess/streaks`): days played and days
/// won.
class Streaks {
  const Streaks({required this.play, required this.win});

  factory Streaks.fromJson(Map<String, dynamic> json) => Streaks(
    play: Streak.fromJson(json['play'] as Map<String, dynamic>),
    win: Streak.fromJson(json['win'] as Map<String, dynamic>),
  );

  final Streak play;
  final Streak win;
}
