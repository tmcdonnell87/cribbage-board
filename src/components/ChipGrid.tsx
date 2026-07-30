import { useState } from 'react';
import { CHIP_AMOUNTS, Game } from '../types';
import { pendingUndo } from '../game/reducer';
import CustomChipModal from './CustomChipModal';

interface ChipGridProps {
  game: Game;
  onAdd: (amount: number) => void;
  onUndo: () => void;
}

export default function ChipGrid({ game, onAdd, onUndo }: ChipGridProps) {
  const [showCustom, setShowCustom] = useState(false);

  const activeName = game.players[game.active]?.name ?? '';

  // Undo names what it will take back. The amount is tinted in the owning player's
  // colour, which says *whose* points go away without needing room for a name in a
  // ~70px cell; the full sentence lives in aria-label.
  const pending = pendingUndo(game);
  const owner = pending ? game.players[pending.pi] : undefined;
  const undoAria = !pending
    ? 'Undo — nothing to undo yet'
    : `Undo ${pending.amount} point${pending.amount === 1 ? '' : 's'} for ${pending.name}`;

  return (
    <div className="chip-section">
      <div className="chip-label-row">
        <span className="label-caps">Add to {activeName}</span>
      </div>
      <div className="chip-grid">
        {CHIP_AMOUNTS.map((amt) => (
          <button type="button" key={amt} className="chip" onClick={() => onAdd(amt)}>
            +{amt}
          </button>
        ))}
        <button
          type="button"
          className="chip chip-x"
          onClick={() => setShowCustom(true)}
          aria-haspopup="dialog"
          aria-label="Add a custom amount"
        >
          +X
        </button>
        <button
          type="button"
          className="chip chip-undo"
          onClick={onUndo}
          disabled={!pending}
          aria-label={undoAria}
        >
          <span className="undo-label">
            <span aria-hidden="true">↩</span> Undo
          </span>
          <span className="undo-amt" style={owner ? { color: owner.color } : undefined}>
            {pending && pending.amount > 0 ? `−${pending.amount}` : '—'}
          </span>
        </button>
      </div>

      {showCustom && (
        <CustomChipModal
          playerName={activeName}
          onConfirm={(amt) => {
            onAdd(amt);
            setShowCustom(false);
          }}
          onClose={() => setShowCustom(false)}
        />
      )}
    </div>
  );
}
