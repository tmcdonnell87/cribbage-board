import { Game } from '../types';
import PlayerSelector from './PlayerSelector';
import ChipGrid from './ChipGrid';

interface ControlDockProps {
  game: Game;
  onSelect: (pi: number) => void;
  onAdd: (amount: number) => void;
  onUndo: () => void;
}

export default function ControlDock({ game, onSelect, onAdd, onUndo }: ControlDockProps) {
  return (
    <div className="control-dock">
      <PlayerSelector game={game} onSelect={onSelect} />
      <ChipGrid game={game} onAdd={onAdd} onUndo={onUndo} />
    </div>
  );
}
