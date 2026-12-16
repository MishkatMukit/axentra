import type { SkillMastery } from "@axentra/contracts";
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

export const analyticsController = { listSkills };
