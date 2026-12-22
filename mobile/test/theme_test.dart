import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:langdle_app/core/theme/theme_controller.dart';
import 'package:langdle_app/core/theme/tokens.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('follows the system until the player chooses', () async {
    SharedPreferences.setMockInitialValues({});
    final theme = ThemeController();
    await theme.load();

    expect(theme.mode, ThemeMode.system);
  });

  test('keeps the chosen theme on the device', () async {
    SharedPreferences.setMockInitialValues({});
    await ThemeController().setDark(true);

    final reloaded = ThemeController();
    await reloaded.load();

    expect(reloaded.mode, ThemeMode.dark);
  });

  test('chooses light, even on a dark system', () async {
    SharedPreferences.setMockInitialValues({'theme': 'dark'});
    final theme = ThemeController();
    await theme.load();

    await theme.setDark(false);

    expect(theme.mode, ThemeMode.light);
  });

  testWidgets('the palette follows the theme', (tester) async {
    Future<NeoPalette> paletteOf(Brightness brightness) async {
      late NeoPalette palette;
      await tester.pumpWidget(
        Theme(
          data: ThemeData(brightness: brightness),
          child: Builder(
            builder: (context) {
              palette = context.neo;
              return const SizedBox();
            },
          ),
        ),
      );
      return palette;
    }

    final light = await paletteOf(Brightness.light);
    final dark = await paletteOf(Brightness.dark);

    expect(light.background, NeoPalette.light.background);
    expect(dark.background, NeoPalette.dark.background);
    expect(dark.foreground, isNot(light.foreground));
  });
}
