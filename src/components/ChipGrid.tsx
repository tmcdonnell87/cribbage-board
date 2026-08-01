import { useState } from 'react';
import { CHIP_AMOUNTS, Game, TAP_MERGE_MS } from '../types';
import { pendingUndo } from '../game/reducer';
import CustomChipModal from './CustomChipModal';

interface ChipGridProps {
  game: Game;
  /** A rapid-tap run is still open — the next tap would join it. */
  chainOpen: boolean;
  /** Timestamp of the run's latest tap; keys the countdown so each tap restarts it. */
  chainAt: number | null;
  onAdd: (amount: number) => void;
  onUndo: () => void;
}

export default function ChipGrid({ game, chainOpen, chainAt, onAdd, onUndo }: ChipGridProps) {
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
          className={`chip chip-undo${chainOpen ? ' is-chaining' : ''}`}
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
          {/* The merge window draining. Keyed on the last tap so each tap restarts the
              animation; hiding is driven by the timer, not animationend, because
              prefers-reduced-motion disables the animation and the event never fires. */}
          {chainOpen && (
            <span
              className="undo-timer"
              key={chainAt}
              style={{ animationDuration: `${TAP_MERGE_MS}ms` }}
            />
          )}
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
