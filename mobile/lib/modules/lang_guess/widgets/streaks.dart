import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show OverflowBoxFit;
import 'package:flutter_svg/flutter_svg.dart';
import 'package:provider/provider.dart';

import '../../../core/i18n/translations.dart';
import '../../../core/theme/tokens.dart';
import '../guess_models.dart';
import '../streak_controller.dart';

/// A streak this long or more catches fire, one level per threshold.
const _fireLevels = [10, 20, 50, 100];
// At most two flames a side, so a counter still fits a phone: higher levels
// burn bigger, faster and on hotter tiles instead.
const _flames = [0, 1, 2, 2, 2];
const _flameSizes = [0.0, 20.0, 24.0, 30.0, 36.0];
// `null` is the theme's plain surface.
const _tileColors = [null, null, null, NeoColors.partial, NeoColors.incorrect];
const _digitSize = 30.0;

/// The web's two-tone flame (`core/components/icons/flame.tsx`).
const _flameSvg = '''
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <path fill="#ff2c2c" stroke="#000" stroke-width="1.5" stroke-linejoin="round" d="M12 1.5C13 5 18 7.5 18 13.5a6 6 0 0 1-12 0c0-2.6 1.3-4.5 2.8-5.8c-.1 1.8.5 3.2 1.7 3.8C10.2 8 10.4 4.6 12 1.5Z"/>
  <path fill="#facc00" d="M12 11c.6 1.6 2.8 2.6 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.6 1.2-2.6 1.8-3.5c.1 1 .5 1.5 1 1.6c-.2-1.1 0-2.1 0-3.1Z"/>
</svg>''';

/// The play and win streaks of the daily game, rolling up like a mechanical
/// counter when shown (the web `Streaks`). Needs the app's
/// [StreakController].
class DailyStreaks extends StatelessWidget {
  const DailyStreaks({super.key});

  @override
  Widget build(BuildContext context) {
    final streaks = context.watch<StreakController>().streaks;

    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 24,
      runSpacing: 12,
      children: [
        _StreakCounter(
          label: context.t('Game.playStreak'),
          streak: streaks?.play,
        ),
        _StreakCounter(
          label: context.t('Game.winStreak'),
          streak: streaks?.win,
        ),
      ],
    );
  }
}

class _StreakCounter extends StatelessWidget {
  const _StreakCounter({required this.label, this.streak});

  final String label;
  final Streak? streak;

  @override
  Widget build(BuildContext context) {
    final value = streak?.current ?? 0;
    final level = _fireLevels.where((min) => value >= min).length;
    // From the right, so the units wheel stays the units wheel at 9 → 10.
    final digits = '$value'.split('').map(int.parse).toList().reversed;
    final best = streak?.best;

    return MergeSemantics(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(label, style: NeoText.heading(14)),
          const SizedBox(height: 4),
          Semantics(
            label: '$value',
            child: ExcludeSemantics(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _Flames(level: level),
                  const SizedBox(width: 4),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    textDirection: TextDirection.rtl,
                    children: [
                      for (final (place, digit) in digits.indexed)
                        Padding(
                          key: ValueKey(place),
                          padding: const EdgeInsets.only(left: 2),
                          child: _DigitWheel(
                            digit: digit,
                            place: place,
                            color:
                                _tileColors[level] ??
                                context.neo.secondaryBackground,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 4),
                  _Flames(level: level),
                ],
              ),
            ),
          ),
          if (best != null) ...[
            const SizedBox(height: 4),
            Text(
              context.t('Game.bestStreak', {'best': '$best'}),
              style: TextStyle(fontSize: 12, color: context.neo.faded(0.7)),
            ),
          ],
        ],
      ),
    );
  }
}

/// One digit tile: the 0–9 strip slides to [digit], from 0 when first shown.
class _DigitWheel extends StatelessWidget {
  const _DigitWheel({
    required this.digit,
    required this.place,
    required this.color,
  });

  final int digit;
  final int place;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final style = NeoText.heading(
      _digitSize,
    ).copyWith(height: 1, fontFeatures: const [FontFeature.tabularFigures()]);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
      decoration: Neo.box(color: color),
      child: SizedBox(
        height: _digitSize,
        child: ClipRect(
          child: OverflowBox(
            alignment: Alignment.topCenter,
            // As wide as a digit, inside a Row that sets no width.
            fit: OverflowBoxFit.deferToChild,
            maxHeight: _digitSize * 10,
            child: TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: digit.toDouble()),
              // Higher places turn slower, like a mechanical counter.
              duration: Duration(milliseconds: 800 + place * 400),
              curve: Curves.easeOut,
              builder: (context, at, strip) => Transform.translate(
                offset: Offset(0, -at * _digitSize),
                child: strip,
              ),
              child: Column(
                children: [
                  for (var d = 0; d < 10; d++)
                    SizedBox(
                      height: _digitSize,
                      child: Text('$d', style: style),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Flames extends StatefulWidget {
  const _Flames({required this.level});

  final int level;

  @override
  State<_Flames> createState() => _FlamesState();
}

class _FlamesState extends State<_Flames> with SingleTickerProviderStateMixin {
  late final _flicker = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(_Flames old) {
    super.didUpdateWidget(old);
    if (old.level != widget.level) _sync();
  }

  /// Faster at higher levels; still for anyone who asked for less motion.
  void _sync() {
    if (widget.level == 0 || MediaQuery.disableAnimationsOf(context)) {
      _flicker.stop();
      return;
    }

    _flicker
      ..duration = Duration(milliseconds: 900 - widget.level * 100)
      ..repeat();
  }

  @override
  void dispose() {
    _flicker.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final level = widget.level;

    if (level == 0) return const SizedBox.shrink();

    final size = _flameSizes[level];

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < _flames[level]; i++)
          AnimatedBuilder(
            animation: _flicker,
            builder: (context, flame) {
              // Each flame a little behind the one before it.
              final t = (_flicker.value - i * 0.15) % 1;
              return Transform(
                alignment: Alignment.bottomCenter,
                transform: Matrix4.identity()
                  ..rotateZ(_lerp(t, const [-6, 6, -3, -6]) * 3.14159 / 180)
                  ..scaleByDouble(1, _lerp(t, const [1, 1.25, 0.95, 1]), 1, 1),
                child: flame,
              );
            },
            child: SvgPicture.string(_flameSvg, width: size, height: size),
          ),
      ],
    );
  }
}

/// [t] (0–1) through evenly spaced keyframes, like motion's arrays.
double _lerp(double t, List<double> frames) {
  final at = t * (frames.length - 1);
  final i = at.floor().clamp(0, frames.length - 2);
  return frames[i] + (frames[i + 1] - frames[i]) * (at - i);
}
