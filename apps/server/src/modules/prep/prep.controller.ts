import type { ListPrepSessionsQuery, PrepSessionDetail, PrepSessionSummary } from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { prepService } from "./prep.service.js";

const createSession = catchAsync(async (req, res) => {
  sendResponse<PrepSessionDetail>(res, {
    success: true,
    statusCode: httpStatus.ACCEPTED,
    message: "Prep session queued",
    data: await prepService.createSession(req.user!.id, req.body),
  });
});

const listSessions = catchAsync(async (req, res) => {
  const { data, meta } = await prepService.listSessions(req.user!.id, req.query as unknown as ListPrepSessionsQuery);
  sendResponse<PrepSessionSummary[]>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Prep sessions retrieved",
    data,
    meta,
  });
});

const getSession = catchAsync(async (req, res) => {
  sendResponse<PrepSessionDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Prep session retrieved",
    data: await prepService.getSession(req.user!.id, String(req.params.id)),
  });
});

export const prepController = { createSession, listSessions, getSession };
