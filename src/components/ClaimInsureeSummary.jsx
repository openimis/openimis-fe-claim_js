import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useIntl } from "react-intl";

import { Typography, Grid, Paper, IconButton, Tooltip } from "@mui/material";
import { useTheme, styled } from "@mui/material/styles";
import {
  GetIconComponent,
  useModulesManager,
  useTranslations,
  Table,
  useHistory,
  historyPush,
  formatAmount,
} from "@openimis/fe-core";
import { fetchClaimSummaries } from "../actions";
import { MODULE_NAME, RIGHT_LOAD } from "../constants";
import { hasClaimPerms } from "../helpers/rights";

const VisibilityIcon = GetIconComponent("Visibility");

const StyledPaper = styled(Paper)(({ theme }) => ({
  ...(theme?.paper?.paper ?? {}),
  "& .paperHeader": theme?.paper?.header ?? {},
  "& .tableTitle": theme?.table?.title ?? {},
}));

const CLAIMS_HEADERS = [
  "claimSummaries.code",
  "claimSummaries.claimedDate",
  "ClaimFilter.healthFacility",
  "claimSummaries.processedDate",
  "claimSummaries.feedbackStatus",
  "claimSummaries.reviewStatus",
  "claimSummaries.claimed",
  "claimSummaries.approved",
  "claimSummaries.claimStatus",
  "emptyLabel",
];

const ClaimInsureeSummary = ({ insuree }) => {
  const dispatch = useDispatch();
  const modulesManager = useModulesManager();
  const theme = useTheme();
  const history = useHistory();
  const intl = useIntl();
  const { formatMessage, formatMessageWithValues, formatDateFromISO } = useTranslations(MODULE_NAME, modulesManager);

  const { claims, fetchingClaims, errorClaims, claimsPageInfo } = useSelector((store) => store.claim);
  // re-render once the user's links are loaded: the UBA check below reads them
  useSelector((store) => store.core?.userBusinessAccesses);

  // may the user open that claim: the right to load one, globally or - through a
  // CLAIM_ADMIN link - on the claim's health facility. It used to compare the claim's
  // facility with the one pinned on the interactive user, a location scope, not an access.
  const canOpen = (claim) => hasClaimPerms(RIGHT_LOAD, claim?.healthFacility);

  const goToClaim = (claim) => historyPush(modulesManager, history, "claim.route.claimEdit", [claim.uuid]);

  const ITEMS_FORMATTERS = [
    (claim) => claim?.code,
    (claim) => formatDateFromISO(claim?.dateClaimed),
    (claim) => `${claim?.healthFacility?.code} ${claim?.healthFacility?.name}`,
    (claim) => formatDateFromISO(claim?.dateProcessed),
    (claim) => formatMessage(`feedbackStatus.${claim?.feedbackStatus}`),
    (claim) => formatMessage(`reviewStatus.${claim?.reviewStatus}`),
    (claim) => formatAmount(modulesManager, intl, claim?.claimed),
    (claim) => formatAmount(modulesManager, intl, claim?.approved),
    (claim) => formatMessage(`claimStatus.${claim?.status}`),
    (claim) => (
      <Tooltip title={formatMessage("ClaimMasterPanelExt.InsureeInfo.goToClaim.Button")}>
        <IconButton disabled={!canOpen(claim)} onClick={() => goToClaim(claim)}>
          <VisibilityIcon />
        </IconButton>
      </Tooltip>
    ),
  ];

  useEffect(() => {
    if (!insuree) return;

    const filters = [`insuree_ChfId: "${insuree.chfId}", orderBy: ["-dateClaimed"]`];
    dispatch(fetchClaimSummaries(modulesManager, filters));
  }, [insuree]);

  return (
    <StyledPaper>
      <Grid container direction="row" className="paperHeader" sx={{
        alignItems: "center"
      }}>
        <Grid size={8}>
          <Typography className="tableTitle">
            {formatMessageWithValues("claimSummaries", { count: claimsPageInfo?.totalCount })}
          </Typography>
        </Grid>
      </Grid>
      <Table
        module="claim"
        error={errorClaims}
        fetching={fetchingClaims}
        headers={CLAIMS_HEADERS}
        itemFormatters={ITEMS_FORMATTERS}
        items={claims}
        withPagination={false}
      />
    </StyledPaper>
  );
};

export default ClaimInsureeSummary;
