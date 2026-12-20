import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/i18n/translations.dart';
import '../auth_controller.dart';

const _seenKey = 'signup-hint-seen';
final _tooltip = GlobalKey<TooltipState>();

/// Wraps the icon of the account tab with the invitation to sign up that
/// [showSignUpHint] opens (the web `SignUpHint`).
class SignUpHint extends StatelessWidget {
  const SignUpHint({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final signedIn = context.watch<AuthController>().signedIn;

    return Tooltip(
      key: _tooltip,
      // An empty message is no tooltip at all.
      message: signedIn ? '' : context.t('Nav.signUpHint'),
      triggerMode: TooltipTriggerMode.manual,
      preferBelow: false,
      child: child,
    );
  }
}

/// Invites a signed out player to sign up, once per device. Stays open until
/// the next tap.
Future<void> showSignUpHint() async {
  final prefs = await SharedPreferences.getInstance();

  if (prefs.getBool(_seenKey) ?? false) return;

  if (_tooltip.currentState?.ensureTooltipVisible() ?? false) {
    await prefs.setBool(_seenKey, true);
  }
}
