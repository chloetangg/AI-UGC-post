import { DeploymentMismatchError, getDeploymentConfig } from "@/lib/deployment/config";
import { OFFICIAL_LOCATIONS } from "@/lib/locations";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Final text may contain only this deployment's mall, floor, and hours. */
export function assertDeploymentOutput(text: string) {
  const deployment = getDeploymentConfig();
  const own = OFFICIAL_LOCATIONS[deployment.locationId];
  for (const location of Object.values(OFFICIAL_LOCATIONS)) {
    if (location.id === own.id) continue;
    const english =
      location.id === "centralworld"
        ? /central\s*world/i
        : location.id === "siam"
          ? /siam\s*center|暹罗中心/i
          : new RegExp(escapeRegExp(location.englishName).replace(/ /g, "\\s*"), "i");
    if (english.test(text)) {
      throw new DeploymentMismatchError(
        `Deployment ${deployment.deploymentId} output includes ${location.englishName}`,
      );
    }
    if (location.chineseName && text.includes(location.chineseName)) {
      throw new DeploymentMismatchError(
        `Deployment ${deployment.deploymentId} output includes ${location.chineseName}`,
      );
    }
    // One Bangkok's own hours contain Siam Center's "10:30–21:00", so its own hours line is set aside first.
    const withoutOwnHours = text.split(own.hoursDisplay).join("");
    if (location.hoursDisplay !== own.hoursDisplay && withoutOwnHours.includes(location.hoursDisplay)) {
      throw new DeploymentMismatchError(
        `Deployment ${deployment.deploymentId} output includes another branch's hours`,
      );
    }
    if (location.floorZh !== own.floorZh && text.includes(location.floorZh)) {
      throw new DeploymentMismatchError(
        `Deployment ${deployment.deploymentId} output includes another branch's floor`,
      );
    }
  }
}
