import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'theme.dart';

/// Each colour has its own symbol, so the game never depends on colour alone.
class Crest extends StatelessWidget {
  const Crest(this.seat, {super.key, this.size = 48, this.ring = false});
  final int seat;
  final double size;
  final bool ring;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(size * .19),
        decoration: BoxDecoration(
          color: Tone.players[seat],
          borderRadius: BorderRadius.circular(size * .3),
          border: ring ? Border.all(color: Colors.white70, width: 2) : null,
        ),
        child: CustomPaint(painter: CrestPainter(seat, Colors.white, Tone.players[seat])),
      );
}

class CrestPainter extends CustomPainter {
  const CrestPainter(this.seat, this.color, this.hole);
  final int seat;
  final Color color, hole;

  @override
  void paint(Canvas c, Size z) {
    c.scale(z.width / 24, z.height / 24);
    final p = Paint()..color = color;
    const o = Offset(12, 12);
    switch (seat) {
      case 0:
        for (var i = 0; i < 5; i++) {
          c.save();
          c.translate(12, 12);
          c.rotate(i * math.pi * .4);
          c.drawOval(Rect.fromCenter(center: const Offset(0, -5.6), width: 7.4, height: 10), p);
          c.restore();
        }
        c.drawCircle(o, 2.2, Paint()..color = hole);
      case 1:
        c.drawPath(
            Path()
              ..moveTo(12, 1)
              ..cubicTo(5, 7, 4.5, 15, 12, 23)
              ..cubicTo(19.5, 15, 19, 7, 12, 1),
            p);
        c.drawLine(const Offset(12, 7), const Offset(12, 20), Paint()
          ..color = hole
          ..strokeWidth = 1.6);
      case 2:
        c.drawCircle(o, 5, p);
        for (var i = 0; i < 8; i++) {
          c.save();
          c.translate(12, 12);
          c.rotate(i * math.pi / 4);
          c.drawPath(
              Path()
                ..moveTo(0, -11.5)
                ..lineTo(2.1, -6.8)
                ..lineTo(-2.1, -6.8)
                ..close(),
              p);
          c.restore();
        }
      default:
        final w = Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.8
          ..strokeCap = StrokeCap.round;
        for (final y in [6.5, 12.0, 17.5]) {
          c.drawPath(
              Path()
                ..moveTo(2.5, y)
                ..cubicTo(5.5, y - 3.4, 9, y - 3.4, 12, y)
                ..cubicTo(15, y + 3.4, 18.5, y + 3.4, 21.5, y),
              w);
        }
    }
  }

  @override
  bool shouldRepaint(CrestPainter old) => old.seat != seat || old.color != color;
}

class DieFace extends StatelessWidget {
  const DieFace(this.value, {super.key, this.size = 26});
  final int value;
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _DiePainter(value));
}

class _DiePainter extends CustomPainter {
  const _DiePainter(this.v);
  final int v;
  static const _pips = [<int>[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  @override
  void paint(Canvas c, Size z) {
    final r = RRect.fromRectAndRadius(Offset.zero & z, Radius.circular(z.width * .24));
    c.drawRRect(r, Paint()..color = const Color(0xFFFFF8E8));
    c.drawRRect(r.deflate(.5), Paint()
      ..color = const Color(0x40000000)
      ..style = PaintingStyle.stroke);
    for (final i in _pips[v]) {
      c.drawCircle(Offset(z.width * (.27 + (i % 3) * .23), z.width * (.27 + (i ~/ 3) * .23)), z.width * .088, Paint()..color = Tone.text);
    }
  }

  @override
  bool shouldRepaint(_DiePainter old) => old.v != v;
}
