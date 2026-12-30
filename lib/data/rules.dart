/// Names and limits shared by the setup, collection and results screens.
/// The rules themselves run inside the 3D game (game/src/engine).
library;

const playerNames = ['Red', 'Green', 'Yellow', 'Blue'];
const computerNames = ['Coral', 'Fern', 'Sol', 'Marina'];

class Mode {
  const Mode(this.id, this.name, this.note);
  final String id, name, note;
}

const modes = [
  Mode('classic', 'Classic', 'Bring all four tokens home. About 17 minutes with four players, 7 with two.'),
  Mode('two', 'Two to Win', 'Two tokens start on the track. First to bring two home wins. About 9 minutes.'),
  Mode('quick', 'Quick', 'One token starts on the track. First token home wins. About 5 minutes.'),
];

const kinds = {'human': 'Player', 'easy': 'Easy', 'medium': 'Medium', 'hard': 'Hard', '': 'Empty'};

class HouseRule {
  const HouseRule(this.id, this.title, this.note, this.byDefault);
  final String id, title, note;
  final bool byDefault;
}

const houseRules = [
  HouseRule('stars', 'Safe star squares', 'No captures on a star', true),
  HouseRule('blocks', 'Pairs block', 'Two of your tokens on a square stop everyone else', false),
  HouseRule('mustCapture', 'Capture before home', 'Tokens circle again until you have captured one', false),
  HouseRule('threeSixes', 'Three sixes lose the turn', 'The third six is not played', true),
  HouseRule('autoMove', 'Auto-move', 'Moves for you when there is only one choice', true),
];

/// Something earned by playing. There is no currency and nothing to buy.
class Unlock {
  const Unlock(this.id, this.name, [this.stat, this.amount = 0, this.goal = '']);
  final String id, name, goal;
  final String? stat;
  final int amount;
}

const tokenStyles = [
  Unlock('lantern', 'Lantern'),
  Unlock('turtle', 'Turtle'),
  Unlock('frog', 'Frog'),
  Unlock('toucan', 'Toucan', 'matches', 2, 'Play 2 matches'),
  Unlock('crab', 'Crab', 'caps', 10, 'Capture 10 tokens'),
  Unlock('otter', 'Otter', 'homes', 20, 'Bring 20 tokens home'),
];

const diceStyles = [
  Unlock('ivory', 'Ivory'),
  Unlock('teak', 'Teak'),
  Unlock('coral', 'Coral', 'matches', 3, 'Play 3 matches'),
  Unlock('jade', 'Jade', 'wins', 2, 'Win 2 matches'),
  Unlock('brass', 'Brass', 'caps', 25, 'Capture 25 tokens'),
  Unlock('ember', 'Ember', 'wins', 7, 'Win 7 matches'),
];
