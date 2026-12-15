import { t } from "../i18n";
import { Icon } from "./Icon";

interface Props {
  vib: boolean;
  mute: boolean;
  canVibrate: boolean;
  onMenu: () => void;
  onHelp: () => void;
  onVib: () => void;
  onMute: () => void;
}

/** Menu button, mini logo and the help / vibration / sound toggles above the pitch. */
export function TopBar({ vib, mute, canVibrate, onMenu, onHelp, onVib, onMute }: Props) {
  return (
    <div className="topbar">
      <button className="tool menubtn" onClick={onMenu} aria-label={t("backMenu")}><Icon name="chevron-left" size={16} /> {t("menu")}</button>
      <h1 className="minilogo"><span>Penalty</span> <b>Shootout</b></h1>
      <div className="tools">
        <button className="tool sq" onClick={onHelp} aria-label={t("helpAria")}><Icon name="help-circle" size={18} /></button>
        {canVibrate && <button className="tool sq" onClick={onVib} aria-label={vib ? t("vibOn") : t("vibOff")}><Icon name={vib ? "vibrate" : "vibrate-off"} size={18} /></button>}
        <button className="tool sq" onClick={onMute} aria-label={mute ? t("unmute") : t("mute")}><Icon name={mute ? "volume-x" : "volume-2"} size={18} /></button>
      </div>
    </div>
  );
}
