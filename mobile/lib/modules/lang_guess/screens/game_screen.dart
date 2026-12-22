import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/i18n/translations.dart';
import '../../../core/models/language.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/ui/async_view.dart';
import '../../../core/ui/lang_flag.dart';
import '../../../core/ui/neo_button.dart';
import '../../../core/ui/neo_dialog.dart';
import '../../auth/widgets/signup_hint.dart';
import '../game_controller.dart';
import '../guess_models.dart';
import '../widgets/daily_timer.dart';
import '../widgets/guess_search.dart';
import '../widgets/guesses_list.dart';
import '../widgets/streaks.dart';

/// A whole game screen, daily or random, driven by the [GameController]
/// above it.
class GameScreen extends StatelessWidget {
  const GameScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final game = context.watch<GameController>();

    return switch (game.status) {
      GameStatus.loading => const NeoLoading(),
      GameStatus.error => NeoError(error: game.error!, onRetry: game.start),
      _ => RefreshIndicator(
        color: NeoColors.mainForeground,
        backgroundColor: context.neo.main,
        onRefresh: game.start,
        child: ListView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
          children: [
            Text(
              context.t(
                game.type == GameType.daily ? 'Home.title' : 'Game.guessRandom',
              ),
              textAlign: TextAlign.center,
              style: NeoText.display(44),
            ),
            if (game.type == GameType.random) ...[
              const SizedBox(height: 8),
              Center(
                child: NeoButton(
                  variant: NeoButtonVariant.neutral,
                  onPressed: game.start,
                  semanticLabel: context.t('Mobile.newRandom'),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.shuffle_rounded),
                      const SizedBox(width: 8),
                      Text(context.t('Mobile.newRandom')),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 24),
            GuessSearch(
              onOutcome: (outcome) => _showResult(context, outcome, game),
            ),
            const SizedBox(height: 20),
            const _Status(),
            if (!game.finished) const _HintUnlocks(),
            if (game.type == GameType.daily) ...[
              const SizedBox(height: 8),
              Center(child: DailyTimer(onReset: game.refreshIfNewDay)),
              const SizedBox(height: 16),
              const DailyStreaks(),
            ],
            const SizedBox(height: 20),
            const GuessesList(),
          ],
        ),
      ),
    };
  }

  Future<void> _showResult(
    BuildContext context,
    GuessOutcome outcome,
    GameController game,
  ) async {
    final target = game.target;

    if (target == null ||
        (outcome != GuessOutcome.won && outcome != GuessOutcome.lost)) {
      return;
    }

    final won = outcome == GuessOutcome.won;
    final t = context.read<LocaleController>().t;

    await showNeoDialog(
      context,
      title: t(won ? 'Game.congrats' : 'Game.nextOne'),
      child: Column(
        children: [
          Text(
            t(won ? 'Game.youGuessed' : 'Game.theLangWas', {
              'lang': target.name,
            }),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          LangFlag(target.id, width: 192, height: 128),
          if (game.type == GameType.daily) ...[
            const SizedBox(height: 16),
            const DailyStreaks(),
          ],
        ],
      ),
    );
    await showSignUpHint();
  }
}

/// Trades one attempt for the location or the family hint (the web
/// `HintUnlocks`), each shown from the latest guess on. A claimed hint stays
/// in place, pressed in and checked, so nothing around it moves.
class _HintUnlocks extends StatelessWidget {
  const _HintUnlocks();

  static const _hints = [
    (HintKind.location, 'Game.unlockLocation', Icons.place_outlined),
    (HintKind.family, 'Game.unlockFamily', Icons.circle),
  ];

  @override
  Widget build(BuildContext context) {
    final game = context.watch<GameController>();

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Column(
        children: [
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final (kind, key, icon) in _hints)
                _ClaimPop(
                  claimed: game.unlocks.containsKey(kind),
                  child: _hintButton(context, game, kind, key, icon),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            context.t('Game.unlockCost'),
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: context.neo.faded(0.7)),
          ),
        ],
      ),
    );
  }

  Widget _hintButton(
    BuildContext context,
    GameController game,
    HintKind kind,
    String key,
    IconData icon,
  ) {
    final claimed = game.unlocks.containsKey(kind);
    final shown = claimed ? Icons.check_rounded : icon;
    final button = NeoButton(
      variant: claimed ? NeoButtonVariant.noShadow : NeoButtonVariant.neutral,
      color: claimed ? context.neo.main : null,
      semanticLabel: claimed
          ? '${context.t(key)} (${context.t('Game.hintClaimed')})'
          : null,
      onPressed: game.canUnlock(kind) ? () => game.unlockHint(kind) : null,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          // One width for every icon, so the check does not resize the button.
          SizedBox(
            width: 18,
            child: Icon(shown, size: shown == Icons.circle ? 10 : 18),
          ),
          const SizedBox(width: 6),
          Text(context.t(key)),
        ],
      ),
    );

    // Pressed in: where a shadowed button sits while held down.
    return claimed
        ? Transform.translate(offset: Neo.shadowOffset, child: button)
        : button;
  }
}

/// Pops [child] once when it becomes [claimed]; a game resumed with it
/// claimed shows it still.
class _ClaimPop extends StatelessWidget {
  const _ClaimPop({required this.claimed, required this.child});

  final bool claimed;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final end = claimed ? 1.0 : 0.0;

    return TweenAnimationBuilder<double>(
      // Starts at its end on the first build: no pop for a resumed game.
      tween: Tween(begin: end, end: end),
      duration: const Duration(milliseconds: 350),
      builder: (context, t, child) => Transform.scale(
        scale: 1 + 0.12 * math.sin(math.pi * t),
        child: child,
      ),
      child: child,
    );
  }
}

/// Attempts left while playing, the target once the game is over.
class _Status extends StatelessWidget {
  const _Status();

  @override
  Widget build(BuildContext context) {
    final game = context.watch<GameController>();
    final style = TextStyle(color: context.neo.faded(0.7));

    if (!game.finished) {
      return Text(
        '${context.t('Game.attLeft')}: ${game.attemptsLeft}',
        textAlign: TextAlign.center,
        style: style,
      );
    }

    final Language target = game.target!;

    return Wrap(
      alignment: WrapAlignment.center,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 8,
      children: [
        Text(
          '${context.t(game.type == GameType.daily ? 'Game.dailyLang' : 'Game.randomLang')}:',
          style: style,
        ),
        LangFlag(target.id),
        Text(target.label(context), style: style),
      ],
    );
  }
}
