import { Game, TAP_MERGE_MS } from '../types';
import { useChainOpen } from '../hooks/useChainOpen';
import PlayerSelector from './PlayerSelector';
import ChipGrid from './ChipGrid';

interface ControlDockProps {
  game: Game;
  onSelect: (pi: number) => void;
  onAdd: (amount: number) => void;
  onUndo: () => void;
}

export default function ControlDock({ game, onSelect, onAdd, onUndo }: ControlDockProps) {
  // Is a rapid-tap run still open, i.e. would the next tap join it?
  const chainAt = game.chain?.at ?? null;
  const chainOpen = useChainOpen(chainAt, TAP_MERGE_MS);

  return (
    <div className="control-dock">
      <PlayerSelector game={game} onSelect={onSelect} />
      <ChipGrid
        game={game}
        chainOpen={chainOpen}
        chainAt={chainAt}
        onAdd={onAdd}
        onUndo={onUndo}
      />
    </div>
  );
}
