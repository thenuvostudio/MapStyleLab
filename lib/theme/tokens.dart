import 'package:flutter/widgets.dart';

/// Design tokens from section 3 of the spec.
abstract final class Tokens {
  static const fg = Color(0xFFFFFAF2);
  static const fgSoft = Color(0xB8FFFAF0); // rgba(255,250,240,.72)
  static const terracotta = Color(0xFFC97B4A);
  static const clay = Color(0xFFB5653A);
  static const olive = Color(0xFF6F7A48);
  static const moss = Color(0xFF4F5B35);
  static const sand = Color(0xFFD8C3A0);
  static const umber = Color(0xFF4A3324);
  static const warmBrown = Color(0xFF8A6A4A);
  static const icon = Color(0xC7ECEAF0); // rgba(236,234,240,.78)
  static const iconHover = Color(0xFFFFFFFF);
  static const invalid = Color(0xFFF0A08A);
  static const mapLand = Color(0xFFF2EFE9);

  /// rgba(255,250,240,a)
  static Color cream(double a) => Color.fromRGBO(255, 250, 240, a);

  static const iconShadow = Color(0x59281909); // rgba(40,25,15,.35)
  static const panelShadow = Color(0x59321E0F); // rgba(50,30,15,.35)
  static const overviewShadow = Color(0x73321E0F); // rgba(50,30,15,.45)

  /// Panel tints, cycled across panels.
  static const panelTints = <Color>[
    Color(0xFFC97B4A), // terracotta
    Color(0xFFD8C3A0), // sand
    Color(0xFF6F7A48), // olive
    Color(0xFFB5653A), // clay
    Color(0xFF4F5B35), // moss
    Color(0xFFCC9948), // ochre
    Color(0xFF8F9A78), // sage
    Color(0xFF78543A), // umber
    Color(0xFFA85234), // rust
    Color(0xFFA09480), // stone
  ];

  static const snapCurve = Cubic(0.2, 0.8, 0.2, 1);
  static const snapDuration = Duration(milliseconds: 600);

  /// Corner radius: 1.6 % of the screen width, clamped 12–24 px.
  static double panelRadius(double screenWidth) =>
      (screenWidth * 0.016).clamp(12.0, 24.0);

  static const monoFamily = 'monospace';
  static const monoFallback = ['Menlo', 'SF Mono', 'Consolas', 'Courier New'];
}
