import type { Profile } from "@axentra/contracts";
import httpStatus from "http-status";
import catchAsync from "../../shared/utils/catchAsync.js";
import sendResponse from "../../shared/utils/sendResponse.js";
import { profileService } from "./profile.service.js";

const getMe = catchAsync(async (req, res) => {
  sendResponse<Profile>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Profile retrieved",
    data: await profileService.getMe(req.user!.id),
  });
});

const updateMe = catchAsync(async (req, res) => {
  sendResponse<Profile>(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Profile updated",
    data: await profileService.updateMe(req.user!.id, req.body),
  });
});

export const profileController = { getMe, updateMe };
