import type { AiUsageQuery, AiUsageResponse, ReadinessQuery, ReadinessResponse, SkillMastery } from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { analyticsService } from "./analytics.service.js";

const listSkills = catchAsync(async (req, res) => {
  sendResponse<SkillMastery[]>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Skill mastery retrieved",
    data: await analyticsService.listSkills(req.user!.id),
  });
});

const getReadiness = catchAsync(async (req, res) => {
  const query = req.query as unknown as ReadinessQuery;
  sendResponse<ReadinessResponse>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Career readiness retrieved",
    data: await analyticsService.getReadiness(req.user!.id, query),
  });
});

const getAiUsage = catchAsync(async (req, res) => {
  const query = req.query as unknown as AiUsageQuery;
  sendResponse<AiUsageResponse>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "AI usage retrieved",
    data: await analyticsService.getAiUsage(req.user!.id, query),
  });
});

export const analyticsController = { listSkills, getReadiness, getAiUsage };
