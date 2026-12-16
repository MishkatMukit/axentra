import type {
  InterviewDetail,
  InterviewSummary,
  ListInterviewsQuery,
  ProvisionInterviewResponse,
  ResumeInterviewResponse,
} from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { interviewsService } from "./interviews.service.js";

const provision = catchAsync(async (req, res) => {
  sendResponse<ProvisionInterviewResponse>(res, {
    success: true,
    statusCode: httpStatus.CREATED,
    message: "Interview provisioned",
    data: await interviewsService.provision(req.user!.id, req.body),
  });
});

const list = catchAsync(async (req, res) => {
  const { data, meta } = await interviewsService.list(req.user!.id, req.query as unknown as ListInterviewsQuery);
  sendResponse<InterviewSummary[]>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Interviews retrieved",
    data,
    meta,
  });
});

const get = catchAsync(async (req, res) => {
  sendResponse<InterviewDetail>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Interview retrieved",
    data: await interviewsService.get(req.user!.id, String(req.params.id)),
  });
});

const end = catchAsync(async (req, res) => {
  sendResponse<InterviewDetail>(res, {
    success: true,
    statusCode: httpStatus.ACCEPTED,
    message: "Interview ended; evaluation queued",
    data: await interviewsService.end(req.user!.id, String(req.params.id)),
  });
});

const resume = catchAsync(async (req, res) => {
  sendResponse<ResumeInterviewResponse>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Interview resumed",
    data: await interviewsService.resume(req.user!.id, String(req.params.id)),
  });
});

const reEvaluate = catchAsync(async (req, res) => {
  sendResponse<InterviewDetail>(res, {
    success: true,
    statusCode: httpStatus.ACCEPTED,
    message: "Interview re-evaluation queued",
    data: await interviewsService.reEvaluate(req.user!.id, String(req.params.id)),
  });
});

export const interviewsController = { provision, list, get, end, resume, reEvaluate };
