import { Icon } from "./Icon";

// How to play
export function HowTo({ onClose, onConfirm }: { onClose: () => void; onConfirm?: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">How to play</h2>
        <ol className="steps">
          <li>
            <Icon name="target" size={28} />
            <div><b>1. Aim</b><p>Touch or click the pitch itself, the green area where the goal is. Touching outside it does nothing. Move the mouse over the goal, or drag your finger, then click (or lift your finger) to lock the target. On a keyboard: arrow keys, then Space.</p></div>
          </li>
          <li>
            <Icon name="zap" size={28} />
            <div>
              <b>2. Power</b>
              <p>A bar fills and empties. Tap or click again to shoot while it is in the green zone. Too soft and the keeper reaches it. Too hard and it flies over the bar.</p>
              <div className="minimeter" aria-hidden="true"><span className="zone" /><span className="needle" /></div>
            </div>
          </li>
          <li>
            <Icon name="corner-up-right" size={28} />
            <div><b>3. Swerve (optional)</b><p>Before you shoot, choose Swerve left or Swerve right under the pitch to bend the ball.</p></div>
          </li>
          <li>
            <Icon name="shield" size={28} />
            <div><b>4. Be the keeper</b><p>In vs Computer and World Cup the computer shoots too. When it does, click where you want to dive (left, centre or right, high or low) before the timer runs out.</p></div>
          </li>
        </ol>
        <div className="modelist">
          <div><b>vs CPU</b><span>Best of five, then sudden death</span></div>
          <div><b>Survival</b><span>Keep scoring until you miss</span></div>
          <div><b>World Cup</b><span>Win four shootouts</span></div>
          <div><b>Practice</b><span>Five penalties</span></div>
        </div>
        <button className="restart" onClick={onConfirm ?? onClose}>{onConfirm ? "Got it, kick off!" : "Got it"}</button>
      </div>
    </div>
  );
}
