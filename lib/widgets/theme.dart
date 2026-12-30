import 'package:flutter/material.dart';

abstract final class Tone {
  static const deep = Color(0xFF0B2A30), paper = Color(0xFFF6E7C8), paper2 = Color(0xFFEBD6AB);
  static const text = Color(0xFF2B1D12), soft = Color(0xFF6B4A2C), brass = Color(0xFFD9A441), cream = Color(0xFFFFF3D6);
  static const wood = Color(0xFF5B3018), woodDark = Color(0xFF3A1D0E), woodLight = Color(0xFF8A4D27);
  static const players = [Color(0xFFD5322B), Color(0xFF1F9A57), Color(0xFFF3AE12), Color(0xFF2467D6)];
}

const head = TextStyle(fontFamily: 'Baloo2', fontWeight: FontWeight.w700, height: 1.1, letterSpacing: 0, color: Tone.text);

ThemeData ludoTheme() => ThemeData(
      useMaterial3: true,
      fontFamily: 'Nunito',
      scaffoldBackgroundColor: Colors.transparent,
      colorScheme: ColorScheme.fromSeed(seedColor: Tone.wood, surface: Tone.paper),
      textTheme: const TextTheme(
        bodyMedium: TextStyle(fontSize: 16, letterSpacing: 0, height: 1.35, fontWeight: FontWeight.w600, color: Tone.text),
        bodySmall: TextStyle(fontSize: 14, letterSpacing: 0, height: 1.25, fontWeight: FontWeight.w600, color: Tone.soft),
      ),
      sliderTheme: const SliderThemeData(activeTrackColor: Color(0xFFA8551C), thumbColor: Color(0xFFA8551C), inactiveTrackColor: Color(0x335B3018)),
    );
