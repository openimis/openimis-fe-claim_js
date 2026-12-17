import { describe, it, expect, vi } from "vitest";

// The fe-core barrel cannot be loaded whole in a module test (UserPicker import cycle).
// A minimal stand-in for its rights helpers (fe-core `helpers/rights.js`, tested there):
// the global bag, plus the UBA bag when a link matches a business map by object
// reference and credential.
vi.mock("@openimis/fe-core", () => {
  const userOf = (options) => options.user;
  const links = (user) =>
    (user?.business_accesses ?? []).map((access) => ({
      refs: [access.object_id, access.object_uuid].map(String),
      linkType: access.link_type,
    }));
  const linked = (user, accessRequirements) =>
    (accessRequirements ?? []).some(({ objectId, linkTypes }) =>
      links(user).some((link) => link.refs.includes(String(objectId)) && [linkTypes].flat().includes(link.linkType)),
    );
  const getGrantedRights = (options = {}) => {
    const user = userOf(options);
    const rights = [...(options.rights ?? user?.i_user?.rights ?? [])];
    if (options.anywhere || linked(user, options.accessRequirements)) rights.push(...(user?.i_user?.uba_rights ?? []));
    return [...new Set(rights)];
  };
  return {
    decodeId: (id) => (/^\d+$/.test(id) ? id : atob(id).split(":")[1]),
    getGrantedRights,
    hasAnyPerms: (perms, options = {}) => {
      const granted = getGrantedRights(options).map(String);
      return [perms].flat().some((perm) => granted.includes(String(perm)));
    },
    selectCurrentUser: (state) => state?.core?.user ?? null,
    selectUserBusinessAccesses: (state) => state?.core?.userBusinessAccesses ?? [],
  };
});

import { RIGHT_ADD, RIGHT_LOAD, RIGHT_SEARCH, UBA_LINK_TYPE_CLAIM_ADMIN } from "../constants";
import { claimAdminAccessRequirements, claimHealthFacilityOf, hasClaimPerms, selectClaimRights } from "./rights";

const LINKED_HF = { id: btoa("HealthFacilityGQLType:17"), uuid: "6c1f0b2a-0000-4000-8000-000000000017" };
const OTHER_HF = { id: btoa("HealthFacilityGQLType:18"), uuid: "6c1f0b2a-0000-4000-8000-000000000018" };

// a claim administrator: the search right globally, add and load only where linked
const claimAdmin = {
  id: 7,
  i_user: { rights: [RIGHT_SEARCH], uba_rights: [RIGHT_ADD, RIGHT_LOAD] },
  business_accesses: [
    {
      content_type: "location.healthfacility",
      object_id: "17",
      object_uuid: LINKED_HF.uuid,
      link_type: UBA_LINK_TYPE_CLAIM_ADMIN,
      active: true,
    },
  ],
};

const stateOf = (user, claim = {}) => ({ core: { user, userBusinessAccesses: [] }, claim });

describe("claimAdminAccessRequirements", () => {
  it("names the facility by uuid and primary key, under the CLAIM_ADMIN credential", () => {
    expect(claimAdminAccessRequirements(LINKED_HF)).toEqual([
      { objectId: LINKED_HF.uuid, linkTypes: UBA_LINK_TYPE_CLAIM_ADMIN },
      { objectId: "17", linkTypes: UBA_LINK_TYPE_CLAIM_ADMIN },
    ]);
  });

  it("is empty without a facility, so only the global bag counts", () => {
    expect(claimAdminAccessRequirements(null)).toEqual([]);
  });
});

describe("hasClaimPerms", () => {
  it("grants a UBA right on the linked facility only", () => {
    expect(hasClaimPerms(RIGHT_ADD, LINKED_HF, { user: claimAdmin })).toBe(true);
    expect(hasClaimPerms(RIGHT_ADD, OTHER_HF, { user: claimAdmin })).toBe(false);
    expect(hasClaimPerms(RIGHT_ADD, null, { user: claimAdmin })).toBe(false);
  });

  it("matches a link stored by primary key when the facility has no uuid", () => {
    expect(hasClaimPerms(RIGHT_ADD, { id: LINKED_HF.id }, { user: claimAdmin })).toBe(true);
  });

  it("grants a global right everywhere", () => {
    expect(hasClaimPerms(RIGHT_SEARCH, OTHER_HF, { user: claimAdmin })).toBe(true);
  });

  it("is any-of, a right and its health facility variant", () => {
    expect(hasClaimPerms([RIGHT_ADD, 111014], LINKED_HF, { user: claimAdmin })).toBe(true);
  });

  it("ignores a link under another credential", () => {
    const enrolmentOfficer = {
      ...claimAdmin,
      business_accesses: [{ ...claimAdmin.business_accesses[0], link_type: "ENROLMENT" }],
    };
    expect(hasClaimPerms(RIGHT_ADD, LINKED_HF, { user: enrolmentOfficer })).toBe(false);
  });
});

describe("claimHealthFacilityOf", () => {
  it("takes the facility of the claim being edited, else the one picked", () => {
    const state = stateOf(claimAdmin, {
      claim: { uuid: "c1", healthFacility: LINKED_HF },
      claimHealthFacility: OTHER_HF,
    });
    expect(claimHealthFacilityOf(state, "c1")).toBe(LINKED_HF);
    // a new claim, or another claim than the one in the store
    expect(claimHealthFacilityOf(state, null)).toBe(OTHER_HF);
    expect(claimHealthFacilityOf(state, "c2")).toBe(OTHER_HF);
  });
});

describe("selectClaimRights", () => {
  it("adds the UBA bag on the linked facility", () => {
    const rights = selectClaimRights(stateOf(claimAdmin), LINKED_HF).map(Number);
    expect(rights).toEqual(expect.arrayContaining([RIGHT_SEARCH, RIGHT_ADD, RIGHT_LOAD]));
  });

  it("keeps the global bag alone elsewhere", () => {
    expect(selectClaimRights(stateOf(claimAdmin), OTHER_HF).map(Number)).toEqual([RIGHT_SEARCH]);
  });

  it("returns the same array while its inputs are unchanged", () => {
    const state = stateOf(claimAdmin);
    expect(selectClaimRights(state, LINKED_HF)).toBe(selectClaimRights(state, LINKED_HF));
  });
});
