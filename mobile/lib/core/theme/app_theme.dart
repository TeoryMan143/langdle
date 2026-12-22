import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'tokens.dart';

ThemeData buildAppTheme(Brightness brightness) {
  final neo = NeoPalette.of(brightness);

  // Only the family comes from google_fonts: its `TextTheme` helpers are built
  // on the `material_ui` package, not on `flutter/material.dart`.
  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: GoogleFonts.notoSans().fontFamily,
  );

  final outline = OutlineInputBorder(
    borderRadius: Neo.borderRadius,
    borderSide: const BorderSide(
      color: NeoColors.border,
      width: Neo.borderWidth,
    ),
  );

  return base.copyWith(
    scaffoldBackgroundColor: neo.background,
    colorScheme:
        (brightness == Brightness.dark
                ? const ColorScheme.dark()
                : const ColorScheme.light())
            .copyWith(
              primary: neo.main,
              onPrimary: NeoColors.mainForeground,
              secondary: NeoColors.softDet,
              surface: neo.secondaryBackground,
              onSurface: neo.foreground,
              error: NeoColors.incorrect,
            ),
    textTheme: base.textTheme.apply(
      bodyColor: neo.foreground,
      displayColor: neo.foreground,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: neo.secondaryBackground,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: outline,
      enabledBorder: outline,
      focusedBorder: outline.copyWith(
        borderSide: const BorderSide(color: NeoColors.border, width: 3),
      ),
      // The web marks an invalid field with a red ring.
      errorBorder: outline.copyWith(
        borderSide: const BorderSide(
          color: NeoColors.incorrect,
          width: Neo.borderWidth,
        ),
      ),
      focusedErrorBorder: outline.copyWith(
        borderSide: const BorderSide(color: NeoColors.incorrect, width: 3),
      ),
      errorStyle: const TextStyle(color: NeoColors.incorrect, fontSize: 13),
      errorMaxLines: 3,
      hintStyle: TextStyle(color: neo.faded(0.6)),
    ),
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: neo.foreground,
      selectionColor: neo.main,
      selectionHandleColor: NeoColors.softDet,
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: neo.foreground),
    tooltipTheme: TooltipThemeData(
      decoration: Neo.box(color: neo.secondaryBackground),
      textStyle: TextStyle(color: neo.foreground, fontSize: 14),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      margin: const EdgeInsets.symmetric(horizontal: 24),
      showDuration: const Duration(seconds: 4),
      triggerMode: TooltipTriggerMode.tap,
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: neo.secondaryBackground,
      contentTextStyle: TextStyle(color: neo.foreground),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: Neo.borderRadius,
        side: const BorderSide(color: NeoColors.border, width: Neo.borderWidth),
      ),
    ),
    // The web kit's switch: a 2px bordered pill, `main` when on.
    switchTheme: SwitchThemeData(
      // White on `main` when on; the text colour when off, or it vanishes on
      // the white track of the light theme.
      thumbColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? const Color(0xFFFFFFFF)
            : neo.foreground,
      ),
      trackColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? neo.main
            : neo.secondaryBackground,
      ),
      trackOutlineColor: const WidgetStatePropertyAll(NeoColors.border),
      trackOutlineWidth: const WidgetStatePropertyAll(Neo.borderWidth),
      overlayColor: const WidgetStatePropertyAll(Colors.transparent),
    ),
    dividerColor: NeoColors.border,
  );
}
