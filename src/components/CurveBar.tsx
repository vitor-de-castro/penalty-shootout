import { t } from "../i18n";
import { Icon } from "./Icon";

/** Straight / swerve-left / swerve-right buttons under the pitch. */
export function CurveBar({ curve, onChoose }: { curve: -1 | 0 | 1; onChoose: (c: -1 | 0 | 1) => void }) {
  return (
    <div className="curve" role="group" aria-label={t("curveGroup")}>
      {([-1, 0, 1] as const).map((c) => (
        <button key={c} className={curve === c ? "on" : ""} onClick={() => onChoose(c)}>
          {c === -1 ? <><Icon name="corner-up-right" size={16} /> {t("swerveL")}</> : c === 1 ? <>{t("swerveR")} <Icon name="corner-up-left" size={16} /></> : t("straight")}
        </button>
      ))}
    </div>
  );
}
