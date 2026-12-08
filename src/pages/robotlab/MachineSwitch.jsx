// Switch between the two machines in the Robot Lab: the robot arm (/simulation) and the drone
// (/simulation/drone). Both live behind the same robot_lab feature.
import { Link } from "react-router-dom";
import { useLang } from "../../i18n/LanguageContext";

export default function MachineSwitch({ current }) {
  const { t } = useLang();
  return (
    <nav className="rl-arms rl-machines" aria-label={t("drone.switch_label")}>
      <Link to="/simulation" className={`rl-arm ${current === "arm" ? "is-on" : ""}`} aria-current={current === "arm" ? "page" : undefined}>
        {t("drone.switch_arm")}
      </Link>
      <Link to="/simulation/drone" className={`rl-arm ${current === "drone" ? "is-on" : ""}`} aria-current={current === "drone" ? "page" : undefined}>
        {t("drone.switch_drone")}
      </Link>
    </nav>
  );
}
