import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'theme.dart';

/// Carved wooden button with a brass edge. [gold] marks the main action on a screen.
class WoodButton extends StatefulWidget {
  const WoodButton(this.label, {super.key, required this.onTap, this.gold = false, this.big = false});
  final String label;
  final VoidCallback onTap;
  final bool gold, big;
  @override
  State<WoodButton> createState() => _WoodButtonState();
}

class _WoodButtonState extends State<WoodButton> {
  bool _down = false;
  @override
  Widget build(BuildContext context) {
    final g = widget.gold, d = _down ? 4.0 : 0.0;
    return Semantics(
      button: true,
      label: widget.label,
      excludeSemantics: true,
      onTap: widget.onTap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => setState(() => _down = true),
        onTapCancel: () => setState(() => _down = false),
        onTapUp: (_) => setState(() => _down = false),
        onTap: () {
          HapticFeedback.selectionClick();
          widget.onTap();
        },
        child: Transform.translate(
          offset: Offset(0, d),
          child: Container(
            constraints: BoxConstraints(minHeight: widget.big ? 62 : 52),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: g ? const Color(0xFFFFF1C0) : Tone.brass, width: 2),
              gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: g ? const [Color(0xFFFFDC86), Color(0xFFEAB044), Color(0xFFCF8C23)] : const [Tone.woodLight, Tone.wood, Color(0xFF47230F)]),
              boxShadow: [
                BoxShadow(color: g ? const Color(0xFF7A4A10) : const Color(0xFF2A1307), offset: Offset(0, 5 - d)),
                BoxShadow(color: Colors.black38, offset: Offset(0, 9 - d), blurRadius: 14),
              ],
            ),
            child: Text(widget.label, textAlign: TextAlign.center, style: head.copyWith(fontSize: widget.big ? 26 : 19, color: g ? const Color(0xFF3B1D06) : Tone.cream)),
          ),
        ),
      ),
    );
  }
}

class BackSquare extends StatelessWidget {
  const BackSquare({super.key, required this.onTap});
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'Back',
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(15),
          child: Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(15), border: Border.all(color: Tone.brass, width: 2), gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF7A4322), Color(0xFF4A2511)])),
            child: const CustomPaint(painter: _Chevron()),
          ),
        ),
      );
}

class _Chevron extends CustomPainter {
  const _Chevron();
  @override
  void paint(Canvas c, Size z) => c.drawPath(
      Path()
        ..moveTo(z.width * .58, z.height * .3)
        ..lineTo(z.width * .4, z.height * .5)
        ..lineTo(z.width * .58, z.height * .7),
      Paint()
        ..color = Tone.cream
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.6
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round);
  @override
  bool shouldRepaint(_Chevron old) => false;
}

class Padlock extends StatelessWidget {
  const Padlock({super.key, this.size = 15});
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: const _PadlockPainter());
}

class _PadlockPainter extends CustomPainter {
  const _PadlockPainter();
  @override
  void paint(Canvas c, Size z) {
    final w = z.width, p = Paint()..color = Tone.soft;
    c.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(w * .14, w * .44, w * .72, w * .52), Radius.circular(w * .12)), p);
    c.drawArc(Rect.fromLTWH(w * .28, w * .08, w * .44, w * .6), 3.14, 3.14, false, p
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * .13);
  }

  @override
  bool shouldRepaint(_PadlockPainter old) => false;
}

/// A sheet of warm paper in a wooden frame, floating over the live 3D lagoon.
class PaperPage extends StatelessWidget {
  const PaperPage({super.key, required this.title, required this.children, this.onBack, this.low = false, this.dim = true});
  final String title;
  final List<Widget> children;
  final VoidCallback? onBack;
  final bool low, dim;
  @override
  Widget build(BuildContext context) => ColoredBox(
        color: dim ? const Color(0xA6071C20) : Colors.transparent,
        child: SafeArea(
          child: Align(
            alignment: low ? Alignment.bottomCenter : Alignment.center,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Container(
                constraints: const BoxConstraints(maxWidth: 560),
                padding: const EdgeInsets.fromLTRB(18, 18, 18, 20),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(26),
                  gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Tone.paper, Color(0xFFEFDBB2)]),
                  border: Border.all(color: const Color(0xFF7B4A22), width: 5),
                  boxShadow: const [BoxShadow(color: Tone.woodDark, spreadRadius: 2), BoxShadow(color: Colors.black54, blurRadius: 40, offset: Offset(0, 18))],
                ),
                child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Row(children: [
                    if (onBack != null) ...[BackSquare(onTap: onBack!), const SizedBox(width: 12)],
                    Expanded(child: Semantics(header: true, child: Text(title, style: head.copyWith(fontSize: 30)))),
                  ]),
                  const SizedBox(height: 14),
                  ...children,
                ]),
              ),
            ),
          ),
        ),
      );
}

class Segments<T> extends StatelessWidget {
  const Segments({super.key, required this.options, required this.value, required this.onPick});
  final Map<T, String> options;
  final T value;
  final ValueChanged<T> onPick;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(color: const Color(0x265B3018), borderRadius: BorderRadius.circular(14)),
        child: Row(children: [
          for (final e in options.entries)
            Expanded(
              child: Semantics(
                button: true,
                selected: e.key == value,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () {
                    HapticFeedback.selectionClick();
                    onPick(e.key);
                  },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    height: 46,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(11), color: e.key == value ? Tone.wood : Colors.transparent, boxShadow: e.key == value ? const [BoxShadow(color: Color(0xFF2A1307), offset: Offset(0, 2))] : null),
                    child: FittedBox(fit: BoxFit.scaleDown, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 3), child: Text(e.value, style: head.copyWith(fontSize: 15, color: e.key == value ? Tone.cream : Tone.soft)))),
                  ),
                ),
              ),
            ),
        ]),
      );
}

class SettingRow extends StatelessWidget {
  const SettingRow({super.key, required this.title, this.note, required this.child, this.stacked = false});
  final String title;
  final String? note;
  final Widget child;
  final bool stacked;
  @override
  Widget build(BuildContext context) {
    final text = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title), if (note != null) Text(note!, style: Theme.of(context).textTheme.bodySmall)]);
    return Container(
      constraints: const BoxConstraints(minHeight: 54),
      padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 2),
      decoration: const BoxDecoration(border: Border(top: BorderSide(color: Color(0x335B3018)))),
      child: stacked
          ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [text, const SizedBox(height: 8), child])
          : Row(children: [Expanded(child: text), const SizedBox(width: 12), child]),
    );
  }
}

class PaperSwitch extends StatelessWidget {
  const PaperSwitch({super.key, required this.label, required this.value, required this.onChanged});
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;
  @override
  Widget build(BuildContext context) => Semantics(
      label: label, child: Switch(value: value, onChanged: onChanged, activeTrackColor: Tone.players[1], thumbColor: const WidgetStatePropertyAll(Color(0xFFFFFAF0)), inactiveTrackColor: const Color(0x445B3018), trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent)));
}
