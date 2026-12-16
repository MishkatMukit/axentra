import type {
  ApproveTailorResult,
  ListTailorRunsQuery,
  ResumeDocument,
  ResumeDocumentDetail,
  ResumeDownload,
  ResumeTailorRun,
  ResumeVersion,
} from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { resumesService } from "./resumes.service.js";

const list = catchAsync(async (req, res) => {
  sendResponse<ResumeDocument[]>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Resumes retrieved",
    data: await resumesService.list(req.user!.id),
  });
});

const create = catchAsync(async (req, res) => {
  sendResponse<ResumeDocumentDetail>(res, {
    success: true,
    statusCode: httpStatus.CREATED,
    message: "Resume created",
    data: await resumesService.create(req.user!.id, req.body.title),
  });
});

const getDocument = catchAsync(async (req, res) => {
  sendResponse<ResumeDocumentDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Resume retrieved",
    data: await resumesService.getDocument(req.user!.id, String(req.params.docId)),
  });
});

const getVersion = catchAsync(async (req, res) => {
  sendResponse<ResumeVersion>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Resume version retrieved",
    data: await resumesService.getVersion(req.user!.id, String(req.params.versionId)),
  });
});

const createVersion = catchAsync(async (req, res) => {
  sendResponse<ResumeVersion>(res, {
    success: true,
    // 202: the version is saved; its PDF builds in the background (spec section 7)
    statusCode: httpStatus.ACCEPTED,
    message: "Resume version saved",
    data: await resumesService.createVersion(req.user!.id, String(req.params.docId), req.body.structuredJson),
  });
});

const download = catchAsync(async (req, res) => {
  sendResponse<ResumeDownload>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Download link created",
    data: await resumesService.download(req.user!.id, String(req.params.versionId)),
  });
});

const requestTailor = catchAsync(async (req, res) => {
  sendResponse<ResumeTailorRun>(res, {
    success: true,
    statusCode: httpStatus.ACCEPTED,
    message: "Resume tailoring queued",
    data: await resumesService.requestTailor(req.user!.id, String(req.params.versionId), req.body.jobApplicationId),
  });
});

const getTailorRun = catchAsync(async (req, res) => {
  sendResponse<ResumeTailorRun>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Tailor run retrieved",
    data: await resumesService.getTailorRun(req.user!.id, String(req.params.runId)),
  });
});

const listTailorRuns = catchAsync(async (req, res) => {
  sendResponse<ResumeTailorRun[]>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Tailor runs retrieved",
    data: await resumesService.listTailorRuns(req.user!.id, req.query as ListTailorRunsQuery),
  });
});

const approveTailorRun = catchAsync(async (req, res) => {
  sendResponse<ApproveTailorResult>(res, {
    success: true,
    statusCode: httpStatus.ACCEPTED,
    message: "Tailored resume version created",
    data: await resumesService.approveTailorRun(req.user!.id, String(req.params.runId), req.body),
  });
});

export const resumesController = {
  list,
  create,
  getDocument,
  getVersion,
  createVersion,
  download,
  requestTailor,
  getTailorRun,
  listTailorRuns,
  approveTailorRun,
};
