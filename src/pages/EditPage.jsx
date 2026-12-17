import React, { Component } from "react";
import { connect } from "react-redux";
import { bindActionCreators } from "redux";
import { useTheme, styled } from "@mui/material/styles";
import {
  formatMessageWithValues,
  withModulesManager,
  withHistory,
  historyPush,
  injectIntl,
  hasAnyPerms,
} from "@openimis/fe-core";
import ClaimForm from "../components/ClaimForm";
import { createClaim, updateClaim } from "../actions";
import { claimHealthFacilityOf, selectClaimRights } from "../helpers/rights";
import {
  DEFAULT,
  RIGHT_ADD,
  RIGHT_HF_ADD,
  RIGHT_HF_SEARCH,
  RIGHT_HF_UPDATE,
  RIGHT_SEARCH,
  RIGHT_UPDATE,
} from "../constants";

const StyledDiv = styled("div")(({ theme }) => ({
  ...theme?.page,
}));

class EditPage extends Component {
  constructor(props) {
    super(props);
    this.autoGenerateClaimCode = props.modulesManager.getConf(
      "fe-claim",
      "claimForm.autoGenerateClaimCode",
      DEFAULT.AUTOGENERATE_CLAIM_CODE,
    );
  }

  add = () => {
    historyPush(this.props.modulesManager, this.props.history, "claim.route.claimEdit");
  };

  save = async (claim) => {
    if (!claim.uuid) {
      this.props.createClaim(
        this.props.modulesManager,
        claim,
        formatMessageWithValues(this.props.intl, "claim", "CreateClaim.mutationLabel", {
          code: this.autoGenerateClaimCode && !claim?.restore?.uuid ? "Auto" : claim.code,
        }),
      );
    } else {
      this.props.updateClaim(
        this.props.modulesManager,
        claim,
        formatMessageWithValues(this.props.intl, "claim", "UpdateClaim.mutationLabel", { code: claim.code }),
      );
    }
  };

  render() {
    const { modulesManager, history, rights, claim_uuid, path } = this.props;
    // navigation level gate: the search right held globally or where the user is linked
    if (!hasAnyPerms([RIGHT_SEARCH, RIGHT_HF_SEARCH], { rights, anywhere: true })) return null;
    const canAdd = rights.includes(RIGHT_ADD) || rights.includes(RIGHT_HF_ADD);
    const canUpdate = rights.includes(RIGHT_UPDATE) || rights.includes(RIGHT_HF_UPDATE);

    const isHealthFacilityPage = () => {
      return path.split("/").includes("healthFacilities");
    };

    return (
      <StyledDiv className="page">
        <ClaimForm
          claim_uuid={claim_uuid}
          back={(e) => historyPush(modulesManager, history, "claim.route.healthFacilities")}
          add={canAdd ? this.add : null}
          save={canAdd || canUpdate ? this.save : null}
          isHealthFacilityPage={isHealthFacilityPage()}
        />
      </StyledDiv>
    );
  }
}

const mapStateToProps = (state, props) => ({
  // global bag + the UBA one where a CLAIM_ADMIN link covers the claim's health facility
  rights: selectClaimRights(state, claimHealthFacilityOf(state, props.match.params.claim_uuid)),
  claim_uuid: props.match.params.claim_uuid,
  path: props.match.path,
});

const mapDispatchToProps = (dispatch) => {
  return bindActionCreators({ createClaim, updateClaim }, dispatch);
};

export { StyledDiv };
export { EditPage };
export default withHistory(
  withModulesManager(connect(mapStateToProps, mapDispatchToProps)(injectIntl(EditPage))),
);
