import { computerAction, type Action, type BoardGame, type Difficulty } from './boardGames';

self.onmessage = (event: MessageEvent<{ game: BoardGame; moves: Action[]; difficulty: Difficulty }>) => {
  const { game, moves, difficulty } = event.data;
  self.postMessage(computerAction(game, moves, difficulty));
};
