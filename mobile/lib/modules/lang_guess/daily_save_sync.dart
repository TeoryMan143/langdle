import 'dart:async';

import 'package:flutter/foundation.dart';

import 'game_controller.dart';
import 'guess_models.dart';
import 'guess_repository.dart';

/// Adds today's daily game to the history of whoever signs in, when it was
/// played signed out (the web `useDaySaveSync`). Runs when the app opens with
/// a session and on every sign-in; a failure is retried on the next one.
class DailySaveSync {
  DailySaveSync({
    required this._signedIn,
    required this._saves,
    required this._guesses,
    this.onImported,
  }) {
    _signedIn.addListener(_onAuthChange);
    _onAuthChange();
  }

  final ValueListenable<bool> _signedIn;
  final DailySaveStore _saves;
  final GuessRepository _guesses;

  /// Called after a game was imported, to tell the user.
  final VoidCallback? onImported;

  void _onAuthChange() {
    if (_signedIn.value) unawaited(sync());
  }

  /// Imports the saved game if it is today's, finished and not in a history.
  /// Answers whether it did.
  Future<bool> sync() async {
    final save = await _saves.read();
    final record = save == null ? null : unrecordedGame(save);

    if (save == null || record == null) return false;

    try {
      await _guesses.saveHistory(record);
      await _saves.write(save.copyWith(recorded: true));
      onImported?.call();
      return true;
    } catch (e) {
      debugPrint('Saved game not imported to the history: $e');
      return false;
    }
  }

  void dispose() => _signedIn.removeListener(_onAuthChange);
}

/// The history entry of [save], or `null` while there is nothing to import:
/// no finished game of today, or one already in a history. The winning guess
/// is not among the saved guesses, so a win counts one more.
GameRecord? unrecordedGame(DailySave save, [DateTime? now]) {
  final spent = save.guesses.length + save.unlocks.length;
  final finished = save.won || spent >= GameController.maxAttempts;

  if (save.recorded || !finished || save.date != utcDateString(now)) {
    return null;
  }

  return GameRecord(
    type: GameType.daily,
    targetLang: save.targetId,
    guesses: spent + (save.won ? 1 : 0),
    guessed: save.won,
  );
}
