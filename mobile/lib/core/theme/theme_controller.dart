import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The light or dark theme: the system's until the player picks one, then
/// that one, kept on the device like the web's `theme` in `localStorage`.
class ThemeController extends ChangeNotifier {
  static const _prefsKey = 'theme';

  ThemeMode _mode = ThemeMode.system;

  ThemeMode get mode => _mode;

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    _mode = switch (prefs.getString(_prefsKey)) {
      'dark' => ThemeMode.dark,
      'light' => ThemeMode.light,
      _ => ThemeMode.system,
    };
    notifyListeners();
  }

  Future<void> setDark(bool dark) async {
    _mode = dark ? ThemeMode.dark : ThemeMode.light;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefsKey, dark ? 'dark' : 'light');
  }
}
