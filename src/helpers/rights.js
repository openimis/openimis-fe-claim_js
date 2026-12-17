import {
  decodeId,
  getGrantedRights,
  hasAnyPerms,
  selectCurrentUser,
  selectUserBusinessAccesses,
} from "@openimis/fe-core";

import { UBA_LINK_TYPE_CLAIM_ADMIN } from "../constants";

/**
 * Claim rights and the health facility they are granted on.
 *
 * A claim administrator is a user holding the CLAIM_ADMIN credential on a health facility
 * (a UserBusinessAccess link). Their rights may sit in the *UBA bag* of their roles
 * (`RoleRight.uba`), granted only where such a link exists and never in the global bag
 * `state.core.user.i_user.rights` holds: a screen gating on that bag alone locks them out.
 *
 * The backend answers the same question (`claim.uba` in openimis-be-claim_py) and is the
 * authority; these helpers only decide what is shown. See `docs/rights.md` in fe-core.
 */

/**
 * The business map of the health facility a claim right is asked about: the facility
 * under the CLAIM_ADMIN credential. The model is left to the backend registry, which
 * declares the credential on health facilities; the link is matched by uuid or by
 * primary key, so both are offered when the facility carries them.
 */
export const claimAdminAccessRequirements = (healthFacility) => {
  if (!healthFacility) return [];
  return [healthFacility.uuid, healthFacility.id && decodeId(healthFacility.id)]
    .filter(Boolean)
    .map((objectId) => ({ objectId, linkTypes: UBA_LINK_TYPE_CLAIM_ADMIN }));
};

/**
 * Does the current user hold any right of `perms` on the claims of `healthFacility`:
 * globally, or in the UBA bag through a CLAIM_ADMIN link on that facility? Any-of, as the
 * claim screens pair a right with its health facility variant (RIGHT_ADD / RIGHT_HF_ADD).
 */
export const hasClaimPerms = (perms, healthFacility, options = {}) =>
  hasAnyPerms(perms, { ...options, accessRequirements: claimAdminAccessRequirements(healthFacility) });

/** The health facility a claim screen works under: the claim's own, else the one picked. */
export const claimHealthFacilityOf = (state, claimUuid = null) => {
  const claim = state?.claim?.claim;
  if (claimUuid && claim?.uuid === claimUuid && claim?.healthFacility) return claim.healthFacility;
  return state?.claim?.claimHealthFacility ?? null;
};

// mapStateToProps runs on every store update: hand back the same array while its inputs
// are unchanged, so a connected component does not re-render for nothing
let lastInputs = [];
let lastRights = [];

/**
 * The rights of the current user on `healthFacility`: their global bag, plus their UBA bag
 * when a CLAIM_ADMIN link covers that facility. A drop-in replacement for the
 * `state.core.user.i_user.rights` mapStateToProps boilerplate on the claim screens bound to
 * one facility.
 */
export const selectClaimRights = (state, healthFacility = claimHealthFacilityOf(state)) => {
  const user = selectCurrentUser(state);
  const inputs = [user, selectUserBusinessAccesses(state), healthFacility?.uuid, healthFacility?.id];
  if (inputs.length === lastInputs.length && inputs.every((input, i) => input === lastInputs[i])) return lastRights;
  lastInputs = inputs;
  lastRights = getGrantedRights({ user, accessRequirements: claimAdminAccessRequirements(healthFacility) });
  return lastRights;
};
