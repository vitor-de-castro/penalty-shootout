import { t } from "../i18n";
import { Icon } from "./Icon";

// How to play
export function HowTo({ onClose, onConfirm }: { onClose: () => void; onConfirm?: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t("howToPlay")} onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">{t("howToPlay")}</h2>
        <ol className="steps">
          <li>
            <Icon name="target" size={28} />
            <div><b>{t("how.1.t")}</b><p>{t("how.1.p")}</p></div>
          </li>
          <li>
            <Icon name="zap" size={28} />
            <div>
              <b>{t("how.2.t")}</b>
              <p>{t("how.2.p")}</p>
              <div className="minimeter" aria-hidden="true"><span className="zone" /><span className="needle" /></div>
            </div>
          </li>
          <li>
            <Icon name="corner-up-right" size={28} />
            <div><b>{t("how.3.t")}</b><p>{t("how.3.p")}</p></div>
          </li>
          <li>
            <Icon name="shield" size={28} />
            <div><b>{t("how.4.t")}</b><p>{t("how.4.p")}</p></div>
          </li>
        </ol>
        <div className="modelist">
          <div><b>{t("how.m.vs")}</b><span>{t("how.m.vs.d")}</span></div>
          <div><b>{t("how.m.survival")}</b><span>{t("how.m.survival.d")}</span></div>
          <div><b>{t("how.m.worldcup")}</b><span>{t("how.m.worldcup.d")}</span></div>
          <div><b>{t("how.m.shots")}</b><span>{t("how.m.shots.d")}</span></div>
        </div>
        <button className="restart" onClick={onConfirm ?? onClose}>{onConfirm ? t("gotItKick") : t("gotIt")}</button>
      </div>
    </div>
  );
}
