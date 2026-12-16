import { t } from "../i18n";
import { Icon } from "./Icon";

interface Props {
  curve: -1 | 0 | 1 | null;   // null while the Panenka is armed
  panenka: boolean;
  canChip: boolean;           // only before the kick
  onChoose: (c: -1 | 0 | 1) => void;
  onPanenka: () => void;
}

/** Straight / swerve-left / swerve-right buttons under the pitch, with the Panenka pill under "No curve". */
export function CurveBar({ curve, panenka, canChip, onChoose, onPanenka }: Props) {
  return (
    <>
      <div className="curve" role="group" aria-label={t("curveGroup")}>
        {([-1, 0, 1] as const).map((c) => (
          <button key={c} className={curve === c ? "on" : ""} onClick={() => onChoose(c)}>
            {c === -1 ? <><Icon name="corner-up-right" size={16} /> {t("swerveL")}</> : c === 1 ? <>{t("swerveR")} <Icon name="corner-up-left" size={16} /></> : t("straight")}
          </button>
        ))}
      </div>
      <button className={`panpill ${panenka ? "on" : ""}`} onClick={onPanenka} disabled={!canChip && !panenka} aria-pressed={panenka}>{t("panenka")}</button>
    </>
  );
}
